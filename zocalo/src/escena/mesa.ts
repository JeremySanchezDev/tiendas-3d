import {
  AddEquation,
  Box3,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  DstColorFactor,
  Group,
  type Material,
  Matrix4,
  Mesh,
  type MeshStandardMaterial,
  type Object3D,
  OneFactor,
  type PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Ray,
  type Scene,
  ShaderMaterial,
  Vector3,
  type WebGLRenderer,
} from "three";
import type { Malla } from "@motor/paquete";
import { type Foco, materialPieza } from "@motor/materiales";
import { entraSale, hacia, lim, mezcla, suave } from "@motor/suave";
import type { Hueco } from "@motor/vitrina";
import { una } from "../datos/compat";
import encaje from "../datos/encaje.json";
import { medidas } from "../datos/plano";
import { type Categoria, type Producto, producto } from "../datos/productos";
import {
  type Armado,
  completo,
  type Consejo,
  consejo,
  dentro,
  GABINETES,
  impide,
  lugar,
  type Pieza,
  PLACAS,
  poner,
  productos,
  puestaDe,
  type Puesta,
  resultado,
  sacar,
  salenCon,
  siguiente,
  traer,
  VACIO,
} from "../mesa/armado";
import { type Escena, PASOS, PRACTICA } from "../mesa/clase";
import { Curva, Haz } from "./cables";
import { ANGOSTOS, DE_ATRAS, DE_FRENTE, type Encuadre, ENCUADRES, type Marco, PUESTOS, PUNTOS } from "./leccion";
import { encajar } from "@motor/encuadre";
import { Pantalla } from "./pantalla";
import type { SonidoTaller } from "./sonido";
import type { Taller } from "./taller";

/** `cerrada`: de pie y sin prender. Solo pasa en la clase, que se detiene ahí a conectar el monitor. */
export type Fase = "armando" | "cerrando" | "cerrada" | "encendida" | "apagada";
export interface EstadoMesa {
  fase: Fase;
  piezas: { clave: string; id: string; puesta: boolean }[];
  /** se está armando por su cuenta */ solo: boolean;
  /** ya se puede encender */ lista: boolean;
  consejo: Consejo;
  /** respuesta al último intento que no resultó */ aviso: Consejo | null;
}
export type OrdenMesa =
  | { t: "tocar"; clave: string }
  | { t: "solo" }
  | { t: "encender" }
  | { t: "abrir" }
  | { t: "desarmar" }
  | { /** en la clase: poner la pieza que toca */ t: "ponla" };
/** Una computadora armada, suelta de la mesa. Se apoya acostada, con el vidrio hacia arriba. */
export interface Torre {
  grupo: Group;
  /** mallas hechas solo para ella: se liberan con ella */ propias: BufferGeometry[];
  /** largo, alto y ancho acostada */ medida: [number, number, number];
  p: Vector3;
  q: Quaternion;
}
interface Sitio {
  p: Vector3;
  q: Quaternion;
}
interface Anim {
  t: number;
  dura: number;
  espera: number;
  f: (t: number) => void;
  ecos: [number, () => void][];
  fin?: (() => void) | undefined;
  c?: Cuerpo | undefined;
  /** está entrando a su hueco: no se le puede interrumpir */ firme?: boolean | undefined;
}
interface Cuerpo {
  g: Group;
  casa: Sitio;
  caja: Box3;
  anim: Anim | null;
  alza: number;
  mancha: Mesh<PlaneGeometry, ShaderMaterial> | null;
}
interface Obj {
  clave: string;
  id: string;
  cat: Categoria;
  j: number;
  cuerpos: Cuerpo[];
  giran: { m: Mesh; eje: Vector3 }[];
  tapas: Mesh[];
  vents: { z: number; frente: boolean; g: Group }[];
  pci: Mesh[];
  puerta: Group | null;
  mangas: Haz | null;
}
interface Cable {
  haz: Haz;
  malla: Mesh;
  toma: Mesh;
  curva: Curva;
  hilos: number;
  filas: number;
  paso: number;
  alo: Vector3;
  ancho: Vector3;
  k: number;
  meta: number;
}

/** El tapete manda: x hacia la derecha de quien arma, y hacia arriba, z hacia quien arma. */
const [TX, TY] = medidas.tapete,
  I = new Quaternion(),
  EJE = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) },
  rx = (a: number): Quaternion => new Quaternion().setFromAxisAngle(EJE.x, a),
  ry = (a: number): Quaternion => new Quaternion().setFromAxisAngle(EJE.y, a),
  ACOSTADA = rx(-Math.PI / 2);
const _v = new Vector3(),
  _w = new Vector3(),
  _u = new Vector3(),
  _q = new Quaternion(),
  _q2 = new Quaternion(),
  _m = new Matrix4(),
  _r = new Ray(),
  _b = new Box3(),
  _e = new Vector3();
const GIROS = encaje.giros as unknown as Record<string, { p: [number, number, number]; eje: "x" | "y" | "z" }[]>;
const CARRITO = new Vector3(0.86, -0.05, 0.86),
  CENTRO_GAB = new Vector3(0.3, 0, -0.055),
  DE_PIE = new Vector3(0.585, -0.0008, -0.085),
  GIRO_PIE = -0.42;
/** Cuánto baja la vista en cada encuadre: dentro del gabinete se mira casi desde arriba, o su base lo tapa. */
const INCLINA: Record<string, number> = {
  todo: -0.66,
  alto: -1.06,
  placa: -0.86,
  gabinete: -1.06,
  lista: -0.3,
  torre: -0.3,
};
/** Lo que cada encuadre tiene que mostrar entero. */
const VISTAS: Record<string, [number, number, number][]> = {
  todo: [
    [-0.83, 0, 0.17],
    [-0.56, 0, 0.33],
    [0.47, 0, 0.33],
    [0.86, 0, 0.1],
    [-0.72, 0.09, -0.3],
    [0.86, 0.13, -0.18],
    [-0.27, 0.53, -0.41],
    [0.27, 0.53, -0.41],
  ],
  alto: [
    [-0.83, 0, 0.17],
    [0.6, 0, 0.25],
    [0.86, 0, 0.1],
    [-0.72, 0.09, -0.3],
    [0.86, 0.06, -0.18],
    [0.55, 0.23, -0.31],
    [0.05, 0.23, -0.31],
  ],
  placa: [
    [-0.62, 0, 0.33],
    [-0.02, 0, 0.33],
    [-0.74, 0.05, 0.02],
    [-0.62, 0.09, -0.28],
    [-0.02, 0.05, -0.24],
  ],
  gabinete: [
    [0.05, 0.0, 0.21],
    [0.55, 0.0, 0.21],
    [0.05, 0.23, -0.31],
    [0.55, 0.23, -0.31],
  ],
  lista: [
    [-0.29, 0.22, -0.4],
    [-0.29, 0.555, -0.4],
    [0.22, 0.555, -0.4],
    [0.3, 0, 0.12],
    [0.88, 0, 0.12],
    [0.34, 0.52, 0.06],
    [0.85, 0.52, 0.06],
  ],
  torre: [
    [0.31, 0, 0.14],
    [0.87, 0, 0.14],
    [0.33, 0.53, 0.02],
    [0.85, 0.53, 0.02],
  ],
};
/** Sobre la mesa se mira con un lente más largo: el gabinete no se deforma y las piezas chicas se ven grandes. */
const LENTE = 0.7,
  /** alto de una fuente de tamaño normal */ ALTO_ATX = 0.0876;
/** Cuántas ranuras de atrás ocupa cada tarjeta. */
const RANURAS: Readonly<Record<string, number>> = { "gpu-50": 2, "gpu-60": 2, "gpu-70": 3, "gpu-90": 3 };
const AMBAR = new Color(1, 0.8, 0.5),
  UNO = new Vector3(1, 1, 1),
  ABAJO = new Vector3(0.12, -1, -0.1).normalize(),
  /** por dónde entra el cable al monitor, por detrás */ TOMA_MONITOR = new Vector3(0.055, 0.335, -0.447);

const caja = (d: Map<string, Malla>, ...L: [string, readonly [number, number, number]][]): Box3 =>
  L.reduce((b, [n, o]) => {
    const g = d.get(n);
    return g ? b.union(_b.copy(g.caja).translate(_e.set(...o))) : b;
  }, new Box3());
/** Un equipo de práctica con lo que la clase ya da por puesto. */
function segun(e: Escena): Armado {
  let a = traer(VACIO, PRACTICA).a;
  for (const c of e.puestas) {
    const p = a.piezas.find((x) => producto(x.id).categoria === c);
    if (p) a = poner(a, p.clave);
  }
  return a;
}
/** Dónde se acerca la pieza a la que le toca, en la clase. */
function puestos(c: Categoria, b: Box3): Sitio[] {
  return (PUESTOS[c] ?? []).map(([x, z, g]) => {
    const cx = c === "gpu" || c === "fuente" ? (b.min.x + b.max.x) / 2 : 0,
      cz = c === "fuente" ? (b.min.z + b.max.z) / 2 : 0,
      echada = c === "gpu" || c === "ram";
    return {
      p: new Vector3(x - cx, c === "gpu" ? 0.0046 : c === "ram" ? 0.0034 : 0, z - cz),
      q: echada ? ACOSTADA.clone() : ry(g),
    };
  });
}
/** Dónde espera cada pieza sobre la mesa. `j`: cuántas iguales hay antes. */
function casas(p: Producto, j: number, b: Box3): Sitio[] {
  const S = (x: number, y: number, z: number, q = I): Sitio => ({
      p: new Vector3(x, y - (Math.abs(x) > 0.7 ? 0.0032 : 0), z),
      q: q.clone(),
    }),
    an = b.max.x - b.min.x,
    fo = b.max.z - b.min.z;
  switch (p.categoria) {
    case "cpu":
      return [S(-0.36, 0, 0.262, ry(-0.22))];
    case "ram":
      return Array.from({ length: p.modulos }, (_, k) => S(j ? -0.512 : -0.205, 0.0034, 0.322 - k * 0.039, ACOSTADA));
    case "disco":
      return [p.tipo === "M.2" ? S(-0.1, 0, 0.312 - j * 0.034) : S(0.02 + j * 0.115, 0, 0.286)];
    case "placa":
      return [S(-0.3 - (b.min.x + an / 2), 0.0024, -0.035 - (b.min.z + fo / 2))];
    case "gpu":
      return [S(-0.655 - p.largo / 2000, 0.0046, 0.158, ACOSTADA)];
    case "fuente":
      return [S(-0.62 - (b.min.x + an / 2), 0, -0.2 - (b.min.z + fo / 2))];
    case "frio":
      return p.tipo === "agua"
        ? [S(0.7, 0, 0.055), S(0.71, 0.0605, -0.165)]
        : [S(0.7, 0, -0.07, ry(p.alto > 100 ? -0.75 : 0.4))];
    case "gabinete": {
      const g = GABINETES[p.id]!;
      return [S(CENTRO_GAB.x - g.fondo / 2, 0, CENTRO_GAB.z - g.alto / 2)];
    }
  }
}

/** La mesa de armado: las piezas del carrito fuera de su caja, cada una con su hueco. */
export class Mesa {
  activa = false;
  /** 0: se mira desde los ojos; 1: inclinado sobre la mesa */ k = 0;
  quieto = false;
  /** cambia cuando algo se mueve */ firma = 0;
  fase: Fase = "armando";
  readonly pantalla: Pantalla;
  readonly luces = { value: 0 };
  /** ángulo de la cámara al caminar */ base = 62;
  /** la luz que queda dentro del gabinete encendido */ private readonly foco: Foco = {
    p: new Vector3(0, -9, 0),
    c: new Color(0, 0, 0),
  };
  private readonly charco: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly grupo = new Group();
  private readonly extra = new Group();
  private readonly material: Material;
  private readonly vidrio: Material;
  private readonly mFantasma = silueta();
  /** la misma, solo en profundidad: va antes y tapa lo de adentro */ private readonly mHueco = silueta(false);
  private readonly mMancha: ShaderMaterial;
  private readonly plano = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  private readonly bloque: BufferGeometry;
  private a: Armado = VACIO;
  private readonly objs = new Map<string, Obj>();
  private quiere: readonly string[] = [];
  private anims: Anim[] = [];
  private cola: string[] = [];
  private solo = false;
  private ritmo = 0;
  private aviso: Consejo | null = null;
  private antes = "";
  private readonly cables = new Map<string, Cable>();
  private fantasma: { clave: string; g: Group } | null = null;
  private sobre: Obj | null = null;
  private arr: {
    o: Obj;
    hit: Vector3;
    /** por donde se mira, en el sistema de la mesa */ rayo: Ray;
    activo: boolean;
    tactil: boolean;
    iman: boolean;
  } | null = null;
  private hueco: Hueco = { x: 0, y: 0, ancho: 1, alto: 1 };
  private ancho = 1;
  private alto = 1;
  private vistaDe = "";
  private zoom = 1;
  private readonly pan = new Vector3();
  private yaw = 0;
  private pitch = 0;
  private readonly cam: Sitio & { listo: boolean } = { p: new Vector3(), q: new Quaternion(), listo: false };
  private readonly meta: Sitio = { p: new Vector3(), q: new Quaternion() };
  private sucia = true;
  private fov = 0;
  private pie = 0;
  private giroPie = GIRO_PIE;
  private vGiro = 0;
  private gira = 0;
  private vueltas = 0;
  private arranque: { t: number; n: number; lineas: [string, string][] } | null = null;
  private movio = false;
  private viva = true;
  private porEncender = false;
  /** lo que pide la clase */ private lec: Escena | null = null;
  /** mientras dura la clase, lo que la persona tenía sobre la mesa */ private suyo: Armado | null = null;
  private turno = 0;
  private montada = true;
  private girando: number | null = null;
  /** segundos que faltan mirando por detrás, mientras entra el cable del monitor */ private porVer = 0;
  private pasta: { n: number; m: Mesh } | null = null;
  private readonly untos: (BufferGeometry | null)[] = [null, null, null];
  private video: { haz: Haz; malla: Mesh; toma: Mesh; curva: Curva; k: number; meta: number } | null = null;
  private lejos = true;
  constructor(
    escena: Scene,
    moviles: Scene,
    private readonly taller: Taller,
    private readonly cerca: (id: string) => Promise<Map<string, Malla>>,
    private readonly sonido: SonidoTaller,
    private readonly av: {
      cambio(e: EstadoMesa): void;
      sombra(): void;
      /** en la clase, encajó la pieza que tocaba */ puso(c: Categoria): void;
      /** no se pudo bajar el equipo de práctica */ sinPiezas(): void;
    },
    r: WebGLRenderer,
  ) {
    for (const g of [this.grupo, this.extra]) {
      g.position.set(TX, TY + 0.0008, 0);
      g.rotation.y = -Math.PI / 2;
      g.updateMatrixWorld(true);
    }
    this.grupo.name = "mesa";
    moviles.add(this.grupo);
    escena.add(this.extra);
    const T = taller.rec.tex;
    this.material = materialPieza({ map: T.piezas_albedo!, nra: T.piezas_nra!, luces: this.luces, foco: this.foco });
    (this.material as MeshStandardMaterial).envMapIntensity = 1.35;
    /* la lámpara que cuelga sobre la mesa */ this.vidrio = taller.materialVidrio;
    this.pantalla = new Pantalla(Math.min(8, r.capabilities.getMaxAnisotropy()));
    escena.add(this.pantalla.malla);
    this.mMancha = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: { m: { value: [0.1, 0.1] }, s: { value: 0.02 }, f: { value: 0.5 } },
      vertexShader: /* glsl */ `uniform vec2 m; uniform float s; varying vec2 vP; void main() { vec2 t = m + 2.4 * s; vP = position.xz * 2. * t; gl_Position = projectionMatrix * modelViewMatrix * vec4( vP.x, 0., vP.y, 1. ); }`,
      fragmentShader: /* glsl */ `uniform vec2 m; uniform float s, f; varying vec2 vP; void main() { vec2 a = tanh( 1.25 * ( vP + m ) / s ) - tanh( 1.25 * ( vP - m ) / s ); gl_FragColor = vec4( 0., 0., 0., a.x * a.y * .25 * f ); }`,
    });
    // lo que sale por el vidrio alumbra el tapete: aclara lo que ya está pintado ahí
    this.charco = new Mesh(
      new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        blending: CustomBlending,
        blendEquation: AddEquation,
        blendSrc: DstColorFactor,
        blendDst: OneFactor,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
        uniforms: { k: { value: 0 } },
        vertexShader: /* glsl */ `varying vec2 vP; void main() { vP = vec2( position.x * 2., position.z + .5 ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }`,
        fragmentShader: /* glsl */ `uniform float k; varying vec2 vP; void main() { float a = 1. - smoothstep( .30 + .35 * vP.y, .72 + .28 * vP.y, abs( vP.x ) ), y = 1. - vP.y; gl_FragColor = vec4( vec3( 1., .74, .40 ) * a * y * y * smoothstep( 0., .03, vP.y ) * k, 1. ); }`,
      }),
    );
    this.charco.scale.set(0.74, 1, 0.46);
    this.charco.visible = false;
    this.charco.renderOrder = 3;
    this.extra.add(this.charco);
    this.bloque = bloquePlastico();
    this.capaVidrio(r);
  }
  private capaVidrio(_r: WebGLRenderer): void {
    /* el vidrio va en otra capa: la sombra del sol lo atraviesa */ this.taller.etapa.camara.layers.enable(1);
  }
  /** Un ejemplo de cada material, para compilarlos antes de que hagan falta. */
  muestras(): { moviles: Object3D[]; escena: Object3D[] } {
    const g = this.taller.rec.piezas.get("ryzen-5_2")!.geo,
      m = new Mesh(g, this.material);
    m.receiveShadow = true;
    const v = new Mesh(g, this.vidrio);
    v.layers.set(1);
    return {
      moviles: [m],
      escena: [
        new Mesh(this.plano, this.mMancha),
        new Mesh(g, this.mFantasma),
        new Mesh(g, this.mHueco),
        new Mesh(this.charco.geometry, this.charco.material),
        v,
      ],
    };
  }
  /** Va bajando los modelos mientras la persona camina hacia la mesa. */
  adelantar(): void {
    for (const id of this.quiere) this.cerca(id).catch(() => undefined);
  }
  usa(id: string): boolean {
    return (
      this.quiere.includes(id) || this.a.piezas.some((p) => p.id === id) || !!this.suyo?.piezas.some((p) => p.id === id)
    );
  }

  // ───────── entrar y salir
  entrar(): void {
    this.activa = true;
    this.zoom = 1;
    this.pan.set(0, 0, 0);
    this.yaw = this.pitch = 0;
    this.sucia = true;
    this.cam.listo = false;
    if (this.quieto) this.k = 1;
    this.proyecta(false);
    if (this.lec) this.empezarClase();
    else this.sincronizar(true);
    if (this.fase === "encendida") this.sonido.ventiladores(true);
    this.antes = "";
    this.avisar();
  }
  salir(): void {
    this.activa = false;
    this.solo = false;
    this.cola = [];
    this.aviso = null;
    this.soltarArrastre();
    this.sobre = null;
    this.quitarFantasma();
    if (this.quieto) this.k = 0;
    this.proyecta(true);
    this.sonido.ventiladores(false);
  }
  /** Lejos de la mesa, sus piezas dan sombra con las del edificio; mientras se arma, con la sombra viva. */
  private proyecta(si: boolean): void {
    this.grupo.traverse((o) => {
      if (o instanceof Mesh) o.castShadow = si && o.material !== this.vidrio;
    });
  }
  /** La computadora recién armada sale entera de la mesa: queda una copia lista para el carrito y la mesa, libre. */
  entregar(): Torre | null {
    const o = this.de("gabinete");
    if (!o || this.suyo || this.fase !== "encendida") return null;
    const G = GABINETES[o.id]!,
      g = o.cuerpos[0]!.g,
      copia = g.clone(true),
      grupo = new Group(),
      propias: BufferGeometry[] = [];
    g.updateWorldMatrix(true, true);
    // los cables y las mangueras se deforman con la mesa: la copia se queda con los suyos
    for (const x of this.objs.values())
      if (x.mangas) {
        const m = this.grupo.children.find((c) => c instanceof Mesh && c.geometry === x.mangas!.geo);
        if (!m) continue;
        const n = m.clone();
        n.matrix.copy(g.matrixWorld).invert().multiply(m.matrixWorld).decompose(n.position, n.quaternion, n.scale);
        copia.add(n);
      }
    copia.traverse((m) => {
      if (!(m instanceof Mesh) || m.frustumCulled) return;
      m.geometry = (m.geometry as BufferGeometry).clone();
      propias.push(m.geometry as BufferGeometry);
    });
    copia.position.set(-G.fondo / 2, 0, -G.alto / 2);
    copia.quaternion.identity();
    grupo.add(copia);
    const p = new Vector3(G.fondo / 2, 0, G.alto / 2).applyMatrix4(g.matrixWorld),
      q = g.getWorldQuaternion(new Quaternion());
    this.quiere = [];
    // la copia ocupa su lugar en el mismo cuadro: la original se quita sin despedirse
    const si = this.activa;
    this.activa = false;
    this.limpiar();
    this.activa = si;
    this.a = VACIO;
    this.avisar();
    return { grupo, propias, medida: [G.fondo, G.ancho, G.alto], p, q };
  }
  /** Una que ya estaba armada vuelve a la mesa, abierta y con todo en su sitio. */
  recibir(ids: readonly string[]): void {
    if (this.suyo) return;
    this.limpiar();
    this.quiere = [...ids];
    let a = traer(VACIO, ids).a;
    for (let s = siguiente(a); s; s = siguiente(a)) a = poner(a, s.clave);
    this.a = a;
    void this.montar(0);
  }
  /** Las piezas que lleva la persona. Las nuevas salen de su caja recién al acercarse a la mesa. */
  traer(ids: readonly string[]): void {
    if (ids.join() === this.quiere.join()) return;
    this.quiere = [...ids];
    this.sincronizar(this.activa);
  }
  private sincronizar(entran: boolean): void {
    if (this.suyo || !this.montada) return; // en la clase la mesa tiene otras piezas: al terminar se pone al día
    const antes = this.a.piezas.map((p) => p.id),
      ids = entran
        ? this.quiere
        : [...this.quiere].reduce<string[]>((L, id) => {
            const i = antes.indexOf(id);
            if (i >= 0) {
              antes.splice(i, 1);
              L.push(id);
            }
            return L;
          }, []);
    if (ids.join() === this.a.piezas.map((p) => p.id).join()) return;
    if (this.fase !== "armando") this.abrir(true);
    const r = traer(this.a, ids),
      vuelven = this.a.puestas.filter(
        (q) => !r.a.puestas.some((p) => p.clave === q.clave) && !r.salen.includes(q.clave),
      );
    this.a = r.a;
    for (const q of vuelven) {
      const o = this.objs.get(q.clave);
      if (o) this.aCasa(o);
    }
    for (const c of r.salen) {
      this.cola = this.cola.filter((x) => x !== c);
      const o = this.objs.get(c);
      if (o) this.despedir(o);
    }
    this.aviso = null;
    let n = 0;
    for (const p of r.entran) void this.desempacar(p, n++ * 0.09);
    this.revisarCables();
    this.avisar();
  }
  private async desempacar(p: Pieza, espera: number): Promise<void> {
    let d: Map<string, Malla>;
    try {
      d = await this.cerca(p.id);
    } catch {
      return;
    }
    if (!this.viva || !this.a.piezas.some((q) => q.clave === p.clave) || this.objs.has(p.clave)) return;
    const o = this.crear(p, d);
    this.objs.set(p.clave, o);
    this.llegar(o, espera);
    const q = puestaDe(this.a, p.clave);
    if (q) this.colocarYa(o, q);
    if (o.cat === "gabinete") this.ranurasYa();
    if (!this.activa) this.proyecta(true);
    this.avisar();
  }
  /** Sale del carrito y se posa en su sitio. Si nadie está mirando, ya está ahí. */
  private llegar(o: Obj, espera: number): void {
    o.cuerpos.forEach((c, i) => {
      this.grupo.add(c.g);
      c.g.quaternion.copy(c.casa.q);
      if (!this.activa) {
        c.g.position.copy(c.casa.p);
        this.movio = true;
        return;
      }
      c.g.position.copy(CARRITO);
      c.g.scale.setScalar(0.001);
      const de = c.g.position.clone();
      this.anima({
        c,
        dura: 0.72,
        espera: espera + i * 0.06,
        f: (t) => {
          const e = entraSale(t);
          c.g.visible = true;
          c.g.position.lerpVectors(de, c.casa.p, e);
          c.g.position.y += Math.sin(Math.PI * e) * 0.16;
          c.g.scale.setScalar(mezcla(0.35, 1, suave(0, 0.7, t)));
        },
        ecos: [
          [
            0.98,
            () => {
              if (this.activa) this.sonido.caja(0.22);
            },
          ],
        ],
      });
      if (c.anim) c.g.visible = false; // cada pieza entra en la gráfica cuando le toca salir, no todas en el mismo fotograma
    });
  }
  private crear(p: Pieza, d: Map<string, Malla>): Obj {
    const pr = producto(p.id),
      cat = pr.categoria,
      esta = [...this.objs.values()]
        .filter(
          (o) =>
            o.cat === cat &&
            (cat !== "disco" || (producto(o.id) as { tipo?: string }).tipo === (pr as { tipo?: string }).tipo),
        )
        .map((o) => o.j);
    let j = 0;
    while (esta.includes(j)) j++;
    const o: Obj = {
      clave: p.clave,
      id: p.id,
      cat,
      j,
      cuerpos: [],
      giran: [],
      tapas: [],
      vents: [],
      pci: [],
      puerta: null,
      mangas: null,
    };
    const una = (n: string, en: Object3D, pos?: readonly [number, number, number]): Mesh | null => {
        const g = d.get(n);
        if (!g) return null;
        const v = n === "vidrio",
          m = new Mesh(g.geo, v ? this.vidrio : this.material);
        m.name = n;
        m.receiveShadow = !v;
        if (v) {
          m.layers.set(1);
          m.renderOrder = 12;
        }
        if (pos) m.position.set(...pos);
        en.add(m);
        return m;
      },
      giros = (en: Object3D): void => {
        for (const x of GIROS[p.id] ?? []) {
          const m = una("rotor", en, x.p);
          if (m) o.giran.push({ m, eje: EJE[x.eje] });
        }
      };
    const cuerpo = (b: Box3): Group => {
        const g = new Group();
        g.name = p.id;
        o.cuerpos.push({
          g,
          casa: { p: new Vector3(), q: new Quaternion() },
          caja: b,
          anim: null,
          alza: 0,
          mancha: null,
        });
        return g;
      },
      O = [0, 0, 0] as const;
    if (cat === "ram")
      for (let i = 0; i < (pr as { modulos: number }).modulos; i++) una("cuerpo", cuerpo(caja(d, ["cuerpo", O])));
    else if (p.id === "frio-agua") {
      una("cuerpo", cuerpo(caja(d, ["cuerpo", O])));
      const g = cuerpo(caja(d, ["radiador", O]));
      una("radiador", g);
      giros(g);
      o.mangas = new Haz(2, 34, 10, 0.0058, "tela", [0.075, 0.078, 0.085], 9);
      const m = new Mesh(o.mangas.geo, this.material);
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.name = "mangas";
      this.grupo.add(m);
    } else {
      const g = cuerpo(caja(d, ["cuerpo", O]));
      una("cuerpo", g);
      giros(g);
      for (const n of ["tapa", "tapa1", "tapa2"]) {
        const t = una(n, g);
        if (t) o.tapas.push(t);
      }
      if (cat === "gabinete") {
        const G = GABINETES[p.id]!;
        for (const v of G.vent) {
          const h = new Group();
          h.position.set(...v.p);
          una("vent", h);
          const m = una("rotor", h);
          if (m) o.giran.push({ m, eje: EJE.x });
          g.add(h);
          o.vents.push({ z: v.p[2], frente: v.frente, g: h });
        }
        for (const c of G.pci) {
          const m = una("pci", g, c);
          if (m) o.pci.push(m);
        }
        const pu = new Group();
        una("cubierta", pu);
        una("vidrio", pu);
        pu.visible = false;
        g.add(pu);
        o.puerta = pu;
      }
    }
    this.hogar(o);
    o.cuerpos.forEach((c) => {
      const m = new Mesh(this.plano, this.mMancha.clone());
      m.renderOrder = 3;
      m.frustumCulled = m.visible = false;
      this.extra.add(m);
      c.mancha = m;
    });
    return o;
  }
  /** Dónde espera la pieza: en la clase, la que toca se acerca a su hueco. Devuelve si cambió. */
  private hogar(o: Obj): boolean {
    const b = o.cuerpos[0]!.caja,
      S = this.suyo && this.lec?.pon === o.cat ? puestos(o.cat, b) : [],
      L = S.length ? S : casas(producto(o.id), o.j, b);
    let si = false;
    o.cuerpos.forEach((c, i) => {
      if (c.casa.p.distanceTo(L[i]!.p) > 1e-4) si = true;
      c.casa = L[i]!;
    });
    return si;
  }
  /** Sin animación: para lo que ya estaba puesto cuando llegó su modelo. */
  private colocarYa(o: Obj, q: Puesta): void {
    for (const [i, d] of this.destinos(o, q).entries()) {
      const c = o.cuerpos[i]!;
      this.cortar(c);
      c.g.visible = true;
      c.g.scale.setScalar(1);
      d.padre.add(c.g);
      c.g.position.copy(d.s.p);
      c.g.quaternion.copy(d.s.q);
    }
    if (o.cat === "gpu") this.ranurasYa();
    this.movio = true;
  }
  private despedir(o: Obj): void {
    this.objs.delete(o.clave);
    if (this.sobre === o) this.sobre = null;
    if (this.arr?.o === o) this.arr = null;
    this.quitarFantasma();
    let n = o.cuerpos.length;
    for (const c of o.cuerpos) {
      this.cortar(c);
      this.grupo.attach(c.g);
      const de = c.g.position.clone(),
        fin = (): void => {
          c.g.removeFromParent();
          this.quitarMancha(c);
          if (!--n && o.mangas) {
            this.grupo.children
              .filter((m) => m instanceof Mesh && m.geometry === o.mangas!.geo)
              .forEach((m) => m.removeFromParent());
            o.mangas.destruir();
          }
          this.av.sombra();
        };
      if (this.activa)
        this.anima({
          c,
          dura: 0.45,
          espera: 0,
          f: (t) => {
            const e = entraSale(t);
            c.g.position.lerpVectors(de, CARRITO, e);
            c.g.position.y += Math.sin(Math.PI * e) * 0.12;
            c.g.scale.setScalar(Math.max(0.001, 1 - suave(0.4, 1, t)));
          },
          ecos: [],
          fin,
        });
      else fin();
    }
  }
  private quitarMancha(c: Cuerpo): void {
    if (c.mancha) {
      c.mancha.removeFromParent();
      c.mancha.material.dispose();
      c.mancha = null;
    }
  }

  // ───────── movimiento de las piezas
  private anima(a: Omit<Anim, "t">): void {
    const x: Anim = { ...a, t: 0 };
    if (x.c) {
      this.cortar(x.c);
      x.c.anim = x;
      x.c.g.visible = true;
    }
    if (this.quieto) {
      x.f(1);
      if (x.c) x.c.anim = null;
      x.fin?.();
      this.movio = true;
      return;
    }
    this.anims.push(x);
  }
  private cortar(c: Cuerpo): void {
    if (c.anim) {
      this.anims = this.anims.filter((x) => x !== c.anim);
      c.anim = null;
    }
  }
  private de(cat: Categoria): Obj | undefined {
    return [...this.objs.values()].find((o) => o.cat === cat);
  }
  /** El grupo que sostiene cada cuerpo y su pose dentro de él. */
  private destinos(o: Obj, q: Puesta): { padre: Object3D; s: Sitio }[] {
    const pl = this.de("placa"),
      gb = this.de("gabinete"),
      P = pl && PLACAS[pl.id],
      G = gb && GABINETES[gb.id],
      S = (h: { p: readonly number[]; q: readonly number[] }): Sitio => ({
        p: new Vector3(...(h.p as [number, number, number])),
        q: new Quaternion(...(h.q as [number, number, number, number])),
      }),
      enP = (h: { p: readonly number[]; q: readonly number[] }): { padre: Object3D; s: Sitio } => ({
        padre: pl!.cuerpos[0]!.g,
        s: S(h),
      }),
      enG = (h: { p: readonly number[]; q: readonly number[] }): { padre: Object3D; s: Sitio } => ({
        padre: gb!.cuerpos[0]!.g,
        s: S(h),
      });
    if (o.id === "frio-agua") return P && G?.radiador ? [enP(P.frio[0]!), enG(G.radiador)] : [];
    if (q.en === "placa")
      return P ? q.i.map((i) => enP((P[q.ranura as "ram"] as { p: number[]; q: number[] }[])[i]!)) : [];
    if (!G) return [];
    const D = enG(q.ranura === "placa" ? G.placa : q.ranura === "fuente" ? G.fuente : G.discos[q.i[0]!]!);
    if (q.ranura === "fuente" && gb!.id !== "gabinete-mini")
      D.s.p.z += Math.max(0, ALTO_ATX - o.cuerpos[0]!.caja.max.y);
    /* una fuente chica en un gabinete grande también se apoya en el piso */ return [D];
  }
  /** Una pose de `padre` vista desde la mesa. */
  private enMesa(padre: Object3D, s: Sitio): Sitio {
    padre.updateWorldMatrix(true, false);
    _m.compose(s.p, s.q, _e.set(1, 1, 1))
      .premultiply(padre.matrixWorld)
      .premultiply(this.grupo.matrixWorld.clone().invert());
    const r = { p: new Vector3(), q: new Quaternion() };
    _m.decompose(r.p, r.q, _e);
    return r;
  }
  /** Vuela hasta encima de su hueco, se alinea y baja derecho. */
  private meter(o: Obj, q: Puesta): void {
    const D = this.destinos(o, q),
      grande = o.cat === "placa" || o.cat === "fuente" || o.cat === "gpu";
    if (o.tapas.length) void 0;
    if (q.ranura === "m2") this.levantarTapa(q.i[0]!);
    let n = D.length;
    D.forEach(({ padre, s }, i) => {
      const c = o.cuerpos[i]!;
      this.cortar(c);
      padre.attach(c.g);
      c.alza = 0;
      const p0 = c.g.position.clone(),
        q0 = c.g.quaternion.clone(),
        sobre = s.p.clone().add(_v.set(0, grande ? 0.1 : 0.055, 0)),
        alto = grande ? 0.06 : 0.09;
      this.anima({
        c,
        firme: true,
        dura: grande ? 1.05 : 0.82,
        espera: i * 0.13,
        f: (t) => {
          const e = entraSale(Math.min(1, t / 0.66)),
            h = Math.max(0, (t - 0.66) / 0.34);
          c.g.quaternion.slerpQuaternions(q0, s.q, suave(0.05, 0.9, e));
          if (h > 0) c.g.position.lerpVectors(sobre, s.p, h * h * (1.6 - 0.6 * h));
          else {
            c.g.position.lerpVectors(p0, sobre, e);
            c.g.position.y += Math.sin(Math.PI * e) * alto;
          }
          c.g.scale.setScalar(1);
        },
        ecos: [
          [
            0.985,
            () => {
              if (!this.activa) return;
              if (grande) {
                this.sonido.caja(0.5);
                this.sonido.tornillo();
              } else this.sonido.encaja();
            },
          ],
        ],
        fin: () => {
          if (!--n) this.asentada(o);
        },
      });
    });
    if (o.cat === "gpu") this.abrirRanuras(o.id, true);
    if (o.id === "frio-agua") this.ventFrente(false);
  }
  private asentada(o: Obj): void {
    this.revisarCables();
    this.avisar();
    this.firma++;
    if (this.suyo) this.av.puso(o.cat);
  }
  private aCasa(o: Obj, espera = 0): void {
    if (o.cat === "gpu") this.abrirRanuras(o.id, false);
    if (o.id === "frio-agua") this.ventFrente(true);
    this.revisarCables();
    o.cuerpos.forEach((c, i) => {
      this.cortar(c);
      this.grupo.attach(c.g);
      const p0 = c.g.position.clone(),
        q0 = c.g.quaternion.clone(),
        lejos = p0.distanceTo(c.casa.p),
        sube = Math.min(0.16, 0.03 + lejos * 0.3);
      if (lejos < 0.001 && c.g.quaternion.angleTo(c.casa.q) < 0.01) return;
      this.anima({
        c,
        dura: lim(0.35 + lejos * 0.55, 0.35, 0.8),
        espera: espera + i * 0.07,
        f: (t) => {
          const e = entraSale(t);
          c.g.position.lerpVectors(p0, c.casa.p, e);
          c.g.position.y += Math.sin(Math.PI * Math.min(1, e * 1.02)) * sube;
          c.g.quaternion.slerpQuaternions(q0, c.casa.q, suave(0.1, 0.95, e));
          c.g.scale.setScalar(1);
        },
        ecos: [
          [
            0.97,
            () => {
              if (this.activa) this.sonido.caja(0.18);
            },
          ],
        ],
        fin: () => {
          if (i === o.cuerpos.length - 1) this.avisar();
        },
      });
    });
  }
  /** Se acerca, empuja, no entra y vuelve a su lugar. */
  private resistir(o: Obj): void {
    const l = lugar(this.a, o.clave),
      D = l ? this.destinos(o, l) : [],
      anf = this.de(
        o.cat === "placa" ||
          o.cat === "fuente" ||
          (o.cat === "disco" && (producto(o.id) as { tipo?: string }).tipo === "SATA")
          ? "gabinete"
          : "placa",
      );
    o.cuerpos.forEach((c, i) => {
      this.cortar(c);
      this.grupo.attach(c.g);
      const d = D[i],
        s = d
          ? this.enMesa(d.padre, d.s)
          : anf
            ? this.enMesa(anf.cuerpos[0]!.g, {
                p: anf.cuerpos[0]!.caja.getCenter(new Vector3()).setY(anf.cuerpos[0]!.caja.max.y),
                q: I.clone(),
              })
            : { p: c.casa.p.clone().add(_v.set(0, 0.05, 0)), q: c.casa.q.clone() },
        p0 = c.g.position.clone(),
        q0 = c.g.quaternion.clone(),
        sobre = s.p.clone();
      sobre.y += 0.06;
      const topa = s.p.clone();
      topa.y += 0.014;
      this.anima({
        c,
        firme: true,
        dura: 1.05,
        espera: i * 0.1,
        f: (t) => {
          const e = entraSale(Math.min(1, t / 0.55)),
            h = suave(0.55, 0.68, t),
            v = lim((t - 0.66) / 0.34, 0, 1);
          c.g.position.lerpVectors(p0, sobre, e);
          c.g.position.y += Math.sin(Math.PI * e) * 0.06;
          if (h > 0) c.g.position.lerpVectors(sobre, topa, h);
          c.g.position.x += Math.sin(v * 26) * 0.0055 * (1 - v) * (v > 0 ? 1 : 0);
          c.g.quaternion.slerpQuaternions(q0, s.q, suave(0.05, 0.9, e));
        },
        ecos: i ? [] : [[0.66, () => this.sonido.topa()]],
        fin: () => {
          if (i === o.cuerpos.length - 1) {
            this.aCasa(o);
            this.avisar();
          }
        },
      });
    });
  }
  /** Un saltito: «primero voy yo». */
  private saltar(o: Obj | undefined): void {
    for (const c of o?.cuerpos ?? []) {
      if (c.anim || c.g.parent !== this.grupo) continue;
      const y = c.g.position.y;
      this.anima({
        c,
        dura: 0.5,
        espera: 0,
        f: (t) => {
          c.g.position.y = y + Math.abs(Math.sin(t * Math.PI * 2)) * 0.022 * (1 - t);
        },
        ecos: [],
        fin: () => {
          c.g.position.y = y;
        },
      });
    }
  }
  private levantarTapa(i: number): void {
    const t = this.de("placa")?.tapas[i];
    if (t)
      this.anima({
        dura: 1.15,
        espera: 0,
        f: (x) => {
          t.position.y = 0.06 * suave(0, 0.28, x) * (1 - suave(0.84, 1, x));
        },
        ecos: [
          [
            0.98,
            () => {
              if (this.activa) this.sonido.encaja();
            },
          ],
        ],
      });
  }
  /** Deja quitadas las tapitas que ocupa la tarjeta ya puesta, sin animación. */
  private ranurasYa(): void {
    const t = this.de("gpu"),
      n = t && puestaDe(this.a, t.clave) ? (RANURAS[t.id] ?? 2) : 0;
    this.de("gabinete")?.pci.forEach((m, i) => {
      m.visible = i >= n;
      m.position.y = i < n ? 0.16 : 0;
      m.scale.setScalar(1);
    });
  }
  private abrirRanuras(gpu: string, si: boolean): void {
    const n = RANURAS[gpu] ?? 2,
      g = this.de("gabinete");
    g?.pci.slice(0, n).forEach((m) => {
      const y = m.position.y,
        a = si ? 0.16 : 0;
      if (m.visible !== si && Math.abs(y - a) < 1e-4) return;
      m.visible = true;
      this.anima({
        dura: 0.4,
        espera: si ? 0 : 0.3,
        f: (t) => {
          m.position.y = mezcla(y, a, entraSale(t));
          m.scale.setScalar(Math.max(0.001, si ? 1 - t * t : t));
        },
        ecos: [],
        fin: () => {
          m.visible = !si;
        },
      });
    });
  }
  /** El radiador trae sus propios ventiladores: los dos del frente le dejan el lugar. */
  private ventFrente(si: boolean): void {
    for (const v of this.de("gabinete")?.vents ?? [])
      if (v.frente && v.z < 0.32) {
        const g = v.g,
          y0 = GABINETES[this.de("gabinete")!.id]!.vent.find((q) => q.p[2] === v.z)!.p[1];
        g.visible = true;
        this.anima({
          dura: 0.5,
          espera: si ? 0.25 : 0,
          f: (t) => {
            const e = si ? 1 - entraSale(t) : entraSale(t);
            g.position.y = y0 + e * 0.2;
            g.scale.setScalar(Math.max(0.001, 1 - e));
          },
          ecos: [],
          fin: () => {
            g.visible = si;
          },
        });
      }
  }

  // ───────── órdenes
  ordenar(o: OrdenMesa): void {
    if (this.suyo) {
      const x = o.t === "ponla" && this.lec?.pon && this.de(this.lec.pon);
      if (x) this.alternar(x.clave);
      return;
    }
    if (o.t === "ponla") return;
    if (o.t === "abrir") {
      this.abrir();
      return;
    }
    if (this.fase !== "armando") return;
    this.aviso = null;
    this.porEncender = false;
    if (o.t === "tocar") this.alternar(o.clave);
    else if (o.t === "solo") {
      this.solo = !this.solo;
      this.cola = [];
    } else if (o.t === "encender") this.encender();
    else {
      this.solo = false;
      this.cola = [];
      const n = [...this.a.puestas].reverse();
      this.a = { ...this.a, puestas: [] };
      n.forEach((q, i) => {
        const p = this.objs.get(q.clave);
        if (p) this.aCasa(p, i * 0.07);
      });
    }
    this.avisar();
  }
  private alternar(clave: string): void {
    const o = this.objs.get(clave);
    if (!o || o.cat === "gabinete" || o.cuerpos.some((c) => c.anim?.firme)) return;
    if (this.suyo) {
      if (!puestaDe(this.a, clave)) this.intentar(o);
      return;
    }
    if (puestaDe(this.a, clave)) this.retirar(o);
    else if (!this.cola.includes(clave)) this.cola.push(clave);
  }
  private retirar(o: Obj, enMano = false): void {
    this.solo = false;
    const S = salenCon(this.a, o.clave);
    this.a = sacar(this.a, o.clave);
    S.forEach((c, i) => {
      const p = this.objs.get(c);
      if (p && !(enMano && p === o)) this.aCasa(p, i * 0.12);
    });
    this.sonido.toma();
    this.revisarCables();
  }
  /** Siguiente pieza de la fila. La placa espera a que todo lo suyo haya terminado de encajar. */
  private avanzar(dt: number): void {
    this.ritmo -= dt;
    if (this.fase !== "armando" || !this.activa) return;
    const firmes = this.anims.filter((x) => x.firme);
    if (this.porEncender && !firmes.length) {
      this.encender();
      return;
    }
    const clave = this.cola[0] ?? (this.solo ? siguiente(this.a)?.clave : undefined);
    if (!clave) {
      if (this.solo && !firmes.length) {
        this.solo = false;
        this.avisar();
      }
      return;
    }
    const o = this.objs.get(clave);
    if (!o) {
      if (this.cola[0] === clave && !this.a.piezas.some((p) => p.clave === clave)) this.cola.shift();
      return;
    }
    const base = this.de("placa"),
      gab = this.de("gabinete"),
      va = (x: Obj | undefined): boolean => !!x?.cuerpos.some((c) => c.anim);
    if (firmes.length && (o.cat === "placa" || va(base) || this.ritmo > 0)) return;
    if (o !== base && base?.cuerpos[0]!.anim) return;
    if (gab?.cuerpos[0]!.anim) return;
    if (this.cola[0] === clave) this.cola.shift();
    this.intentar(o);
    this.ritmo = 0.4;
  }
  private intentar(o: Obj): void {
    if (puestaDe(this.a, o.clave)) return;
    if (this.suyo && o.cat !== this.lec?.pon) {
      this.sonido.topa();
      this.aCasa(o);
      this.saltar(this.lec?.pon ? this.de(this.lec.pon) : undefined);
      return;
    }
    const m = impide(this.a, o.clave);
    if (!m) {
      const q = lugar(this.a, o.clave);
      if (!q) return;
      this.a = poner(this.a, o.clave);
      this.aviso = null;
      this.quitarFantasma();
      this.sonido.toma();
      this.meter(o, q);
      this.avisar();
      return;
    }
    this.solo = false;
    this.cola = [];
    const hay = m.tipo === "falta" ? this.de(m.categoria) : undefined;
    this.aviso =
      m.tipo === "choque"
        ? { tono: "error", texto: m.choque.texto, arreglo: m.choque.arreglo, ver: o.cat, clave: o.clave }
        : { tono: "pista", texto: m.texto, ...(hay ? { clave: hay.clave } : { ver: m.categoria }) };
    if (m.tipo === "choque") this.resistir(o);
    else {
      this.sonido.topa();
      this.aCasa(o);
      this.saltar(hay);
    }
    this.avisar();
  }

  // ───────── cables y mangueras
  private revisarCables(): void {
    const pl = this.de("placa"),
      gb = this.de("gabinete"),
      fu = this.de("fuente"),
      gp = this.de("gpu"),
      en = (o: Obj | undefined): boolean => !!o && !!puestaDe(this.a, o.clave) && !o.cuerpos.some((c) => c.anim?.firme),
      base = !!gb && !!fu && dentro(this.a) && en(pl) && en(fu),
      quiere = new Set<string>();
    if (base) {
      for (const k of ["atx", "eps"] as const) if (!this.suyo || this.lec?.cables.includes(k)) quiere.add(k);
      if (gp && en(gp) && gp.id !== "gpu-50") quiere.add("gpu");
    }
    for (const [k, c] of this.cables) c.meta = quiere.has(k) ? 1 : 0;
    for (const k of quiere) if (!this.cables.has(k)) this.tender(k, pl!, gb!, gp);
  }
  private tender(k: string, pl: Obj, gb: Obj, gp: Obj | undefined): void {
    const P = PLACAS[pl.id]!,
      G = GABINETES[gb.id]!,
      o = new Vector3(...G.placa.p),
      y = o.y - 0.005,
      chico = gb.id === "gabinete-mini",
      arriba = EJE.y,
      curva = new Curva(),
      c: Omit<Cable, "haz" | "malla" | "toma"> = {
        curva,
        hilos: 12,
        filas: 2,
        paso: 0.0042,
        alo: EJE.z,
        ancho: EJE.x,
        k: 0,
        meta: 1,
      };
    if (k === "atx") {
      const e = new Vector3(...P.atx24).add(o);
      e.y += 0.013;
      if (chico)
        curva.tender(new Vector3(0.2195, 0.052, 0.072), new Vector3(-1, 0.15, 0).normalize(), e, arriba, 0.105);
      else curva.tender(new Vector3(o.x + 0.2535, y, o.z + 0.131), arriba, e, arriba, 0.115);
    } else if (k === "eps") {
      const e = new Vector3(...P.eps).add(o);
      e.y += 0.013;
      c.hilos = 4;
      c.alo = EJE.x;
      c.ancho = EJE.z;
      curva.tender(new Vector3(e.x, y, Math.max(0.006, e.z - 0.021)), arriba, e, arriba, 0.092);
    } else {
      const L = (producto(gp!.id) as { largo: number }).largo / 1000,
        g = P.gpu[0]!.p,
        H = gp!.cuerpos[0]!.caja.max.y - 0.003,
        x = L * (gp!.id === "gpu-90" ? 0.8 : gp!.id === "gpu-70" ? 0.804 : 0.84),
        e = new Vector3(o.x + g[0] + x, o.y + g[1] + H + 0.008, o.z + g[2] + 0.008);
      c.hilos = gp!.id === "gpu-70" ? 8 : gp!.id === "gpu-90" ? 6 : 4;
      c.alo = EJE.x;
      c.ancho = EJE.z;
      curva.tender(
        new Vector3(Math.max(o.x + 0.2535, o.x + g[0] + L + 0.02), y, o.z + g[2] + 0.012),
        arriba,
        e,
        arriba,
        chico ? 0.22 : 0.3,
      );
    }
    const haz = new Haz(c.hilos * c.filas, 16, 5, 0.00175, "cable", [0.052, 0.054, 0.06], 5),
      malla = new Mesh(haz.geo, this.material),
      toma = new Mesh(this.bloque, this.material);
    malla.receiveShadow = toma.receiveShadow = true;
    malla.frustumCulled = false;
    const w = c.hilos * c.paso + 0.001;
    toma.scale.set(c.alo === EJE.x ? w : 0.0098, 0.015, c.alo === EJE.x ? 0.0098 : w);
    gb.cuerpos[0]!.g.add(malla, toma);
    this.cables.set(k, { ...c, haz, malla, toma });
    if (this.quieto) this.cables.get(k)!.k = 1;
    this.trazar(this.cables.get(k)!);
  }
  private trazar(c: Cable): void {
    const n = c.hilos,
      k = Math.max(0.02, entraSale(c.k));
    c.haz.trazar((i, s, sal) => {
      c.curva.en(s * k, sal);
      const h = (i % n) - (n - 1) / 2,
        f = Math.floor(i / n) - (c.filas - 1) / 2,
        abre = 1 + 0.28 * Math.sin(Math.PI * s);
      return sal
        .addScaledVector(c.alo, h * c.paso * abre)
        .addScaledVector(c.ancho, f * c.paso * (1 + 0.3 * Math.sin(Math.PI * s)));
    }, c.alo);
    c.curva.en(k, c.toma.position);
    c.toma.position.y -= 0.0035;
    c.toma.visible = c.k > 0.05;
  }
  private moverCables(dt: number): boolean {
    let si = false;
    for (const [k, c] of this.cables) {
      if (c.k !== c.meta) {
        c.k = this.quieto ? c.meta : lim(c.k + (c.meta ? dt / 0.6 : -dt / 0.25), 0, 1);
        this.trazar(c);
        si = true;
      }
      if (!c.meta && c.k <= 0) {
        c.malla.removeFromParent();
        c.toma.removeFromParent();
        c.haz.destruir();
        this.cables.delete(k);
        si = true;
      }
    }
    return si;
  }
  private readonly curvas = [new Curva(), new Curva()];
  /** Mangueras de la líquida: siguen al bloque y al radiador donde estén. */
  private moverMangas(o: Obj): void {
    const inv = this.grupo.matrixWorld.clone().invert(),
      [b, r] = o.cuerpos as [Cuerpo, Cuerpo];
    for (const c of [b, r]) c.g.updateWorldMatrix(true, false);
    const s = b.g.scale.x,
      puesta = r.g.parent !== this.grupo;
    /* en el gabinete salen hacia el vidrio y hacia abajo: por arriba está el techo */ [-1, 1].forEach((l, i) => {
      const A = new Vector3(0.045, 0.025, 0.01 * l).applyMatrix4(b.g.matrixWorld).applyMatrix4(inv),
        da = new Vector3(1, 0.75, 0.1 * l).transformDirection(b.g.matrixWorld).transformDirection(inv),
        B = new Vector3(0.13, 0.028 * l, -0.025).applyMatrix4(r.g.matrixWorld).applyMatrix4(inv),
        db = (puesta ? new Vector3(-0.42, 0.5 + 0.12 * l, -1) : new Vector3(0.3, 0, -1))
          .transformDirection(r.g.matrixWorld)
          .transformDirection(inv);
      this.curvas[i]!.tender(A, da, B, db, (0.335 + 0.02 * l) * Math.max(s, 0.05), 0.007);
    });
    o.mangas!.trazar((k, t, sal) => this.curvas[k]!.en(t, sal), EJE.y);
  }

  // ───────── cerrar y encender
  private poseGab(
    o: Obj,
    g: { position: Vector3; quaternion: Quaternion } = o.cuerpos[0]!.g,
    e = this.pie,
    giro = this.giroPie,
  ): void {
    const G = GABINETES[o.id]!,
      casa = o.cuerpos[0]!.casa,
      th = (e * Math.PI) / 2,
      f = giro * e;
    _q.setFromAxisAngle(EJE.y, f);
    g.quaternion.copy(_q).multiply(_q2.setFromAxisAngle(EJE.x, th));
    _v.set(-G.fondo / 2, 0, mezcla(-G.alto / 2, -G.ancho / 2, e)).applyQuaternion(_q);
    g.position
      .set(
        mezcla(casa.p.x + G.fondo / 2, DE_PIE.x, e),
        Math.sin(th) * G.alto + Math.sin(Math.PI * e) * 0.03 + DE_PIE.y * e,
        mezcla(casa.p.z + G.alto / 2, DE_PIE.z, e),
      )
      .add(_v);
  }
  private encender(): void {
    this.porEncender = false;
    if (this.fase !== "armando" || !completo(this.a)) return;
    if (this.anims.some((x) => x.firme)) {
      this.porEncender = true;
      return;
    }
    /* la última pieza sigue en el aire: enciende apenas encaje */ const g = this.de("gabinete");
    if (!g) return;
    this.cerrar(g, GIRO_PIE, () => this.arrancar());
  }
  /** Pone la tapa, para el gabinete y sigue con lo que toque. */
  private cerrar(g: Obj, giro: number, luego: () => void): void {
    this.fase = "cerrando";
    this.sucia = true;
    this.zoom = 1;
    this.pan.set(0, 0, 0);
    this.giroPie = giro;
    this.girando = null;
    const pu = g.puerta!;
    pu.visible = true;
    pu.position.set(0.75, 0.22, 0);
    this.anima({
      dura: 0.95,
      espera: 0.1,
      f: (t) => {
        const e = entraSale(Math.min(1, t / 0.7)),
          h = Math.max(0, (t - 0.7) / 0.3);
        pu.position.set(mezcla(0.75, 0, e), h > 0 ? mezcla(0.05, 0, h * h) : mezcla(0.22, 0.05, e), 0);
      },
      ecos: [
        [
          0.98,
          () => {
            this.sonido.caja(0.7);
            this.sonido.tornillo();
          },
        ],
      ],
      fin: () =>
        this.anima({
          dura: 1.15,
          espera: 0.25,
          f: (t) => {
            this.pie = entraSale(t);
            this.poseGab(g);
          },
          ecos: [[0.97, () => this.sonido.caja(0.9)]],
          fin: luego,
        }),
    });
  }
  private arrancar(): void {
    const L = productos(this.a),
      c = una(L, "cpu"),
      r = L.filter((p) => p.categoria === "ram"),
      g = una(L, "gpu"),
      d = L.filter((p) => p.categoria === "disco"),
      t = (n: number): string => (n >= 1000 ? `${n / 1000} TB` : `${n} GB`);
    this.arranque = {
      t: 0,
      n: 0,
      lineas: [
        ["Procesador", c?.nombre ?? ""],
        [
          "Memoria",
          `${r.reduce((s, p) => s + (p as { gb: number }).gb, 0)} GB ${(r[0] as { ddr?: string } | undefined)?.ddr ?? ""}`,
        ],
        ["Imagen", g?.nombre ?? "Gráficos del procesador"],
        ["Disco", t(d.reduce((s, p) => s + (p as { gb: number }).gb, 0))],
      ],
    };
    this.fase = "encendida";
    this.sonido.enciende(resultado(L).bien);
    this.avisar();
  }
  private abrir(deGolpe = false): void {
    if (this.fase === "armando") return;
    const g = this.de("gabinete");
    this.arranque = null;
    this.sonido.ventiladores(false);
    this.fase = "armando";
    this.sucia = true;
    this.girando = null;
    this.anims = this.anims.filter((x) => x.c);
    if (!g) {
      this.pie = 0;
      return;
    }
    const e0 = this.pie,
      pu = g.puerta!;
    if (deGolpe && !this.activa) {
      this.pie = 0;
      this.poseGab(g);
      pu.visible = false;
      return;
    }
    this.anima({
      c: g.cuerpos[0]!,
      firme: true,
      dura: 0.85,
      espera: 0,
      f: (t) => {
        this.pie = e0 * (1 - entraSale(t));
        this.poseGab(g);
      },
      ecos: [[0.96, () => this.sonido.caja(0.5)]],
    });
    this.anima({
      dura: 0.6,
      espera: 0.7,
      f: (t) => {
        const e = entraSale(t);
        pu.position.set(e * 0.8, 0.02 + e * 0.2, 0);
      },
      ecos: [],
      fin: () => {
        pu.visible = false;
        pu.position.set(0, 0, 0);
        this.atender();
      },
    });
    this.avisar();
  }
  // ───────── la clase
  /** Lo que la clase pide ver sobre la mesa; null al dejarla. Mientras dura, lo que la persona estaba armando espera guardado. */
  ponClase(e: Escena | null): void {
    const antes = this.lec;
    this.lec = e;
    this.firma++;
    if (!e) {
      if (!this.suyo) return;
      const a = this.suyo;
      this.suyo = null;
      this.limpiar();
      this.a = a;
      this.sucia = true;
      void this.montar(0.35);
      return;
    }
    if (!antes) for (const id of PRACTICA) this.cerca(id).catch(() => undefined);
    if (this.suyo) this.atender();
    else if (this.activa) this.empezarClase();
  }
  private empezarClase(): void {
    this.suyo = this.a;
    this.limpiar();
    this.a = segun(this.lec!);
    this.sucia = true;
    void this.montar(this.suyo.piezas.length ? 0.35 : 0);
  }
  /** Se lleva todo lo que hay y deja la mesa como al principio. */
  private limpiar(): void {
    this.arr = null;
    this.sobre = null;
    this.solo = this.porEncender = false;
    this.cola = [];
    this.aviso = null;
    this.arranque = null;
    this.girando = null;
    this.quitarFantasma();
    this.sonido.ventiladores(false);
    this.fase = "armando";
    this.pie = this.vGiro = 0;
    this.giroPie = GIRO_PIE;
    this.untar(0);
    this.desenchufar(true);
    for (const c of this.cables.values()) {
      c.malla.removeFromParent();
      c.toma.removeFromParent();
      c.haz.destruir();
    }
    this.cables.clear();
    const vivos = new Set([...this.objs.values()].flatMap((o) => o.cuerpos));
    this.anims = this.anims.filter((x) => x.c && !vivos.has(x.c));
    /* siguen solo las que ya se iban */ for (const c of vivos) c.anim = null;
    for (const o of [...this.objs.values()]) this.despedir(o);
  }
  /** Saca a la mesa todo lo de `a`: primero las bases, encima lo que ya iba puesto y al final lo suelto. */
  private async montar(espera: number): Promise<void> {
    const n = ++this.turno,
      base = (p: Pieza): number =>
        (({ gabinete: 0, placa: 1 }) as Partial<Record<Categoria, number>>)[producto(p.id).categoria] ?? 2,
      L = [...this.a.piezas].sort((x, y) => base(x) - base(y));
    this.montada = false;
    let D: Map<string, Malla>[];
    try {
      D = await Promise.all(L.map((p) => this.cerca(p.id)));
    } catch {
      if (!this.viva || n !== this.turno) return;
      if (this.suyo) this.av.sinPiezas();
      else {
        this.montada = true;
        this.a = VACIO;
        this.sincronizar(this.activa);
      }
      return;
    }
    if (!this.viva || n !== this.turno) return;
    let k = 0;
    L.forEach((p, i) => {
      const o = this.crear(p, D[i]!),
        q = puestaDe(this.a, p.clave);
      this.objs.set(p.clave, o);
      if (q) this.colocarYa(o, q);
      else this.llegar(o, espera + k++ * 0.09);
    });
    this.montada = true;
    if (!this.activa) this.proyecta(true);
    this.sucia = this.movio = true;
    if (this.suyo) this.atender();
    else this.sincronizar(this.activa);
    this.revisarCables();
    this.avisar();
  }
  /** Lleva la mesa, desde como esté, a como la pide la clase. Se puede llamar en cualquier momento: si algo tiene que terminar antes, al acabar vuelve aquí. */
  private atender(): void {
    const e = this.lec;
    if (!e || !this.suyo || !this.montada) return;
    const g = this.de("gabinete")!,
      falta = (A: Armado, B: Armado): Puesta[] => A.puestas.filter((q) => !puestaDe(B, q.clave));
    this.sucia = true;
    if (!e.cables.includes("monitor")) this.desenchufar();
    if (!e.prendida && (this.fase === "encendida" || this.fase === "apagada")) {
      this.arranque = null;
      this.sonido.ventiladores(false);
      this.fase = "cerrada";
    }
    if (this.fase === "cerrando") return;
    if (!e.cerrada && this.fase === "cerrada") {
      this.abrir();
      return;
    }
    if (this.fase === "armando" && g.puerta!.visible) return;
    const meta = segun(e),
      vuelven = falta(this.a, meta).reverse(),
      entran = falta(meta, this.a),
      mudan = new Set<Obj>();
    this.a = meta;
    for (const o of this.objs.values()) if (this.hogar(o) && !puestaDe(meta, o.clave)) mudan.add(o);
    this.untar(e.pasta);
    vuelven.forEach((q, i) => {
      const o = this.objs.get(q.clave)!;
      mudan.delete(o);
      this.aCasa(o, i * 0.1);
      if (o.cat === "gpu") this.abrirRanuras(o.id, false);
    });
    for (const q of entran) this.colocarYa(this.objs.get(q.clave)!, q);
    for (const o of mudan) this.aCasa(o);
    this.revisarCables();
    if (e.cerrada && this.fase === "armando" && !this.anims.some((x) => x.firme))
      this.cerrar(g, DE_ATRAS, () => {
        this.fase = "cerrada";
        this.avisar();
        this.atender();
      });
    else if (this.fase === "cerrada") {
      if (e.cables.includes("monitor")) this.enchufar();
      this.girarA(ENCUADRES[e.vista].giro ?? DE_FRENTE);
      if (e.prendida) this.arrancar();
    }
    this.guiar();
    this.avisar();
  }
  /** Deja a la vista el lugar de la pieza que toca. */
  private guiar(): void {
    const o = this.suyo && this.lec?.pon ? this.de(this.lec.pon) : undefined;
    if (o && !puestaDe(this.a, o.clave) && !this.arr) this.mostrarFantasma(o);
    else if (!this.arr) this.quitarFantasma();
  }
  /** Ya de pie, da la vuelta hasta mostrar el lado que interesa. */
  private girarA(f: number): void {
    if (this.girando === f || (this.girando === null && Math.abs(this.giroPie - f) < 0.002)) return;
    this.girando = f;
    const de = this.giroPie,
      g = this.de("gabinete")!;
    this.anima({
      dura: 1.15,
      espera: 0.5 + this.porVer,
      f: (t) => {
        this.giroPie = mezcla(de, f, entraSale(t));
        this.poseGab(g);
      },
      ecos: [],
      fin: () => {
        this.girando = null;
      },
    });
  }
  /** La pasta térmica sobre el procesador: nada, un punto o demasiada. */
  private untar(n: 0 | 1 | 2): void {
    if ((this.pasta?.n ?? 0) === n) return;
    this.pasta?.m.removeFromParent();
    this.pasta = null;
    const c = n ? this.de("cpu")?.cuerpos[0] : undefined;
    if (!c) return;
    const m = new Mesh((this.untos[n] ??= unto(n === 2)), this.material);
    m.receiveShadow = true;
    m.position.y = c.caja.max.y - 0.0001;
    c.g.add(m);
    this.pasta = { n, m };
    this.movio = true;
    if (this.quieto) return;
    this.anima({
      dura: 0.4,
      espera: 0.1,
      f: (t) => {
        const k = entraSale(t);
        m.scale.set(0.3 + 0.7 * k, Math.max(0.01, k), 0.3 + 0.7 * k);
      },
      ecos: [],
    });
  }
  /** El cable que va de la tarjeta gráfica al monitor. Sigue al gabinete mientras gira. */
  private enchufar(): void {
    if (this.video) {
      this.video.meta = 1;
      return;
    }
    const haz = new Haz(1, 40, 9, 0.0031, "cable", [0.045, 0.047, 0.052], 14),
      malla = new Mesh(haz.geo, this.material),
      toma = new Mesh(this.bloque, this.material);
    malla.receiveShadow = toma.receiveShadow = true;
    malla.frustumCulled = false;
    malla.name = "video";
    haz.geo.boundingSphere!.radius = 1.4;
    toma.scale.set(0.038, 0.0215, 0.0115);
    this.grupo.add(malla, toma);
    this.video = { haz, malla, toma, curva: new Curva(), k: this.quieto ? 1 : 0, meta: 1 };
    this.porVer = this.quieto ? 0 : 1.15; // tres cuartos de segundo en entrar, y un momento para verlo puesto
    this.movio = true;
  }
  private desenchufar(deGolpe = false): void {
    const v = this.video;
    if (!v) return;
    v.meta = 0;
    if (deGolpe || this.quieto) this.quitarVideo();
  }
  private quitarVideo(): void {
    const v = this.video;
    if (!v) return;
    v.malla.removeFromParent();
    v.toma.removeFromParent();
    v.haz.destruir();
    this.video = null;
    this.porVer = 0;
    this.movio = true;
  }
  private moverVideo(dt: number): void {
    const v = this.video,
      gp = this.de("gpu");
    if (!v) return;
    if (!gp) {
      this.quitarVideo();
      return;
    }
    this.porVer = Math.max(0, this.porVer - dt);
    if (v.k !== v.meta) {
      v.k = this.quieto ? v.meta : lim(v.k + (v.meta ? dt / 0.75 : -dt / 0.3), 0, 1);
      this.movio = true;
      if (v.k >= 1) this.sonido.encaja();
      if (v.k <= 0 && !v.meta) {
        this.quitarVideo();
        return;
      }
    }
    if (!this.movio) return;
    const g = gp.cuerpos[0]!.g;
    g.updateWorldMatrix(true, false);
    const M = this.grupo.matrixWorld.clone().invert().multiply(g.matrixWorld),
      [x, y, z] = PUNTOS.video!.p,
      B = new Vector3(x - 0.04, y, z).applyMatrix4(M),
      sale = new Vector3(-1, 0, 0).transformDirection(M),
      k = Math.max(0.02, entraSale(v.k));
    v.curva.tender(
      TOMA_MONITOR,
      ABAJO,
      B,
      sale
        .clone()
        .add(_v.set(0, -0.8, 0))
        .normalize(),
      1.02,
      0.0045,
    );
    v.haz.trazar((_k, s, sal) => v.curva.en(s * k, sal), EJE.x);
    M.decompose(_v, v.toma.quaternion, _e);
    v.curva.en(k, v.toma.position).addScaledVector(sale, -0.019);
  }
  /** Dónde está un punto de la clase, en la sala. */
  punto(id: string, sal: Vector3): Vector3 | null {
    const q = PUNTOS[id],
      g = q && this.de(q.en)?.cuerpos[0]!.g;
    if (!g) return null;
    g.updateWorldMatrix(true, false);
    return sal.set(...q.p).applyMatrix4(g.matrixWorld);
  }
  /** La cámara llegó y ya no se mueve nada: se puede señalar. */
  get quieta(): boolean {
    return this.montada && this.k === 1 && !this.lejos && !this.anims.length;
  }

  // ───────── puntero
  private enMarco(r: Ray): Ray {
    return _r.copy(r).applyMatrix4(_m.copy(this.grupo.matrixWorld).invert());
  }
  /** Dónde corta el rayo a un plano horizontal de la mesa. */
  private corte(r: Ray, y: number): Vector3 | null {
    const q = this.enMarco(r),
      t = (y - q.origin.y) / q.direction.y;
    return t > 0 && t < 6 ? q.at(t, new Vector3()) : null;
  }
  /** La pieza bajo el rayo: lo pequeño gana a la placa, y la placa al gabinete. */
  private bajo(r: Ray, margen: number): Obj | null {
    let mejor: Obj | null = null,
      nota = Infinity;
    for (const o of this.objs.values()) {
      const peso = o.cat === "gabinete" ? 20 : o.cat === "placa" ? 10 : 0;
      for (const c of o.cuerpos) {
        c.g.updateWorldMatrix(true, false);
        const q = _r.copy(r).applyMatrix4(_m.copy(c.g.matrixWorld).invert()),
          m = o.cat === "gabinete" || o.cat === "placa" ? 0 : margen;
        _b.copy(c.caja).expandByScalar(m);
        if (!q.intersectBox(_b, _e)) continue;
        const d = _e.applyMatrix4(c.g.matrixWorld).distanceTo(r.origin),
          n = d + peso;
        if (n < nota) {
          nota = n;
          mejor = o;
        }
      }
    }
    // en la clase, cuando toca llevar la placa, tomarla por lo que ya tiene montado también vale
    return this.suyo && this.lec?.pon === "placa" && mejor && mejor.cat !== "gabinete" && puestaDe(this.a, mejor.clave)
      ? this.de("placa")!
      : mejor;
  }
  tocar(r: Ray): void {
    if (this.fase !== "armando") return;
    if (this.suyo) {
      const x = this.bajo(r, 0.012);
      if (x && x.cat !== "gabinete" && !puestaDe(this.a, x.clave)) this.alternar(x.clave);
      return;
    }
    const o = this.bajo(r, 0.012);
    if (!o || o.cat === "gabinete") {
      if (this.aviso) {
        this.aviso = null;
        this.avisar();
      }
      return;
    }
    this.aviso = null;
    this.alternar(o.clave);
    this.avisar();
  }
  agarrar(r: Ray, tactil: boolean): boolean {
    this.arr = null;
    if (this.fase !== "armando") return false;
    const o = this.bajo(r, tactil ? 0.012 : 0.002);
    if (
      !o ||
      o.cat === "gabinete" ||
      o.cuerpos.some((c) => c.anim?.firme) ||
      (this.suyo && (o.cat !== this.lec?.pon || !!puestaDe(this.a, o.clave)))
    )
      return false;
    if (o.cat === "placa" && puestaDe(this.a, o.clave) && tactil) return false;
    this.arr = {
      o,
      hit: this.corte(r, 0.1) ?? new Vector3(),
      rayo: this.enMarco(r).clone(),
      activo: false,
      tactil,
      iman: false,
    };
    return true;
  }
  /** Qué tan lejos está un punto de donde apunta la mano: cuenta lo que se ve debajo del puntero y también lo que queda justo bajo la pieza, que va en alto. */
  private aLaMano(p: Vector3): number {
    const x = this.arr!;
    return Math.min(Math.hypot(p.x - x.hit.x, p.z - x.hit.z), x.rayo.distanceToPoint(p));
  }
  arrastrar(r: Ray): void {
    const x = this.arr;
    if (!x) return;
    const h = this.corte(r, 0.1);
    if (!h) return;
    x.hit.copy(h);
    x.rayo.copy(this.enMarco(r));
    if (x.tactil) {
      x.hit.z -= 0.045;
      x.rayo.origin.z -= 0.045;
    }
    x.hit.x = lim(x.hit.x, -1, 1);
    x.hit.z = lim(x.hit.z, -0.45, 0.42);
    if (!x.activo) {
      x.activo = true;
      this.solo = false;
      this.cola = [];
      this.aviso = null;
      if (puestaDe(this.a, x.o.clave)) this.retirar(x.o, true);
      else this.sonido.toma();
      for (const c of x.o.cuerpos) {
        this.cortar(c);
        this.grupo.attach(c.g);
        c.g.scale.setScalar(1);
      }
      if (x.o.cat === "gpu") this.abrirRanuras(x.o.id, false);
      this.mostrarFantasma(x.o);
      this.avisar();
    }
  }
  soltar(): void {
    const x = this.arr;
    this.quitarFantasma();
    if (!x?.activo) {
      this.arr = null;
      return;
    }
    const anf = this.de(x.o.cat === "placa" || x.o.cat === "fuente" ? "gabinete" : "placa");
    const c = anf
        ? this.enMesa(anf.cuerpos[0]!.g, { p: anf.cuerpos[0]!.caja.getCenter(new Vector3()), q: I.clone() }).p
        : null,
      cerca = x.iman || (!!c && !!impide(this.a, x.o.clave) && this.aLaMano(c) < 0.17);
    this.arr = null;
    if (cerca) this.intentar(x.o);
    else {
      this.aCasa(x.o);
      this.guiar();
      this.avisar();
    }
  }
  private soltarArrastre(): void {
    const x = this.arr;
    this.arr = null;
    if (x?.activo) this.aCasa(x.o);
  }
  /** Suelta lo que se llevaba en la mano. true si había algo. */
  cancelar(): boolean {
    const h = !!this.arr?.activo;
    this.soltarArrastre();
    this.quitarFantasma();
    this.guiar();
    return h;
  }
  /** Lo que hay bajo el puntero: su producto y dónde poner la etiqueta. */
  pasar(r: Ray | null, sal?: Vector3): string | null {
    const o = r && this.fase === "armando" ? this.bajo(r, 0.003) : null,
      v = o && o.cat !== "gabinete" ? o : null;
    if (this.arr?.activo) return null;
    this.sobre = this.suyo && v?.cat !== this.lec?.pon ? null : v;
    if (o && sal) {
      let cima = -Infinity;
      sal.set(0, 0, 0);
      for (const c of o.cuerpos) {
        _b.copy(c.caja).applyMatrix4(c.g.matrixWorld);
        cima = Math.max(cima, _b.max.y);
        sal.x += (_b.min.x + _b.max.x) / 2 / o.cuerpos.length;
        sal.z += (_b.min.z + _b.max.z) / 2 / o.cuerpos.length;
      }
      sal.y = cima + 0.02;
    }
    return v?.id ?? null;
  }
  /** ¿Lo que está bajo el puntero se puede tomar? */
  get agarrable(): boolean {
    return !!this.sobre;
  }
  tecla(c: string): boolean {
    if (c !== "Enter" && c !== "NumpadEnter" && c !== "Space") return false;
    if (this.fase !== "armando") return true;
    if (this.suyo) {
      this.ordenar({ t: "ponla" });
      return true;
    }
    if (completo(this.a)) this.encender();
    else {
      const s = siguiente(this.a);
      if (s) {
        this.aviso = null;
        this.alternar(s.clave);
      }
    }
    return true;
  }
  orbitar(dx: number, dy: number): void {
    if (this.suyo && this.fase !== "armando") return;
    if (this.fase === "encendida" || this.fase === "apagada") {
      this.giroPie += dx * 0.0085;
      this.vGiro = dx * 0.0085 * 40;
      this.movio = true;
      const g = this.de("gabinete");
      if (g) this.poseGab(g);
      return;
    }
    const m = 1 / Math.max(this.alto, 1);
    this.pan.x = lim(this.pan.x - dx * m * 1.15 * this.zoom, -0.65, 0.65);
    this.pitch = lim(this.pitch + dy * m * 1.1, -0.34, 0.42);
    this.sucia = true;
  }
  acercar(f: number): void {
    this.zoom = lim(this.zoom * f, 0.42, 1.12);
    this.sucia = true;
  }
  private mostrarFantasma(o: Obj): void {
    this.quitarFantasma();
    const l = lugar(this.a, o.clave),
      m = impide(this.a, o.clave);
    if (!l || m?.tipo === "falta") return;
    const D = this.destinos(o, l),
      g = new Group();
    (this.mFantasma.uniforms.tinte!.value as Color).set(m ? 0xe5483b : 0xffc531);
    D.forEach((d, i) => {
      const s = this.enMesa(d.padre, d.s),
        h = new Group();
      h.position.copy(s.p);
      h.quaternion.copy(s.q);
      for (const x of o.cuerpos[i]!.g.children)
        if (x instanceof Mesh && x.material === this.material)
          for (const [k, mat] of [this.mHueco, this.mFantasma].entries()) {
            const f = new Mesh(x.geometry, mat);
            f.position.copy(x.position);
            f.quaternion.copy(x.quaternion);
            f.renderOrder = 10 + k;
            h.add(f);
          }
      g.add(h);
    });
    this.extra.add(g);
    this.fantasma = { clave: o.clave, g };
  }
  private quitarFantasma(): void {
    this.fantasma?.g.removeFromParent();
    this.fantasma = null;
  }
  private llevar(dt: number): void {
    const x = this.arr!;
    const l = lugar(this.a, x.o.clave),
      m = impide(this.a, x.o.clave),
      D = l && m?.tipo !== "falta" ? this.destinos(x.o, l) : [],
      n = x.o.cuerpos.length;
    let iman = false;
    if (D.length) {
      const c = new Vector3();
      D.forEach((d, i) => {
        const s = this.enMesa(d.padre, d.s);
        c.add(x.o.cuerpos[i]!.caja.getCenter(_w).applyQuaternion(s.q).add(s.p));
      });
      c.divideScalar(D.length);
      iman = this.aLaMano(c) < (x.tactil ? 0.1 : 0.075) + (x.iman ? 0.03 : 0);
    }
    if (iman && !x.iman) this.sonido.clic();
    x.iman = iman;
    x.o.cuerpos.forEach((c, i) => {
      const d = D[i];
      let q = c.casa.q;
      if (d) {
        const s = this.enMesa(d.padre, d.s);
        q = s.q;
        if (iman) _v.copy(s.p).add(_w.set(0, 0.03, 0));
      }
      if (!d || !iman) {
        c.caja.getCenter(_w).applyQuaternion(q);
        const alto = Math.max(0, c.caja.getSize(_u).y * 0.5);
        _v.set(x.hit.x - _w.x + (i - (n - 1) / 2) * 0.016, 0.145 - Math.min(0.02, alto * 0.2), x.hit.z - _w.z);
      }
      const k = this.quieto ? 1 : hacia(iman ? 0.05 : 0.045, dt);
      c.g.position.lerp(_v, k);
      c.g.quaternion.slerp(q, k);
    });
    this.movio = true;
  }

  // ───────── cámara
  ajustar(h: Hueco, ancho: number, alto: number): void {
    this.hueco = h;
    this.ancho = ancho;
    this.alto = alto;
    this.sucia = true;
  }
  /** En pantallas anchas se ve toda la mesa; en las altas, solo donde toca trabajar. */
  private vistaActual(): string {
    const ancha = this.ancho / this.alto > 1.05;
    if (this.suyo && this.lec && this.fase !== "cerrando" && !(this.fase === "armando" && this.pie > 0.3))
      return `clase:${this.porVer > 0 ? "atras" : this.lec.vista}`;
    if (this.fase !== "armando" || this.pie > 0.3) return ancha ? "lista" : "torre";
    const entra = this.anims.some((x) => x.firme && x.c && x.c.g.parent === this.de("gabinete")?.cuerpos[0]!.g);
    if (ancha) return entra || dentro(this.a) ? "alto" : "todo";
    const s = this.cola[0] ?? siguiente(this.a)?.clave,
      c = s && producto(this.a.piezas.find((p) => p.clave === s)?.id ?? "ryzen-5");
    if (entra) return "gabinete";
    if (
      !dentro(this.a) &&
      c &&
      ["cpu", "ram", "frio", "disco"].includes(c.categoria) &&
      !(c.categoria === "disco" && c.tipo === "SATA")
    )
      return "placa";
    if (!this.de("gabinete") || (!dentro(this.a) && !siguiente(this.a))) return "placa";
    return "gabinete";
  }
  /** Lo que hay que ver entero, en el sistema de la mesa, y desde qué ángulo. */
  private mirar(): { ver: Vector3[]; baja: number; gira: number; clase: boolean } {
    const v = this.vistaDe,
      k = v.startsWith("clase:") ? (v.slice(6) as Escena["vista"]) : null,
      siempre = (n: string): { ver: Vector3[]; baja: number; gira: number; clase: boolean } => ({
        ver: VISTAS[n]!.map((p) => new Vector3(...p)),
        baja: INCLINA[n]!,
        gira: 0,
        clase: false,
      });
    if (!k) return siempre(v);
    const E: Encuadre = (this.ancho / this.alto <= 1.05 ? ANGOSTOS[k] : undefined) ?? ENCUADRES[k],
      M = this.marco(E.en, E.giro),
      toca = this.lec!.puntos.flatMap((id) => {
        const q = PUNTOS[id]!,
          N = this.marco(q.en, E.giro);
        return N ? [new Vector3(...q.p).applyMatrix4(N)] : [];
      });
    return M
      ? {
          ver: [...E.ver.map((p) => new Vector3(...p).applyMatrix4(M)), ...toca],
          baja: E.baja,
          gira: E.gira ?? 0,
          clase: true,
        }
      : siempre(this.ancho / this.alto > 1.05 ? "todo" : "gabinete");
  }
  /** Dónde queda cada cosa cuando termina de moverse, vista desde la mesa. null si todavía no está. */
  private marco(en: Marco, giro?: number): Matrix4 | null {
    if (en === "mesa") return new Matrix4();
    const gb = this.de("gabinete"),
      pl = this.de("placa"),
      H = (h: { p: readonly number[]; q: readonly number[] }): Matrix4 =>
        new Matrix4().compose(
          new Vector3(...(h.p as [number, number, number])),
          new Quaternion(...(h.q as [number, number, number, number])),
          UNO,
        ),
      S = (s: Sitio): Matrix4 => new Matrix4().compose(s.p, s.q, UNO);
    if (!gb || !pl) return null;
    const s = { position: new Vector3(), quaternion: new Quaternion() };
    this.poseGab(gb, s, giro === undefined ? 0 : 1, giro ?? 0);
    const G = new Matrix4().compose(s.position, s.quaternion, UNO);
    if (en === "gabinete") return G;
    const P = puestaDe(this.a, pl.clave) ? G.multiply(H(GABINETES[gb.id]!.placa)) : S(pl.cuerpos[0]!.casa);
    return en === "placa" ? P : P.multiply(H(PLACAS[pl.id]!.gpu[0]!));
  }
  private encuadrar(): void {
    const W = this.ancho,
      H = this.alto,
      h = this.hueco,
      foco = H / 2 / Math.tan((this.base * LENTE * Math.PI) / 360),
      ver = this.mirar(),
      pit = lim(ver.baja + this.pitch, ver.clase ? -1.5 : -1.35, -0.08),
      q = this.meta.q
        .setFromAxisAngle(EJE.y, -Math.PI / 2 + this.yaw + ver.gira)
        .multiply(_q.setFromAxisAngle(EJE.x, pit)),
      inv = q.clone().invert(),
      P = ver.ver.map((p) => p.applyMatrix4(this.grupo.matrixWorld)),
      centro = P.reduce((s, p) => s.add(p), new Vector3()).divideScalar(P.length),
      cx = h.x + h.ancho / 2 - W / 2,
      cy = H / 2 - h.y - h.alto / 2,
      /* que ningún botón quede cortado */ aire = ver.clase ? 30 : 0,
      mx = Math.max(h.ancho * 0.03, aire),
      my = Math.max(h.alto * 0.03, aire);
    encajar(
      P.map((p) => p.sub(centro).applyQuaternion(inv)),
      {
        x0: (cx - h.ancho / 2 + mx) / foco,
        x1: (cx + h.ancho / 2 - mx) / foco,
        y0: (cy - h.alto / 2 + my) / foco,
        y1: (cy + h.alto / 2 - my) / foco,
      },
      ver.clase ? 0.19 : 0.3,
      4,
      _v,
    );
    const d = _v.z,
      C = _v.clone().applyQuaternion(q).add(centro);
    if (this.zoom !== 1) C.addScaledVector(_v.set(cx / foco, cy / foco, -1).applyQuaternion(q), d * (1 - this.zoom));
    C.z += this.pan.x;
    this.meta.p.copy(C);
    this.meta.p.y = Math.max(this.meta.p.y, TY + (ver.clase ? 0.07 : 0.16));
    this.meta.p.x = Math.max(this.meta.p.x, -6);
  }
  /** Lleva la cámara de los ojos de la persona a la mesa y de vuelta. */
  vista(c: PerspectiveCamera, dt: number): void {
    this.k = this.quieto ? (this.activa ? 1 : 0) : lim(this.k + (this.activa ? dt / 0.95 : -dt / 0.7), 0, 1);
    const e = entraSale(this.k),
      fov = this.base * mezcla(1, LENTE, e);
    if (Math.abs(c.fov - fov) > 1e-4) {
      c.fov = fov;
      c.updateProjectionMatrix();
    }
    if (!this.k) {
      this.cam.listo = false;
      return;
    }
    const v = this.vistaActual();
    if (v !== this.vistaDe) {
      this.vistaDe = v;
      this.pan.set(0, 0, 0);
      this.zoom = 1;
      this.pitch = 0;
      this.sucia = true;
    }
    if (this.base !== this.fov) {
      this.fov = this.base;
      this.sucia = true;
    }
    if (this.sucia) {
      this.sucia = false;
      this.encuadrar();
    }
    const m = this.cam;
    if (!m.listo || this.quieto) {
      m.p.copy(this.meta.p);
      m.q.copy(this.meta.q);
      m.listo = true;
    } else {
      const k = hacia(this.suyo ? 0.25 : 0.2, dt);
      m.p.lerp(this.meta.p, k);
      m.q.slerp(this.meta.q, k);
    }
    this.lejos = m.p.distanceTo(this.meta.p) > 0.02 || m.q.angleTo(this.meta.q) > 0.03;
    c.position.lerp(m.p, e);
    c.quaternion.slerp(m.q, e);
  }

  // ───────── cada fotograma
  /** Devuelve si algo cambió de sitio. */
  paso(dt: number, cam: PerspectiveCamera): boolean {
    if (!this.objs.size && !this.activa && !this.anims.length) return this.huboCambio();
    for (const x of [...this.anims]) {
      if ((x.espera -= dt) > 0) continue;
      const t0 = x.t;
      x.t = Math.min(1, x.t + dt / x.dura);
      x.f(x.t);
      this.movio = true;
      for (const [t, f] of x.ecos) if (t0 < t && x.t >= t) f();
      if (x.t >= 1) {
        this.anims = this.anims.filter((y) => y !== x);
        if (x.c?.anim === x) x.c.anim = null;
        x.fin?.();
      }
    }
    this.avanzar(dt);
    if (this.arr?.activo) this.llevar(dt);
    if (this.activa)
      for (const o of this.objs.values())
        for (const c of o.cuerpos) {
          const m = o === this.sobre && !this.arr && !c.anim && c.g.parent === this.grupo ? 1 : 0;
          if (c.anim || (!m && c.alza < 0.002)) {
            if (c.alza && !c.anim) {
              c.g.position.y = c.casa.p.y;
              c.alza = 0;
              this.movio = true;
            }
            continue;
          }
          if (c.g.parent !== this.grupo || this.arr?.o === o) continue;
          c.alza = mezcla(c.alza, m, this.quieto ? 1 : hacia(0.06, dt));
          c.g.position.y = c.casa.p.y + c.alza * 0.012;
          if (Math.abs(c.alza - m) > 0.01) this.movio = true;
        }
    if (this.moverCables(dt)) this.movio = true;
    this.motores(dt);
    this.moverVideo(dt);
    for (const o of this.objs.values()) {
      if (o.mangas && this.movio) this.moverMangas(o);
      if (this.movio) for (const c of o.cuerpos) this.manchar(c);
    }
    if (this.fantasma)
      this.mFantasma.uniforms.fuerza!.value =
        0.42 + (this.quieto ? 0 : 0.12 * Math.sin(performance.now() * 0.0045)) + (this.arr?.iman ? 0.2 : 0);
    if (this.movio) this.firma++;
    void cam;
    return this.huboCambio();
  }
  /** Lo que cambió desde el último fotograma, también lo que se movió de golpe entre uno y otro. */
  private huboCambio(): boolean {
    const m = this.movio;
    this.movio = false;
    return m;
  }
  /** Ventiladores, luces y lo que sale en el monitor. */
  private motores(dt: number): void {
    const a = this.arranque,
      enc = this.fase === "encendida";
    if (a) {
      a.t += this.quieto ? 9 : dt;
      const L = productos(this.a),
        r = resultado(L),
        n = Math.min(a.lineas.length, Math.floor(a.t / 0.32));
      if (r.choque?.regla === "potencia" && a.t > 0.75) {
        this.arranque = null;
        this.fase = "apagada";
        this.sonido.ventiladores(false);
        this.pantalla.mostrar({
          que: "falla",
          titulo: "Se apagó sola",
          texto: `${r.choque.texto} ${r.choque.arreglo}`,
        });
        this.avisar();
      } else if (a.t > a.lineas.length * 0.32 + 0.7) {
        this.arranque = null;
        this.pantalla.mostrar(
          r.choque
            ? { que: "falla", titulo: "Algo no coincide", texto: `${r.choque.texto} ${r.choque.arreglo}` }
            : this.suyo
              ? { que: "bios", lineas: a.lineas }
              : { que: "listo", r },
        );
        this.avisar();
      } else this.pantalla.mostrar({ que: "arranque", lineas: a.lineas, n });
    }
    const meta = enc ? 1 : 0;
    if (Math.abs(this.luces.value - meta) > 0.002)
      this.luces.value = mezcla(this.luces.value, meta * 1.0, this.quieto ? 1 : hacia(enc ? 0.28 : 0.12, dt));
    else this.luces.value = meta;
    this.alumbrar();
    this.gira = mezcla(this.gira, enc && !this.quieto ? 13 : 0, hacia(enc ? 0.9 : 0.6, dt));
    if (this.gira > 0.05) {
      this.vueltas += this.gira * dt;
      for (const o of this.objs.values())
        if (puestaDe(this.a, o.clave) || o.cat === "gabinete")
          for (const g of o.giran) g.m.quaternion.setFromAxisAngle(g.eje, this.vueltas);
    }
    if (this.pie > 0.99 && Math.abs(this.vGiro) > 0.01 && !this.quieto) {
      this.vGiro *= Math.exp(-dt / 0.35);
      this.giroPie += this.vGiro * dt;
      const g = this.de("gabinete");
      if (g) this.poseGab(g);
      this.movio = true;
    }
  }
  /** La luz de dentro: ilumina las piezas y sale por el vidrio hacia el tapete. */
  private alumbrar(): void {
    const k = this.luces.value,
      g = this.de("gabinete"),
      c = this.charco;
    c.visible = k > 0.01 && !!g;
    if (!c.visible || !g) {
      this.foco.c.setScalar(0);
      return;
    }
    const G = GABINETES[g.id]!,
      h = g.cuerpos[0]!.g;
    this.foco.c.copy(AMBAR).multiplyScalar(0.17 * k);
    h.updateWorldMatrix(true, false);
    this.foco.p.set(G.fondo * 0.56, G.ancho * 0.9, G.alto * 0.4).applyMatrix4(h.matrixWorld);
    const f = this.giroPie;
    c.rotation.y = f;
    c.position.set(
      DE_PIE.x + Math.sin(f) * (G.ancho / 2 + 0.23),
      0.0009,
      DE_PIE.z + Math.cos(f) * (G.ancho / 2 + 0.23),
    );
    c.material.uniforms.k!.value = 1.5 * k * this.pie;
  }
  /** Sombra de contacto: nítida y oscura al apoyar, ancha y tenue al levantar. */
  private manchar(c: Cuerpo): void {
    const m = c.mancha;
    if (!m) return;
    if (c.g.parent !== this.grupo) {
      m.visible = false;
      return;
    }
    _m.compose(c.g.position, c.g.quaternion, c.g.scale);
    _b.copy(c.caja).applyMatrix4(_m);
    const h = Math.max(0, _b.min.y + 0.003),
      u = m.material.uniforms,
      giro =
        Math.abs(c.casa.q.y) > 0.02 && Math.abs(c.casa.q.x) < 0.02 && h < 0.02
          ? 2 * Math.atan2(c.g.quaternion.y, c.g.quaternion.w)
          : 0;
    const s = c.caja;
    m.visible = c.g.scale.x > 0.3;
    m.position.set(
      (_b.min.x + _b.max.x) / 2,
      Math.abs(c.g.position.x) > 0.72 ? -0.003 : 0.0003,
      (_b.min.z + _b.max.z) / 2,
    );
    m.rotation.y = giro;
    const mx = giro ? (s.max.x - s.min.x) / 2 : (_b.max.x - _b.min.x) / 2,
      mz = giro ? (s.max.z - s.min.z) / 2 : (_b.max.z - _b.min.z) / 2;
    (u.m!.value as number[])[0] = mx;
    (u.m!.value as number[])[1] = mz;
    u.s!.value = 0.009 + Math.min(0.03, (_b.max.y - _b.min.y) * 0.16) + h * 0.55;
    u.f!.value = 0.72 / (1 + h * 16);
  }
  private avisar(): void {
    const e: EstadoMesa = {
        fase: this.fase,
        solo: this.solo,
        piezas: this.a.piezas.map((p) => ({ clave: p.clave, id: p.id, puesta: !!puestaDe(this.a, p.clave) })),
        lista: completo(this.a),
        consejo: consejo(this.a),
        aviso: this.aviso,
      },
      k = JSON.stringify(e);
    if (k === this.antes) return;
    this.antes = k;
    this.sucia = true;
    if (this.suyo && this.lec && !this.arranque && !this.lec.prendida)
      this.pantalla.mostrar({ que: "clase", paso: this.lec.paso + 1, de: PASOS.length, titulo: this.lec.titulo });
    else if (this.fase === "armando" && !this.arranque) {
      const n = this.a.piezas.filter((p) => producto(p.id).categoria !== "gabinete").length;
      this.pantalla.mostrar(
        n
          ? { que: "armando", puestas: this.a.puestas.length, total: n, suma: resultado(productos(this.a)).total }
          : { que: "espera" },
      );
    }
    if (this.activa) this.av.cambio(e);
  }
  destruir(): void {
    this.viva = false;
    for (const c of this.cables.values()) c.haz.destruir();
    this.quitarVideo();
    for (const g of this.untos) g?.dispose();
    for (const o of this.objs.values()) {
      o.mangas?.destruir();
      o.cuerpos.forEach((c) => this.quitarMancha(c));
    }
    this.pantalla.destruir();
    this.material.dispose();
    this.mFantasma.dispose();
    this.mHueco.dispose();
    this.mMancha.dispose();
    this.plano.dispose();
    this.bloque.dispose();
    this.charco.geometry.dispose();
    this.charco.material.dispose();
  }
}
/** Cubo de un metro con el plástico negro del atlas: el cuerpo de los conectores. */
function bloquePlastico(): BufferGeometry {
  const g = new BoxGeometry(1, 1, 1),
    u = g.attributes.uv!,
    n = g.attributes.position!.count,
    c = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    u.setXY(i, mezcla(0.505, 0.52, u.getX(i)), mezcla(0.684, 0.714, u.getY(i)));
    c.set([0.055, 0.056, 0.06, 1], i * 4);
  }
  g.setAttribute("color", new BufferAttribute(c, 4));
  return g;
}
/** Silueta de luz de la pieza en su lugar: más llena en los bordes, para que se lea su forma. */
function silueta(color = true): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: !color,
    colorWrite: color,
    toneMapped: false,
    uniforms: { tinte: { value: new Color(0xffc531) }, fuerza: { value: 0.4 } },
    vertexShader: /* glsl */ `varying vec3 vN, vV; void main() { vec4 p = modelViewMatrix * vec4( position, 1. ); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }`,
    fragmentShader: /* glsl */ `uniform vec3 tinte; uniform float fuerza; varying vec3 vN, vV; void main() { vec3 n = normalize( vN ); float b = 1. - abs( dot( n, normalize( vV ) ) ); gl_FragColor = vec4( tinte * ( .74 + .22 * n.y + .30 * b ), min( .94, fuerza * ( .72 + 1.5 * b * b ) ) );\n#include <colorspace_fragment>\n }`,
  });
}
/** Pasta térmica: un punto como un grano de arroz, o una capa que se desborda por los lados. */
function unto(mucha: boolean): BufferGeometry {
  const A = 40,
    R = mucha ? 14 : 9,
    n = (A + 1) * (R + 1),
    pos = new Float32Array(n * 3),
    uv = new Float32Array(n * 2),
    col = new Float32Array(n * 4),
    idx: number[] = [];
  for (let j = 0, i = 0; j <= R; j++)
    for (let a = 0; a <= A; a++, i++) {
      const t = j / R,
        g = (a / A) * Math.PI * 2,
        c = Math.cos(g),
        s = Math.sin(g);
      let x: number, y: number, z: number;
      if (mucha) {
        /* cuadrada como la tapa, con goterones que cuelgan */ const cua = Math.min(
            1 / Math.max(Math.abs(c), Math.abs(s), 1e-6),
            1.22,
          ),
          gota = Math.max(0, Math.sin(g * 3 + 0.7)) * 0.0022 + Math.max(0, Math.sin(g * 7 + 2)) * 0.001,
          r = t * (0.0172 * cua + gota);
        x = r * c;
        z = r * s;
        const borde = suave(0.8, 1, t);
        y = 0.0021 * (1 - borde) + 0.00035 * Math.sin(x * 900 + z * 340) * (1 - borde) - 0.0022 * suave(0.93, 1, t);
      } else {
        x = t * 0.0031 * c;
        z = t * 0.0021 * s;
        y = 0.0016 * Math.sqrt(Math.max(0, 1 - t * t)) + 0.0004 * (1 - suave(0, 0.45, t));
      }
      pos.set([x, y, z], i * 3);
      uv.set([mezcla(0.506, 0.519, c * t * 0.5 + 0.5), mezcla(0.686, 0.712, s * t * 0.5 + 0.5)], i * 2);
      col.set([0.46, 0.47, 0.48, 1], i * 4);
      if (j < R && a < A) {
        const p = i,
          q = i + A + 1;
        idx.push(p, p + 1, q, p + 1, q + 1, q);
      }
    }
  const h = new BufferGeometry();
  h.setAttribute("position", new BufferAttribute(pos, 3));
  h.setAttribute("uv", new BufferAttribute(uv, 2));
  h.setAttribute("color", new BufferAttribute(col, 4));
  h.setIndex(idx);
  h.computeVertexNormals();
  return h;
}
