import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  FramebufferTexture,
  LinearFilter,
  Mesh,
  NoToneMapping,
  type Object3D,
  OrthographicCamera,
  Quaternion,
  Scene,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
  WebGLRenderTarget,
} from "three";
import type { Etapa } from "./etapa";
import { viva } from "./materiales";
import { mapaSombra } from "./sol";
import { entraSale, giro, hacia, lim, mezcla, suave } from "./suave";
/** Zona libre de la pantalla, en píxeles. */
export interface Hueco {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}
export interface Lugar {
  p: Vector3;
  q: Quaternion;
}
/** Un punto del objeto que se quiere mirar: dónde está, desde qué rumbo, con cuánta inclinación y qué tan cerca. */
export interface Mirada {
  p: Vector3;
  rumbo: number;
  inclina: number;
  zoom: number;
}
/** Aro que describe un punto del objeto al girar: radio y altura. */
export type Aro = [radio: number, altura: number];
/** Los aros que envuelven todo lo que barre un objeto al dar la vuelta. Con ellos se encuadra sin que ninguna punta se salga, gire como gire. */
export function contorno(g: BufferGeometry): Aro[] {
  const u = g.userData as { contorno?: Aro[] };
  if (u.contorno) return u.contorno;
  const p = g.getAttribute("position"),
    { min, max } = g.boundingBox!,
    N = 20,
    R = new Float64Array(N),
    h = (max.y - min.y) / N || 1,
    C: Aro[] = [];
  for (let i = 0; i < p.count; i++) {
    const k = lim(Math.floor((p.getY(i) - min.y) / h), 0, N - 1);
    R[k] = Math.max(R[k]!, Math.hypot(p.getX(i), p.getZ(i)));
  }
  for (let k = 0; k < N * 2; k++) {
    const q: Aro = [R[k >> 1]!, min.y + ((k + 1) >> 1) * h];
    for (
      let a, b;
      C.length > 1 &&
      ((a = C[C.length - 2]!), (b = C[C.length - 1]!), (b[0] - a[0]) * (q[1] - a[1]) <= (q[0] - a[0]) * (b[1] - a[1]));
    )
      C.pop();
    C.push(q);
  }
  return (u.contorno = C);
}
const VUELTA = Array.from(
  { length: 12 },
  (_, i) => [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)] as const,
);
const _v = new Vector3(),
  _w = new Vector3(),
  _q = new Quaternion(),
  _f = new Quaternion(),
  ARRIBA = new Vector3(0, 1, 0),
  DERECHA = new Vector3(1, 0, 0);

const BASE = /* glsl */ `varying vec2 u; void main() { u = position.xy * .5 + .5; gl_Position = vec4( position.xy, 0., 1. ); }`;
const BAJAR = /* glsl */ `varying vec2 u; uniform sampler2D t; uniform vec2 px; void main() { vec4 c = texture2D( t, u ) * 4.; c += texture2D( t, u + px ) + texture2D( t, u - px ) + texture2D( t, u + vec2( px.x, - px.y ) ) + texture2D( t, u + vec2( - px.x, px.y ) ); gl_FragColor = vec4( c.rgb / 8., 1. ); }`;
const SUBIR = /* glsl */ `varying vec2 u; uniform sampler2D t; uniform vec2 px; void main() { vec3 c = texture2D( t, u + vec2( - 2. * px.x, 0. ) ).rgb + texture2D( t, u + vec2( 2. * px.x, 0. ) ).rgb + texture2D( t, u + vec2( 0., 2. * px.y ) ).rgb + texture2D( t, u + vec2( 0., - 2. * px.y ) ).rgb; c += 2. * ( texture2D( t, u + px ).rgb + texture2D( t, u - px ).rgb + texture2D( t, u + vec2( px.x, - px.y ) ).rgb + texture2D( t, u + vec2( - px.x, px.y ) ).rgb ); gl_FragColor = vec4( c / 12., 1. ); }`;
const VELO = /* glsl */ `varying vec2 u; uniform sampler2D t; uniform float k, luz; uniform vec3 tinte; void main() { vec3 c = texture2D( t, u ).rgb; c = mix( c, tinte, .16 + .62 * ( 1. - luz ) ); gl_FragColor = vec4( c, k ); }`;

/**
 * Ver un objeto de cerca: vuela hasta el hueco libre de la pantalla, el fondo se desenfoca y se puede girar.
 * El fondo se fotografía una sola vez; mientras la ficha está abierta ya no se dibuja la tienda entera, solo el objeto.
 */
export class Vitrina {
  readonly escena = new Scene();
  readonly luz = new DirectionalLight(new Color(1, 0.955, 0.89), 4.6);
  objeto: Object3D | null = null;
  /** 0 cerrada, 1 abierta */ t = 0;
  private meta = 0;
  private seg = 0.55;
  private readonly tri: Mesh;
  private readonly plana = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly mBaja: ShaderMaterial;
  private readonly mSube: ShaderMaterial;
  private readonly mVelo: ShaderMaterial;
  private rts: WebGLRenderTarget[] = [];
  private pend = false;
  private listo = false;
  private de: Lugar = { p: new Vector3(), q: new Quaternion() };
  private centro = new Vector3();
  private medio = new Vector2();
  private aros: Aro[] = [];
  /** radio de la esfera que lo envuelve, gire como gire */ private radio = 0;
  private yaw = 0;
  private pitch = 0;
  private vy = 0;
  private vp = 0;
  private zoom = 1;
  private zoomMeta = 1;
  private tocado = false;
  private cara = 0;
  private vaiven = 0;
  private compas = 0;
  private hueco: Hueco = { x: 0, y: 0, ancho: 1, alto: 1 };
  private hs: Hueco | null = null;
  private solDe = new Vector3();
  quieto = false;
  /** lente de la vitrina: con más aumento el objeto se deforma menos, como en una foto de producto */ lente = 1;
  private aumento = 1;
  private alCerrar: (() => void) | null = null;
  private readonly pos = new Vector3();
  private girado = true;
  private mirada: Mirada | null = null;
  private readonly punto = new Vector3();
  private kf = 0;
  private yawMeta: number | null = null;
  private pitchMeta = 0;
  private readonly claro = new Color(1, 0.955, 0.89);
  private readonly noche = new Color(0.5, 0.64, 1);
  private readonly fuerte = new Color(1, 0.9, 0.72);
  constructor(
    private readonly etapa: Etapa,
    sol: Vector3,
    entorno: Texture | null,
    tinte = 0x12291c,
    private readonly intensidad = 1.1,
  ) {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const m = (f: string, u: object, o = {}): ShaderMaterial =>
      new ShaderMaterial({
        vertexShader: BASE,
        fragmentShader: f,
        uniforms: { t: { value: null }, ...u },
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        ...o,
      });
    this.mBaja = m(BAJAR, { px: { value: new Vector2() } });
    this.mSube = m(SUBIR, { px: { value: new Vector2() } });
    this.mVelo = m(
      VELO,
      { k: { value: 0 }, luz: { value: 1 }, tinte: { value: new Color(tinte).convertLinearToSRGB() } },
      { transparent: true },
    );
    this.tri = new Mesh(g, this.mBaja);
    this.tri.frustumCulled = false;
    this.solDe.copy(sol).normalize();
    this.escena.environment = entorno;
    this.escena.environmentIntensity = intensidad;
    const c = this.luz.shadow.camera;
    this.luz.castShadow = true;
    this.luz.shadow.mapSize.set(1024, 1024);
    this.luz.shadow.map = mapaSombra(1024);
    c.left = c.bottom = -0.6;
    c.right = c.top = 0.6;
    c.near = 0.1;
    c.far = 4;
    this.luz.shadow.bias = -0.0004;
    this.luz.shadow.normalBias = 0.004;
    this.luz.shadow.radius = 2;
    this.escena.add(this.luz, this.luz.target);
    etapa.alCambiar.add(this.repetir);
  }
  private repetir = (): void => {
    if (this.t > 0) this.pend = true;
  };
  get activa(): boolean {
    return this.t > 0 || this.meta > 0;
  }
  /** ¿Hace falta seguir dibujando la tienda? */
  get tapa(): boolean {
    return this.t >= 1 && this.listo && !this.pend;
  }
  entorno(t: Texture): void {
    this.escena.environment = t;
  }

  /** `aros`: lo que barre al girar, para encuadrarlo entero desde cualquier lado. Con `vaiven`, en vez de dar la vuelta entera se mece hacia los lados de `giro`. */
  abrir(o: Object3D, caja: Box3, aros: readonly Aro[], hueco: Hueco, giro = 0, vaiven = 0): void {
    if (this.objeto && this.objeto !== o) this.escena.remove(this.objeto);
    this.objeto = o;
    o.updateMatrixWorld();
    this.de.p.copy(o.position);
    this.de.q.copy(o.quaternion);
    caja.getCenter(this.centro);
    this.centro.x = this.centro.z = 0;
    const radio = Math.max(...aros.map((a) => a[0]));
    this.medio.set(radio, (caja.max.y - caja.min.y) / 2);
    this.rodear(aros);
    this.cara = giro;
    this.vaiven = vaiven;
    this.compas = 0;
    this.yaw = vaiven && !this.quieto ? giro - 1.5 : giro;
    this.pitch = 0.16;
    this.vy = this.quieto || vaiven ? 0 : 1.1;
    this.vp = 0;
    this.zoom = this.zoomMeta = 1;
    this.tocado = false;
    this.hueco = hueco;
    this.hs = { ...hueco };
    this.escena.add(o);
    this.meta = 1;
    this.t = this.quieto ? 0.999 : Math.max(this.t, 0.001);
    this.pend = true;
    this.alCerrar = null;
    this.girado = true;
    this.mirada = null;
    this.yawMeta = null;
    this.kf = 0;
    this.ambiente(1, 1, 0);
  }
  /** Toma los aros: dicen cómo encuadrarlo, hasta dónde se puede acercar la cámara sin meterse dentro y cuánto abarca su sombra. */
  private rodear(aros: readonly Aro[]): void {
    this.aros = aros.map(([r, y]) => [r, y - this.centro.y]);
    let R = Math.hypot(this.medio.x, this.medio.y);
    for (const [r, y] of this.aros) R = Math.max(R, Math.hypot(r, y));
    if (R === this.radio) return;
    this.radio = R;
    const c = this.luz.shadow.camera;
    c.left = c.bottom = -R * 1.08;
    c.right = c.top = R * 1.08;
    c.updateProjectionMatrix();
  }
  cambiar(o: Object3D): void {
    if (!this.objeto) return;
    o.position.copy(this.objeto.position);
    o.quaternion.copy(this.objeto.quaternion);
    this.escena.remove(this.objeto);
    this.objeto = o;
    this.escena.add(o);
    this.girado = true;
  }
  /** Devuelve el objeto a un sitio del mundo y avisa al terminar. */
  cerrar(a: Lugar | null, f?: () => void, segundos = 0.45): void {
    if (!this.activa) {
      f?.();
      return;
    }
    if (a) {
      this.de.p.copy(a.p);
      this.de.q.copy(a.q);
    }
    this.meta = 0;
    this.seg = segundos;
    this.alCerrar = f ?? null;
    if (this.quieto) this.t = Math.min(this.t, 0.001);
  }
  /** Suelta el objeto donde está (para que siga por su cuenta) y va quitando el desenfoque. */
  soltar(): { o: Object3D; p: Vector3; q: Quaternion } | null {
    const o = this.objeto;
    if (!o) return null;
    this.escena.remove(o);
    this.objeto = null;
    this.meta = 0;
    this.seg = 0.5;
    this.alCerrar = null;
    if (this.quieto) this.t = 0.001;
    // con la lente de caminar, el mismo tamaño en pantalla queda más cerca
    const c = this.etapa.camara,
      p = o.position.clone();
    if (this.aumento !== 1) {
      p.sub(c.position).applyQuaternion(_q.copy(c.quaternion).invert());
      p.z /= this.aumento;
      p.applyQuaternion(c.quaternion).add(c.position);
    }
    return { o, p, q: o.quaternion.clone() };
  }
  ajustar(h: Hueco): void {
    this.hueco = h;
  }
  /** El objeto cambió de forma: hay que rehacer su sombra, y quizá encuadrarlo con otros aros. */
  remover(aros?: readonly Aro[]): void {
    this.girado = true;
    if (aros) this.rodear(aros);
  }
  /** Con cuánta luz se ve: directa, del cielo, y su tono (-1 noche, 0 normal, 1 sol fuerte). El fondo se oscurece con ella. */
  ambiente(sol: number, cielo: number, tono: number): void {
    this.luz.intensity = 4.6 * sol;
    this.luz.color.copy(this.claro).lerp(tono < 0 ? this.noche : this.fuerte, Math.abs(tono));
    this.escena.environmentIntensity = this.intensidad * cielo;
    this.mVelo.uniforms.luz!.value = lim(cielo, 0, 1);
  }
  /** Lleva la mirada a un punto del objeto: lo gira hacia la persona, se acerca y lo centra. Con null vuelve a verse entero y a girar solo. */
  enfocar(m: Mirada | null): void {
    if (!this.objeto) return;
    if (!m) {
      if (this.mirada) {
        this.tocado = false;
        this.zoomMeta = 1;
        this.pitchMeta = 0.16;
        this.yawMeta = null;
      }
      this.mirada = null;
      return;
    }
    if (this.kf < 0.01) this.punto.copy(m.p);
    this.mirada = m;
    this.tocado = true;
    this.vy = this.vp = 0;
    this.zoomMeta = lim(m.zoom, 0.75, 2.4);
    this.yawMeta = m.rumbo - Math.PI / 2;
    this.pitchMeta = m.inclina;
    if (this.quieto) {
      this.yaw = this.yawMeta;
      this.pitch = m.inclina;
      this.punto.copy(m.p);
      this.kf = 1;
      this.zoom = this.zoomMeta;
      this.yawMeta = null;
      this.girado = true;
    }
  }
  /** Que dé la vuelta sola, o que se quede como está. */
  rondar(si: boolean): void {
    this.tocado = !si;
    if (!si) this.vy = this.vp = 0;
  }
  /** Rumbo del objeto que ahora queda hacia `lado` de la pantalla (0 derecha, medio giro izquierda). */
  haciaPantalla(lado: number): number {
    return this.yaw + lado;
  }
  /** Dónde cae en la pantalla un punto del objeto, y cuánto mira hacia la persona el rumbo `r` (1 de frente, -1 por detrás). */
  proyectar(p: Vector3, r: number, sal: { x: number; y: number; frente: number }): void {
    const o = this.objeto,
      c = this.etapa.camara;
    if (!o) return;
    _v.copy(p).applyQuaternion(o.quaternion).add(o.position).project(c);
    sal.x = ((_v.x + 1) / 2) * this.etapa.ancho;
    sal.y = ((1 - _v.y) / 2) * this.etapa.alto;
    sal.frente = Math.sin(r - this.yaw);
  }
  girar(dx: number, dy: number): void {
    this.tocado = true;
    this.yawMeta = null;
    this.vy = this.vp = 0;
    this.yaw += dx * 0.0085;
    this.pitch = lim(this.pitch + dy * 0.006, -0.5, 1.15);
    this.girado = true;
  }
  lanzar(vx: number, vy: number): void {
    if (this.quieto) return;
    this.vy = lim(vx * 0.0085, -9, 9);
    this.vp = lim(vy * 0.004, -3, 3);
  }
  acercar(f: number): void {
    this.zoomMeta = lim(this.zoomMeta * f, 0.75, 2.4);
    this.tocado = true;
  }
  /** Un empujón de giro, para los botones de girar. */ empujar(sentido: number): void {
    this.tocado = true;
    this.yawMeta = null;
    if (this.quieto) {
      this.yaw += sentido * 0.6;
      this.girado = true;
    } else this.vy = sentido * 2.6;
  }

  paso(dt: number): void {
    if (!this.activa) return;
    const antes = this.t;
    this.t = lim(this.t + (this.meta ? dt / 0.6 : -dt / this.seg), 0, 1);
    const o = this.objeto;
    if (o) {
      if (!this.tocado && !this.quieto && this.vaiven) {
        this.compas += dt;
        const y = this.yaw;
        this.yaw = mezcla(y, this.cara + this.vaiven * Math.sin(this.compas * 0.5), hacia(0.5, dt));
        this.girado = true;
      } else if (!this.tocado && !this.quieto) this.vy = mezcla(this.vy, 0.22, hacia(0.9, dt));
      else {
        this.vy *= Math.exp(-dt / 0.38);
        this.vp *= Math.exp(-dt / 0.25);
      }
      if (Math.abs(this.vy) < 0.002) this.vy = 0;
      if (Math.abs(this.vp) < 0.002) this.vp = 0;
      if (this.yawMeta !== null) {
        const f = giro(this.yaw, this.yawMeta),
          k = hacia(0.26, dt);
        this.yaw += f * k;
        this.pitch += (this.pitchMeta - this.pitch) * k;
        this.girado = true;
        if (Math.abs(f) < 0.0015 && Math.abs(this.pitchMeta - this.pitch) < 0.0015) this.yawMeta = null;
      } else if (!this.mirada && this.pitchMeta && !this.tocado) {
        this.pitch = mezcla(this.pitch, this.pitchMeta, hacia(0.4, dt));
        if (Math.abs(this.pitch - this.pitchMeta) < 0.002) this.pitchMeta = 0;
        this.girado = true;
      }
      const kf = this.mirada ? 1 : 0;
      if (this.kf !== kf) {
        this.kf = Math.abs(this.kf - kf) < 0.002 ? kf : mezcla(this.kf, kf, hacia(0.22, dt));
        this.girado = true;
      }
      if (this.mirada && this.punto.distanceToSquared(this.mirada.p) > 1e-8) {
        this.punto.lerp(this.mirada.p, hacia(0.22, dt));
        this.girado = true;
      }
      this.yaw += this.vy * dt;
      this.pitch = lim(this.pitch + this.vp * dt, -0.5, 1.15);
      const z0 = this.zoom;
      this.zoom = mezcla(this.zoom, this.zoomMeta, hacia(0.09, dt));
      const h = this.hs!,
        m = this.hueco,
        k = this.quieto ? 1 : hacia(0.12, dt);
      for (const c of ["x", "y", "ancho", "alto"] as const)
        h[c] = Math.abs(m[c] - h[c]) < 0.3 ? m[c] : mezcla(h[c], m[c], k);
      if (
        this.vy ||
        this.vp ||
        this.t < 1 ||
        antes < 1 ||
        Math.abs(z0 - this.zoom) > 1e-4 ||
        h.x !== m.x ||
        h.y !== m.y ||
        h.ancho !== m.ancho ||
        h.alto !== m.alto
      )
        this.girado = true;
      this.colocar(o);
    }
    if (this.t === 0 && antes > 0) {
      const f = this.alCerrar;
      this.alCerrar = null;
      if (this.objeto) {
        this.escena.remove(this.objeto);
        this.objeto = null;
      }
      this.listo = false;
      f?.();
    }
  }
  /**
   * Dónde poner el objeto para que quepa entero y centrado en el hueco: distancia `d` y desvío `u, v` en píxeles desde el centro de la pantalla.
   * Se prueba con su contorno real, porque lo que está más cerca se ve más grande y además se corre hacia el borde.
   */
  private encajar(h: Hueco, foco: number, W: number, H: number): { d: number; u: number; v: number } {
    const c = Math.cos(this.pitch),
      s = Math.sin(this.pitch),
      { x: ra, y } = this.medio,
      cx = h.x + h.ancho / 2 - W / 2,
      cy = H / 2 - h.y - h.alto / 2,
      L = this.radio * 1.15 + 0.03,
      lleno = mezcla(0.62, 0.9, suave(0.025, 0.08, ra));
    /* lo diminuto no llena la pantalla: se nota que es pequeño */ let d = (foco * (y + ra)) / (h.alto * 0.44) + ra,
      u = cx,
      v = cy;
    for (let i = 0; i < 12; i++) {
      let x0 = Infinity,
        x1 = -Infinity,
        y0 = Infinity,
        y1 = -Infinity;
      for (const [r, alto] of this.aros)
        for (const [ca, sa] of VUELTA) {
          const z = r * sa,
            w = 1 / Math.max(d - alto * s - z * c, 0.05),
            px = (foco * r * ca + u * d) * w,
            py = (foco * (alto * c - z * s) + v * d) * w;
          x0 = Math.min(x0, px);
          x1 = Math.max(x1, px);
          y0 = Math.min(y0, py);
          y1 = Math.max(y1, py);
        }
      u += cx - (x0 + x1) / 2;
      v += cy - (y0 + y1) / 2;
      d = Math.max(
        L,
        ra * 0.5 + (d - ra * 0.5) * Math.max((x1 - x0) / (h.ancho * lleno), (y1 - y0) / (h.alto * lleno)),
      );
    }
    // al acercarse, lo que estaba en medio del hueco sigue en medio
    if (this.zoom !== 1) {
      const e = Math.max(d / this.zoom, L),
        k = d / e;
      d = e;
      u = cx + (u - cx) * k;
      v = cy + (v - cy) * k;
    }
    if (this.kf > 0) {
      const q = this.punto,
        a = Math.cos(this.yaw),
        b = Math.sin(this.yaw),
        px = q.x * a + q.z * b,
        pz = q.z * a - q.x * b,
        py = q.y - this.centro.y,
        w = Math.max(d - py * s - pz * c, 0.05),
        k = this.kf * 0.86;
      u = mezcla(u, (cx * w - foco * px) / d, k);
      v = mezcla(v, (cy * w - foco * (py * c - pz * s)) / d, k);
    }
    return { d, u, v };
  }
  private colocar(o: Object3D): void {
    const cam = this.etapa.camara,
      H = this.etapa.alto,
      W = this.etapa.ancho,
      foco = (this.lente * H) / 2 / Math.tan((cam.fov * Math.PI) / 360),
      { d, u, v } = this.encajar(this.hs!, foco, W, H);
    _v.set(u / foco, v / foco, -1)
      .multiplyScalar(d)
      .applyQuaternion(cam.quaternion)
      .add(cam.position);
    _q.copy(cam.quaternion)
      .multiply(_f.setFromAxisAngle(DERECHA, this.pitch))
      .multiply(_f.setFromAxisAngle(ARRIBA, this.yaw));
    const e = this.meta ? entraSale(this.t) : 1 - entraSale(1 - this.t);
    this.aumento = mezcla(1, this.lente, e);
    // el objeto gira sobre su centro; al abrir y cerrar viaja en arco entre su sitio y la vitrina
    _w.copy(this.centro).applyQuaternion(this.de.q).add(this.de.p);
    this.pos.lerpVectors(_w, _v, e);
    this.pos.y += Math.sin(Math.PI * e) * 0.1;
    o.quaternion.slerpQuaternions(this.de.q, _q, e);
    o.position.copy(this.centro).applyQuaternion(o.quaternion).negate().add(this.pos);
    const l = this.luz;
    l.target.position.copy(this.pos);
    _w.set(0.62, -0.7, -0.62).normalize().applyQuaternion(cam.quaternion);
    _w.lerpVectors(this.solDe, _w, e).normalize();
    l.position.copy(this.pos).addScaledVector(_w, -2);
    l.target.updateMatrixWorld();
    l.updateMatrixWorld();
  }
  private pinta(m: ShaderMaterial, t: Texture, a: WebGLRenderTarget | null, w = 1, h = 1): void {
    const r = this.etapa.r;
    m.uniforms.t!.value = t;
    if (m.uniforms.px) (m.uniforms.px.value as Vector2).set(0.5 / w, 0.5 / h);
    this.tri.material = m;
    r.setRenderTarget(a);
    r.render(this.tri, this.plana);
  }
  /** Copia lo que se acaba de dibujar y lo desenfoca en pequeño. */
  private fotografiar(): void {
    const r = this.etapa.r,
      c = this.etapa.lienzo,
      copia = new FramebufferTexture(c.width, c.height);
    copia.internalFormat = "RGB8";
    copia.minFilter = copia.magFilter = LinearFilter;
    r.copyFramebufferToTexture(copia);
    let w = Math.min(640, c.width >> 1),
      h = Math.max(1, Math.round((w * c.height) / c.width));
    const tam: [number, number][] = [];
    for (let i = 0; i < 4; i++) {
      tam.push([Math.max(1, w), Math.max(1, h)]);
      w >>= 1;
      h >>= 1;
    }
    if (this.rts.length !== 4)
      this.rts = tam.map(([a, b]) => new WebGLRenderTarget(a, b, { depthBuffer: false, generateMipmaps: false }));
    else this.rts.forEach((t, i) => t.setSize(...tam[i]!));
    const L = this.rts,
      s = r.shadowMap.needsUpdate;
    r.shadowMap.needsUpdate = false;
    let de: Texture = copia,
      w0 = c.width,
      h0 = c.height;
    for (const t of L) {
      this.pinta(this.mBaja, de, t, w0 / 2, h0 / 2);
      de = t.texture;
      w0 = t.width;
      h0 = t.height;
    }
    for (let i = 2; i >= 1; i--) {
      this.pinta(this.mSube, L[i + 1]!.texture, L[i]!, L[i + 1]!.width, L[i + 1]!.height);
    }
    r.setRenderTarget(null);
    r.shadowMap.needsUpdate = s;
    copia.dispose();
    this.mVelo.uniforms.t!.value = L[1]!.texture;
    this.pend = false;
    this.listo = true;
  }
  /** Se llama con la tienda ya dibujada (o sin dibujar, si `tapa`). */
  dibujar(): void {
    if (!this.activa) return;
    const r = this.etapa.r,
      auto = r.autoClear;
    if (this.pend) this.fotografiar();
    r.autoClear = false;
    const s = r.shadowMap.needsUpdate,
      v = viva.uViva.value,
      tono = r.toneMapping;
    if (this.listo) {
      this.mVelo.uniforms.k!.value = entraSale(this.t);
      r.shadowMap.needsUpdate = false;
      r.toneMapping = NoToneMapping;
      this.pinta(this.mVelo, this.rts[1]!.texture, null);
      r.toneMapping = tono;
    }
    r.clearDepth();
    if (this.objeto) {
      viva.uViva.value = 0;
      r.shadowMap.needsUpdate = this.girado;
      this.girado = false;
      const c = this.etapa.camara,
        n = c.near,
        l = c.far;
      c.near = 0.01;
      c.far = 14;
      c.zoom = this.aumento;
      c.updateProjectionMatrix();
      r.render(this.escena, c);
      c.near = n;
      c.far = l;
      c.zoom = 1;
      c.updateProjectionMatrix();
      viva.uViva.value = v;
    }
    r.shadowMap.needsUpdate = s;
    r.autoClear = auto;
  }
  /** Pasa una vez por todo lo que hace al abrirse (foto, desenfoque, velo, sombra y objeto), detrás de la pantalla de carga. */
  ensayar(o: Object3D): void {
    this.abrir(
      o,
      new Box3(new Vector3(-0.2, 0, -0.2), new Vector3(0.2, 0.4, 0.2)),
      [
        [0.2, 0],
        [0.2, 0.4],
      ],
      { x: 0, y: 0, ancho: this.etapa.ancho, alto: this.etapa.alto },
    );
    this.t = 0.5;
    this.paso(0);
    this.dibujar();
    this.escena.remove(o);
    this.objeto = null;
    this.t = this.meta = 0;
    this.listo = this.pend = false;
  }
  destruir(): void {
    this.etapa.alCambiar.delete(this.repetir);
    for (const t of this.rts) t.dispose();
    this.tri.geometry.dispose();
    for (const m of [this.mBaja, this.mSube, this.mVelo]) m.dispose();
    this.luz.shadow.map?.depthTexture?.dispose();
    this.luz.shadow.map?.dispose();
    this.luz.dispose();
  }
}
