import {
  ACESFilmicToneMapping,
  AgXToneMapping,
  type Camera,
  Color,
  LinearFilter,
  NeutralToneMapping,
  NoColorSpace,
  CustomToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  ShaderChunk,
  SRGBColorSpace,
  type CompressedTexture,
  type Object3D,
  type Texture,
  type ToneMapping,
  type Vector3,
  WebGLRenderer,
} from "three";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { elegirPerfil, type Nivel, nombreTarjeta, type Perfil, Regulador } from "./calidad";
import { conDirect3D, sombrasLimpias } from "./materiales";
import { bajar, insistir, recargar } from "./red";

/* Revelado propio: los colores salen tal como se pintaron y solo se doblan los brillos por encima de .72, para que el sol no los queme ni les cambie el
   tono. Es la curva «neutral» de Khronos sin su recorte de sombras. */
{
  const T = ShaderChunk.tonemapping_pars_fragment,
    vacio = "vec3 CustomToneMapping( vec3 color ) { return color; }";
  if (!T.includes(vacio)) throw new Error("three cambió CustomToneMapping: hay que revisar etapa.ts");
  (ShaderChunk as Record<string, string>).tonemapping_pars_fragment = T.replace(
    vacio,
    () => /* glsl */ `vec3 CustomToneMapping( vec3 color ) {
    color = max( color * toneMappingExposure, vec3( 0. ) ); float p = max( color.r, max( color.g, color.b ) ); if ( p < .72 ) return color;
    float q = 1. - .0784 / ( p - .44 ); color *= q / p; return mix( color, vec3( q ), 1. - 1. / ( .15 * ( p - q ) + 1. ) ); }`,
  );
}
export const TONOS: Record<string, ToneMapping> = {
  vivo: CustomToneMapping,
  aces: ACESFilmicToneMapping,
  agx: AgXToneMapping,
  neutro: NeutralToneMapping,
};

/** Lienzo, cámara, texturas y resolución: lo común a las dos tiendas. */
export class Etapa {
  readonly r: WebGLRenderer;
  readonly escena = new Scene();
  readonly camara = new PerspectiveCamera(62, 1, 0.06, 70);
  readonly perfil: Perfil;
  readonly regulador: Regulador;
  ancho = 1;
  alto = 1;
  private ktx: KTX2Loader;
  private obs: ResizeObserver;
  readonly alCambiar = new Set<() => void>();
  /** Vuelve a dibujar en el acto: si el lienzo cambia de tamaño entre dos cuadros, hasta el siguiente se vería vacío. */
  redibuja: (() => void) | null = null;
  /** hay que cambiar de resolución */ private debe = false;
  perdido = false;
  constructor(
    readonly lienzo: HTMLCanvasElement,
    nivel: Nivel,
    private readonly recursos: string,
  ) {
    const prueba = lienzo.getContext("webgl2", {
      antialias: elegirPerfil(nivel).antialias,
      alpha: false,
      stencil: false,
      depth: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    });
    if (!prueba) throw new Error("Sin WebGL 2");
    const tarjeta = nombreTarjeta(prueba);
    this.perfil = elegirPerfil(nivel, /swiftshader|llvmpipe|basic render|software/i.test(tarjeta));
    conDirect3D(/direct3d/i.test(tarjeta));
    sombrasLimpias(this.perfil.nombre === "alta" && !this.perfil.tactil ? 5 : 3);
    this.r = new WebGLRenderer({ canvas: lienzo, context: prueba as WebGL2RenderingContext });
    this.r.outputColorSpace = SRGBColorSpace;
    this.r.debug.checkShaderErrors = import.meta.env.DEV;
    /* preguntar por errores obliga a esperar a la gráfica */ this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = PCFShadowMap;
    this.r.shadowMap.autoUpdate = false;
    this.r.setClearColor(new Color(0x9fb4ad));
    this.r.info.autoReset = false;
    this.ktx = new KTX2Loader()
      .setTranscoderPath(`${recursos}basis/`)
      .setWorkerLimit(Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 4) - 2)))
      .detectSupport(this.r);
    this.regulador = new Regulador(() => (this.debe = true), this.cronometro);
    lienzo.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.perdido = true;
    });
    lienzo.addEventListener("webglcontextrestored", () => {
      if (this.perdido) recargar();
    });
    this.obs = new ResizeObserver(() => {
      this.medir();
      this.redibuja?.();
    });
    this.obs.observe(lienzo.parentElement!);
    this.medir();
  }
  /** Se pregunta en tareas sueltas y no con un reloj: con el ahorro de batería, los relojes se agrupan y dirían de más. */
  private cronometro = (desde: number, di: (ms: number) => void): void => {
    const gl = this.r.getContext() as WebGL2RenderingContext,
      s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0),
      c = new MessageChannel();
    if (!s) return;
    gl.flush();
    c.port1.onmessage = (): void => {
      const t = performance.now() - desde;
      if (t < 60 && gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED) return c.port2.postMessage(0);
      gl.deleteSync(s);
      c.port1.close();
      di(t);
    };
    c.port2.postMessage(0);
  };
  /**
   * Al empezar cada cuadro, antes de dibujar. Cambiar la resolución borra el lienzo: hacerlo después de dibujar enseñaba un cuadro vacío, y como la
   * nitidez se regula cuando más trabajo hay, la pantalla parpadeaba justo al girar o al avanzar.
   */
  alDia(): void {
    if (!this.debe) return;
    this.debe = false;
    this.medir();
  }
  /** Ajusta el lienzo a su caja sin pasar del número de píxeles que el equipo mueve con soltura. */
  medir(): void {
    const c = this.lienzo.parentElement!,
      w = Math.max(1, c.clientWidth),
      h = Math.max(1, c.clientHeight),
      d = Math.min(devicePixelRatio || 1, this.perfil.densidad),
      tope = Math.sqrt(this.perfil.pixeles / (w * h)),
      px = Math.max(0.4, Math.min(d, tope) * this.regulador.escala);
    this.ancho = w;
    this.alto = h;
    if (this.r.getPixelRatio() !== px) this.r.setPixelRatio(px);
    this.r.setSize(w, h, false);
    this.camara.aspect = w / h;
    this.camara.updateProjectionMatrix();
    for (const f of this.alCambiar) f();
  }
  /** Dónde está una textura, en la versión que le toca a este equipo. */
  archivo(n: string): string {
    return `tex/${this.perfil.ligera ? "m/" : ""}${n}.ktx2`;
  }
  private traduce: Promise<void> | null = null;
  /** Lo que descomprime las texturas también se baja. Si se corta, three guarda el fallo para siempre: hay que olvidarlo antes de insistir. */
  private traductor(): Promise<void> {
    return (this.traduce ??= insistir(() =>
      this.ktx.init().catch((x: unknown) => {
        this.ktx.transcoderPending = null;
        throw x;
      }),
    ));
  }
  async textura(
    n: string,
    op: { color?: boolean; repite?: boolean; canal?: number; mip?: boolean } = {},
    avance?: (bytes: number) => void,
  ): Promise<Texture> {
    this.bajando++;
    let t: CompressedTexture;
    try {
      const [b] = await Promise.all([bajar(this.recursos + this.archivo(n), avance), this.traductor()]);
      t = await new Promise<CompressedTexture>((si, no) => this.ktx.parse(b, si, no));
    } finally {
      this.bajando--;
    }
    this.copias.push(t);
    t.colorSpace = op.color === false ? NoColorSpace : SRGBColorSpace;
    if (op.repite) t.wrapS = t.wrapT = RepeatWrapping;
    if (op.canal) t.channel = op.canal;
    if (op.mip === false) t.minFilter = LinearFilter;
    else t.anisotropy = Math.min(this.perfil.aniso, this.r.capabilities.getMaxAnisotropy());
    t.name = n;
    t.needsUpdate = true;
    return t;
  }
  /** texturas que todavía guardan su copia en la memoria */ private copias: CompressedTexture[] = [];
  /** cuántas vienen en camino */ private bajando = 0;
  /**
   * Suelta lo que solo hacía falta para abrir: más de la mitad de la memoria de la página. Una textura que ya está en la gráfica no necesita su copia
   * (si la gráfica se pierde, la página se abre de nuevo), y los obreros que las descomprimen vuelven solos si llega otra.
   */
  aligerar(): void {
    this.copias = this.copias.filter((t) => {
      const { __version } = this.r.properties.get(t.source) as { __version?: number };
      if (__version !== t.source.version) return true; // aún no ha subido
      for (const m of t.mipmaps as { data: unknown }[]) m.data = null;
      return false;
    });
    if (!this.bajando) this.ktx.workerPool.dispose();
  }
  /** Refleja la propia sala: los brillos y la luz de relleno salen de lo que hay alrededor. */
  capturarEntorno(pos: Vector3, tam = 256): Texture {
    const g = new PMREMGenerator(this.r),
      t = this.r.toneMapping;
    const rt = g.fromScene(this.escena, 0, 0.1, 60, { size: tam, position: pos });
    this.r.toneMapping = t;
    g.dispose();
    return rt.texture;
  }
  /**
   * Dibuja de verdad, pero en un solo píxel, lo que aparecerá más adelante. Compilar no basta: la tarjeta termina de preparar cada material
   * la primera vez que lo usa, y ese tirón debe quedar detrás de la pantalla de carga.
   */
  ensayar(s: Object3D, camara: Camera = this.camara): void {
    const r = this.r,
      L: Object3D[] = [];
    s.traverse((o) => {
      if (o.frustumCulled) {
        o.frustumCulled = false;
        L.push(o);
      }
    });
    r.setScissorTest(true);
    r.setScissor(0, 0, 1, 1);
    r.render(s, camara);
    r.setScissorTest(false);
    for (const o of L) o.frustumCulled = true;
    if (import.meta.env.DEV && r.getContext().getError())
      console.warn("Un dibujo de ensayo ha fallado: no ha preparado nada.");
  }
  destruir(): void {
    this.perdido = false;
    this.obs.disconnect();
    this.ktx.dispose();
    this.r.dispose();
  }
}
