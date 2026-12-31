import {
  Bone,
  type BufferAttribute,
  DetachedBindMode,
  Group,
  Matrix4,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  type PerspectiveCamera,
  Quaternion,
  Skeleton,
  SkinnedMesh,
  type Texture,
  Vector3,
  type Vector4,
} from "three";
import CICLOS from "./andar.json";
import { Contorno } from "./contorno";
import { Manos } from "./manos";
import { materialGente, materialPlanta } from "./materiales";
import type { Malla } from "./paquete";
import { giro, hacia, lim, mezcla, muelle, suave } from "./suave";

/** Donde se agarra una mano, en el mundo: centro del puño y hacia dónde apunta la barra (hacia delante). */
export interface Manija {
  p: Vector3;
  d: Vector3;
}
/** A dónde va una mano, en el mundo: la muñeca, hacia dónde apuntan los dedos y hacia dónde queda el pulgar. k: cuánto se acerca (0 cuelga, 1 está ahí). */
export interface Mano {
  p: Vector3;
  d: Vector3;
  u: Vector3;
  k: number;
  /** cuánto se cierran los nudillos, las puntas y el pulgar desde la mano suelta (radianes; negativo, abre) */ c?: Cierre;
}
export type Cierre = readonly [number, number, number];
/** Cuánto levanta los talones quien está en cuclillas (radianes). */
const TALON = 0.24;
/** Dónde están los puños en la textura del visitante (la carta «mano» de arte/comun/persona_armar.py): esquinas de u y v. */
const PUNO = [0.5732, 0.7832, 0.7207, 0.9453] as const;
/** Alrededor de una barra. */
const AGARRE: Cierre = [0.75, 0.95, 0.5],
  /** colgando, los dedos se recogen solos */ SUELTA: Cierre = [0.2, 0.34, -0.12];
export interface Postura {
  x: number;
  z: number;
  /** rumbo del cuerpo */ giro: number;
  /** hacia dónde mira y cuánto levanta la vista */ mira: number;
  cabeceo: number;
  /** derecha e izquierda */ manijas?: readonly [Manija, Manija];
  /** true mientras empuja el carro */ empuja?: boolean;
  /** lo que hace con las manos quien no empuja nada */ manos?: readonly [Mano, Mano];
  /** lo que mira, en el mundo: lo sigue con el pecho, la cabeza y los ojos */ foco?: Vector3 | null;
  /** si habla y cuánto sonríe, de 0 a 1 */ habla?: number;
  sonrie?: number;
  /** la cámara, si se mira con sus propios ojos: sin cabeza que tape; de frente solo asoma, al andar, la mano que va hacia delante; al bajar la vista, el cuerpo */ ojos?:
    PerspectiveCamera | undefined;
  /** cuánto se agacha hacia el suelo, de 0 a 1 */ agacha?: number;
  /** cuánto está en cuclillas, de 0 a 1: así también camina */ cuclillas?: number;
}
interface Esqueleto {
  huesos: [string, number, [number, number, number]][];
  gestos?: string[];
}
/** Medidas de la persona: altura de la cadera, del tobillo y del talón a la punta; dónde pone los pies parada y andando. */
interface Talla {
  cadera: number;
  tobillo: number;
  punta: number;
  largo: number;
  talon: number;
  parada: number;
  andando: number;
  atras: number;
  k: number;
}
interface Pie {
  /** apoyo en el mundo */ x: number;
  z: number;
  g: number;
  /** recorrido por el aire; 1 = pisa */ t: number;
  dx: number;
  dz: number;
  dg: number;
  /** inclinación de la planta: + punta arriba, - talón arriba */ a: number;
  a0: number;
  /** cuánto va levantado */ alto: number;
}

const V = (x = 0, y = 0, z = 0): Vector3 => new Vector3(x, y, z),
  EY = V(0, 1, 0),
  EX = V(1, 0, 0),
  EZ = V(0, 0, 1);
/** Un ciclo animado en Blender (arte/comun/andar.py). La fase 0 es cuando el talón toca el suelo. */
type Ciclo = (typeof CICLOS)["paseo"];
type Curva = Exclude<keyof Ciclo, "apoyo" | "zancada">;
const { paseo: PASEO, trote: TROTE } = CICLOS as { paseo: Ciclo; trote: Ciclo };
/** Valor de una curva en f. Las del cuerpo dan la vuelta; las del pie van de 0 a 1. */
function lee(L: readonly number[], f: number, vuelta: boolean): number {
  const n = vuelta ? L.length : L.length - 1,
    x = (vuelta ? f - Math.floor(f) : lim(f, 0, 1)) * n,
    i = Math.min(Math.floor(x), n - 1);
  return mezcla(L[i]!, L[(i + 1) % L.length]!, x - i);
}
/** Entre el paseo (k = 0) y el trote (k = 1). */
const curva = (c: Curva, f: number, k: number, vuelta = true): number =>
  k <= 0
    ? lee(PASEO[c], f, vuelta)
    : k >= 1
      ? lee(TROTE[c], f, vuelta)
      : mezcla(lee(PASEO[c], f, vuelta), lee(TROTE[c], f, vuelta), k);
/** Largo de cada paso según la rapidez (m/s, m), como al caminar o trotar de verdad. */
const PASO: readonly (readonly [number, number])[] = [
  [0, 0.3],
  [0.5, 0.42],
  [0.95, 0.57],
  [1.3, 0.66],
  [2.25, 0.84],
  [3.7, 1.16],
  [4.6, 1.36],
];
export function largoPaso(v: number): number {
  for (let i = 1; i < PASO.length; i++) {
    const [b, y] = PASO[i]!,
      [a, x] = PASO[i - 1]!;
    if (v <= b) return mezcla(x, y, (v - a) / (b - a));
  }
  return PASO.at(-1)![1];
}
/** Cuánto tiene la marcha de trote. */
const trote = (v: number): number => suave(2.2, 4.2, v);
/** Se acerca a cero en curva, no de golpe: la cadera nunca choca con el largo de la pierna. */
const blando = (d: number): number => (d > 0.024 ? d : d < -0.024 ? 0 : (d + 0.024) ** 2 / 0.096);
/** La diferencia más corta entre dos puntos del ciclo. */
const vuelta = (d: number): number => d - Math.round(d);
/** Lo que un pie recorre bajo el cuerpo mientras pisa. */
const apoyo = (v: number): number => Math.min(0.8, largoPaso(v) * 2 * mezcla(PASEO.apoyo, TROTE.apoyo, trote(v)));

const _d = V(),
  _e = V(),
  _n = V(),
  _m = new Matrix4(),
  _q = new Quaternion(),
  _a = V(),
  _b = V(),
  _c = V(),
  _z = V();
/** Articulación de en medio de dos huesos que van de a hasta b. `polo` es hacia donde dobla. Si no llega, se estira lo justo. */
export function doblar(a: Vector3, b: Vector3, l1: number, l2: number, polo: Vector3, sal: Vector3): number {
  _d.subVectors(b, a);
  const d = Math.max(_d.length(), 1e-5),
    m = l1 + l2;
  _d.divideScalar(d);
  if (d >= m) {
    sal.copy(a).addScaledVector(_d, (d * l1) / m);
    return d - m;
  }
  const x = (d * d + l1 * l1 - l2 * l2) / (2 * d),
    h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  _e.copy(polo).addScaledVector(_d, -polo.dot(_d)).normalize();
  sal.copy(a).addScaledVector(_d, x).addScaledVector(_e, h);
  return 0;
}
/** Orientación de un hueso a partir de su eje y del plano en que dobla. */
function marco(eje: Vector3, plano: Vector3, sal: Quaternion): Quaternion {
  _a.copy(eje).normalize();
  _b.copy(plano).addScaledVector(_a, -plano.dot(_a)).normalize();
  _c.crossVectors(_a, _b);
  return sal.setFromRotationMatrix(_m.makeBasis(_a, _b, _c));
}
interface Miembro {
  a: number;
  b: number;
  c: number;
  l1: number;
  l2: number;
  /** orientación en reposo, invertida */ q1: Quaternion;
  q2: Quaternion;
  lado: number;
}

/**
 * Una persona entera. Camina con el ciclo animado en Blender, pero cada pie se planta en el suelo del mundo y ahí se queda hasta que le toca dar
 * el paso: por eso nunca resbala, aunque frene, gire o vaya de lado. Las piernas y los brazos se doblan para llegar a su sitio.
 */
export class Persona {
  readonly grupo = new Group();
  readonly malla: SkinnedMesh;
  /** 0 invisible, 1 entera */ opacidad = 1;
  /** se movió algo que cambia su sombra */ sucia = true;
  alPisar: ((fuerza: number, x: number, z: number, giro: number) => void) | null = null;
  /** altura del suelo donde no es plano */ piso: ((x: number, z: number) => number) | null = null;
  /** la del que pisa ahora */ private h = 0;
  private readonly R: Vector3[];
  private readonly P: Vector3[];
  private readonly Q: Quaternion[];
  private readonly n: Record<string, number> = {};
  private readonly esqueleto: Skeleton;
  private readonly piernas: Miembro[];
  private readonly brazos: Miembro[];
  private readonly manoRep: Quaternion[] = [];
  /** eje de los nudillos, dirección de los dedos y eje que acerca el pulgar a ellos, en reposo */ private readonly filo: [
    Vector3,
    Vector3,
    Vector3,
  ][] = [];
  private readonly cierre = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  private readonly normal: MeshStandardMaterial;
  private readonly velo: MeshStandardMaterial;
  private readonly negro: MeshBasicMaterial;
  private readonly uVelo = { value: 1 };
  /** Cuánta luz de frente recibe: sube al conversar con ella. */ readonly foco = { value: 0 };
  private readonly pies: [Pie, Pie];
  private x = 0;
  private z = 0;
  private g = 0;
  private vx = 0;
  private vz = 0;
  private w = 0;
  private reloj = 0;
  private anda = false;
  private ax = 0;
  private yCadera = { p: 0.93, v: 0 };
  private doblez = 0;
  private agarra = 0;
  private quieta = 9;
  private t = 0;
  private cuello = { p: 0, v: 0 };
  private mirada = { p: 0, v: 0 };
  private primera = true;
  private manos: Manos | null = null;
  private readonly tramos: [number, number, number] | null;
  /** la cabeza no se dibuja: la cámara está dentro */ private sinCabeza = false;

  readonly talla: Talla;
  private readonly cara: boolean;
  private readonly niveles: Malla["niveles"];
  private readonly peso = { p: 0, v: 0, a: 0, t: 3 };
  private readonly pecho_ = { p: 0, v: 0 };
  private readonly ojos = { g: 0, a: 0, sg: 0, sa: 0, t: 1 };
  private parpadeo = 2;
  private boca = 0;
  private risa = 0;
  /** el bulto del cuerpo, para no meter los brazos en él */ readonly contorno: Contorno | null;
  /** cuánto mueve la cadera al andar: más quien la tiene ancha para sus hombros */ private readonly contoneo: number;
  /** en qué punto del ciclo va el cuerpo y cuánto se nota la marcha: 0 parada, 1 a paso normal */ private fase = 0;
  private marcha = 0;
  /** hasta qué punto del reloj dura el primer paso */ private sale = 0;
  /** 1 de frente, 0 de lado, -1 hacia atrás */ private rumbo = 1;
  private readonly cola = { x: 0, vx: 0, z: 0, vz: 0 };

  constructor(m: Malla, map: Texture, nra: Texture) {
    const H = (m.extras as Esqueleto).huesos;
    this.R = H.map(([, , p]) => V(...p));
    this.P = this.R.map((r) => r.clone());
    this.Q = H.map(() => new Quaternion());
    H.forEach(([n], i) => (this.n[n] = i));
    this.cara = Boolean((m.extras as Esqueleto).gestos?.length);
    this.niveles = m.niveles;
    this.tramos = this.cara ? null : this.separar(m);
    const C = this.de("cadera"),
      T = this.de("pieD"),
      U = this.de("puntaD");
    this.talla = {
      cadera: C.y,
      tobillo: T.y,
      punta: U.y,
      largo: T.z - U.z,
      talon: this.cara ? 0.055 : 0.045,
      parada: T.x * 0.98,
      andando: T.x * 0.78,
      atras: T.z - 0.008,
      k: C.y / 0.93,
    };
    this.yCadera.p = C.y;
    const tronco = new Set(["cadera", "columna", "pecho", "musloD", "musloI"].map((n) => this.n[n]!));
    this.contorno = this.cara ? new Contorno(m.geo, tronco, C.y - 0.14, this.de("brazoD").y - 0.05) : null;
    this.contoneo = this.cara ? suave(0.44, 0.6, this.de("musloD").x / this.de("brazoD").x) : 0;
    this.normal = this.cara
      ? materialGente({ map, nra, velo: this.uVelo, foco: this.foco })
      : materialPlanta({ map, nra, opaco: true });
    this.velo = this.cara ? this.normal : materialPlanta({ map, nra, opaco: true, velo: this.uVelo });
    this.negro = new MeshBasicMaterial({ colorWrite: false });
    this.negro.allowOverride = false;
    const huesos = H.map(() => new Bone());
    this.esqueleto = new Skeleton(
      huesos,
      this.R.map((r) => new Matrix4().makeTranslation(-r.x, -r.y, -r.z)),
    );
    this.malla = new SkinnedMesh(m.geo, this.normal);
    this.malla.bindMode = DetachedBindMode;
    this.malla.bind(this.esqueleto, new Matrix4());
    this.malla.frustumCulled = false;
    this.malla.receiveShadow = true;
    this.malla.name = "persona";
    this.grupo.add(this.malla);
    const miembro = (a: string, b: string, c: string, lado: number): Miembro => {
      const A = this.R[this.n[a]!]!,
        B = this.R[this.n[b]!]!,
        C = this.R[this.n[c]!]!,
        eje = C.clone().sub(A).normalize(),
        dobla = B.clone().sub(A),
        n = V().crossVectors(eje, dobla.addScaledVector(eje, -dobla.dot(eje)).normalize());
      return {
        a: this.n[a]!,
        b: this.n[b]!,
        c: this.n[c]!,
        l1: A.distanceTo(B),
        l2: B.distanceTo(C),
        q1: marco(B.clone().sub(A), n, new Quaternion()).invert(),
        q2: marco(C.clone().sub(B), n, new Quaternion()).invert(),
        lado,
      };
    };
    this.piernas = [miembro("musloD", "piernaD", "pieD", 1), miembro("musloI", "piernaI", "pieI", -1)];
    this.brazos = [miembro("brazoD", "anteD", "manoD", 1), miembro("brazoI", "anteI", "manoI", -1)];
    for (const b of this.brazos) {
      const x = this.R[b.c]!.clone().sub(this.R[b.b]!).normalize(),
        z = V(this.cara ? -b.lado * 0.35 : 0, 0, -1).normalize();
      z.addScaledVector(x, -x.dot(z)).normalize();
      this.manoRep.push(marco(x, z, new Quaternion()).invert());
      this.filo.push([
        z.clone().multiplyScalar(b.lado),
        x.clone().multiplyScalar(-b.lado),
        V(-b.lado, 0.1, -0.1).cross(x).normalize(),
      ]);
    }
    const pie = (): Pie => ({ x: 0, z: 0, g: 0, t: 1, dx: 0, dz: 0, dg: 0, a: 0, a0: 0, alto: 0 });
    this.pies = [pie(), pie()];
  }
  private de(n: string): Vector3 {
    return this.R[this.n[n]!]!;
  }
  private lugar(i: number, ancho: number): [number, number] {
    const l = i ? -1 : 1;
    return [l * ancho, this.talla.atras];
  }
  /** Aparece de pie en un sitio, sin haber caminado hasta él. */
  colocar(x: number, z: number, g: number): void {
    this.x = x;
    this.z = z;
    this.g = g;
    this.vx = this.vz = this.w = this.ax = 0;
    this.anda = false;
    const s = Math.sin(g),
      c = Math.cos(g);
    this.pies.forEach((p, i) => {
      const [a, b] = this.lugar(i, this.talla.parada);
      p.x = x + a * c + b * s;
      p.z = z - a * s + b * c;
      p.g = g;
      p.t = 1;
      p.a = p.alto = 0;
    });
    this.primera = false;
    this.sucia = true;
  }
  private despegar(p: Pie): void {
    if (p.t < 1) return;
    p.t = 0;
    p.dx = p.x;
    p.dz = p.z;
    p.dg = p.g;
    p.a0 = p.a;
  }

  /** Decide cuándo y dónde pisa cada pie. */
  private caminar(dt: number, rap: number): void {
    const v = rap,
      s = Math.sin(this.g),
      c = Math.cos(this.g),
      anda = v > (this.anda ? 0.12 : 0.2),
      ux = v > 0.01 ? this.vx / v : 0,
      uz = v > 0.01 ? this.vz / v : 0,
      cruza = Math.abs(ux * c - uz * s),
      corto = 1 - 0.42 * cruza, // de lado, pasos más cortos
      ciclo = largoPaso(v) * corto * 2,
      ap = apoyo(v) * corto,
      aire = 1 - ap / ciclo,
      // el primer paso sale antes: el otro pie está debajo del cuerpo, no delante
      f = (v / ciclo) * (this.reloj < this.sale ? 1.35 : 1),
      k = trote(v),
      [A, B] = this.pies;
    if (anda) this.rumbo = mezcla(this.rumbo, -ux * s - uz * c, this.anda ? hacia(0.12, dt) : 1);
    const frente = Math.max(0, this.rumbo),
      amplio = lim(ciclo / PASEO.zancada, 0, 1.2);
    if (anda) {
      if (!this.anda) {
        const atras = (p: Pie): number => (p.x - this.x) * ux + (p.z - this.z) * uz;
        this.reloj = atras(A) <= atras(B) ? -1e-6 : 0.5 - 1e-6;
        this.sale = this.reloj + 0.5;
      } // sale primero el pie que quedó atrás
      const r = this.reloj;
      this.reloj += Math.max(f * dt, 1e-5);
      if (Math.floor(this.reloj) !== Math.floor(r)) this.despegar(A);
      if (Math.floor(this.reloj + 0.5) !== Math.floor(r + 0.5)) this.despegar(B);
    }
    this.anda = anda;
    // el cuerpo sigue el compás de los pies; si el reloj se corrige, lo alcanza sin saltar
    this.marcha = mezcla(this.marcha, anda ? suave(0.1, 0.7, v) * Math.min(1.12, amplio) : 0, hacia(0.16, dt));
    if (this.marcha < 0.03) this.fase = this.reloj - aire;
    else this.fase += f * dt + vuelta(this.reloj - aire - this.fase - f * dt) * hacia(0.12, dt);
    const delante = anda ? ap * 0.37 : 0,
      ritmo = Math.max(anda ? f / aire : 0, 1 / 0.46);
    const lejos: number[] = [];
    this.pies.forEach((p, i) => {
      const [a, b] = this.lugar(i, anda ? this.talla.andando : this.talla.parada);
      if (p.t < 1) p.t = Math.min(1, p.t + dt * ritmo);
      const falta = p.t < 1 ? (1 - p.t) / ritmo : 0,
        g = this.g + lim(this.w * falta, -0.6, 0.6),
        S = Math.sin(g),
        C = Math.cos(g),
        mx = this.x + this.vx * falta + a * C + b * S + ux * delante,
        mz = this.z + this.vz * falta - a * S + b * C + uz * delante,
        mg = g + (i ? 0.07 : -0.07);
      if (p.t < 1) {
        const e = curva("avance", p.t, k, false),
          // un paso corto levanta menos el pie que una zancada
          m = lim(Math.hypot(mx - p.dx, mz - p.dz) / PASEO.zancada, 0, 1.15) * frente,
          suelta = 1 - suave(0, 0.45, p.t);
        p.x = mezcla(p.dx, mx, e);
        p.z = mezcla(p.dz, mz, e);
        p.g = p.dg + giro(p.dg, mg) * suave(0.1, 0.9, p.t);
        p.alto = Math.max(curva("alza", p.t, k, false) * m, 0.034 * (1 - frente * 0.5) * Math.sin(Math.PI * p.t));
        p.a = curva("aire", p.t, k, false) * m + (p.a0 - curva("aire", 0, k, false) * m) * suelta;
        lejos[i] = 0;
        return;
      }
      if (p.alto > 0) {
        p.x = mx;
        p.z = mz;
        p.g = mg;
        p.alto = 0;
        this.alPisar?.(lim(0.3 + v / 5, 0.3, 1), p.x, p.z, p.g);
      }
      const dx = p.x - this.x - (a * c + b * s),
        dz = p.z - this.z - (-a * s + b * c);
      lejos[i] = Math.hypot(dx, dz) + Math.abs(giro(p.g, this.g)) * 0.12;
      // llega de talón, asienta la planta y despega de la bola del pie
      const va = -dx * Math.sin(p.g) - dz * Math.cos(p.g),
        r = this.reloj - aire + (i ? 0.5 : 0),
        // quien pisa un instante antes de tiempo está al principio del apoyo, no al final
        ph = r - Math.floor(r),
        q = anda ? curva("pisa", ph > 1 - aire / 2 ? 0 : (ph * ciclo) / ap, k, false) * amplio * frente : 0,
        // si el cuerpo ya se fue muy adelante, el talón se levanta aunque no le tocara
        lejano = anda ? -0.6 * suave(0.26, 0.52, -va) * frente : 0;
      p.a = mezcla(
        p.a,
        q > 0 ? q * suave(0.02, 0.12, va) : Math.min(q * suave(0, 0.14, -va), lejano),
        hacia(0.022, dt),
      );
    });
    // al arrancar o cambiar de ritmo, el pie que se quedó atrás sale ya, y el reloj se pone en hora con él
    if (anda)
      this.pies.forEach((p, i) => {
        if (p.t < 1 || (p.x - this.x) * ux + (p.z - this.z) * uz > 0 || lejos[i]! < ap * 0.56 + 0.05) return;
        this.despegar(p);
        this.reloj = i ? Math.round(this.reloj - 0.5) + 0.5 : Math.round(this.reloj);
      });
    // al detenerse, cada pie vuelve a su sitio de uno en uno; y si uno quedó demasiado lejos, da el paso ya
    const i = lejos[0]! >= lejos[1]! ? 0 : 1,
      p = this.pies[i]!,
      otro = this.pies[1 - i]!;
    if (p.t >= 1 && ((!anda && lejos[i]! > 0.045 && otro.t >= 1) || lejos[i]! > 0.66)) this.despegar(p);
  }

  paso(dt: number, q: Postura): void {
    const { talla } = this,
      propia = q.ojos ? 1 : 0,
      empuja = q.empuja ?? false;
    if (this.primera || Math.hypot(q.x - this.x, q.z - this.z) > 0.7) this.colocar(q.x, q.z, q.giro);
    if (dt <= 0) dt = 1e-4;
    this.t += dt;
    const k = hacia(0.045, dt),
      v0 = this.vx * -Math.sin(this.g) + this.vz * -Math.cos(this.g);
    this.vx += ((q.x - this.x) / dt - this.vx) * k;
    this.vz += ((q.z - this.z) / dt - this.vz) * k;
    this.w += (giro(this.g, q.giro) / dt - this.w) * k;
    this.x = q.x;
    this.z = q.z;
    this.g = q.giro;
    const rap = Math.hypot(this.vx, this.vz),
      s = Math.sin(this.g),
      c = Math.cos(this.g);
    this.ax = mezcla(this.ax, (this.vx * -s + this.vz * -c - v0) / dt, hacia(0.12, dt));
    this.caminar(dt, rap);
    this.quieta = rap > 0.12 || empuja ? 0 : this.quieta + dt;
    const antes = this.agarra;
    this.agarra = mezcla(
      this.agarra,
      q.manijas && (empuja || propia || this.quieta < 0.12) ? 1 : 0,
      hacia(empuja ? 0.06 : 0.16, dt),
    );
    if (this.agarra < 0.002) this.agarra = 0;
    const { R, P, Q, n, pies } = this,
      cu = q.cuclillas ?? 0,
      /** en cuclillas los talones se despegan un poco */ planta = (p: Pie): number => p.a - TALON * cu,
      [D, I] = pies,
      k_ = trote(rap);
    // ── pies en el sistema del cuerpo: el tobillo gira sobre el talón o sobre la punta, según cómo pise
    const tob: Vector3[] = [_t0, _t1],
      gp = [0, 0],
      loc = (x: number, z: number, y: number, sal: Vector3): Vector3 => {
        const dx = x - this.x,
          dz = z - this.z;
        return sal.set(dx * c - dz * s, y - this.h, dx * s + dz * c);
      };
    if (this.piso) {
      const h = (this.piso(D.x, D.z) + this.piso(I.x, I.z)) / 2;
      this.h = Math.abs(h - this.h) > 0.3 ? h : mezcla(this.h, h, hacia(0.1, dt));
    } else this.h = 0;
    pies.forEach((p, i) => {
      loc(p.x, p.z, 0, tob[i]!);
      const g = (gp[i] = giro(this.g, p.g)),
        a = planta(p),
        S = Math.sin(a),
        C = Math.cos(a),
        { tobillo: H, punta: U, largo: l, talon: e } = talla,
        y = a < 0 ? U + (H - U) * C - l * S : H * C + e * S,
        z = a < 0 ? -l + (H - U) * S + l * C : e + H * S - e * C;
      tob[i]!.x += z * Math.sin(g);
      tob[i]!.z += z * Math.cos(g);
      tob[i]!.y = y + p.alto + (this.piso ? this.piso(p.x, p.z) - this.h : 0);
    });
    // ── tronco: se inclina con la marcha, al acelerar y lo que haga falta para alcanzar las manijas
    // quien espera de pie descansa en una pierna y al rato en la otra
    const des = this.peso;
    if (this.cara) {
      des.t -= dt;
      if (rap > 0.1) {
        des.a = 0;
        des.t = 1.2;
      } else if (des.t <= 0) {
        des.a = (des.a > 0 ? -1 : 1) * (0.55 + Math.random() * 0.45);
        des.t = 5 + Math.random() * 6;
      }
      muelle(des, des.a, 2.6, dt);
    }
    const { fase, marcha: m_ } = this,
      ru = this.rumbo,
      cad_ = this.cara ? 1 + 0.7 * this.contoneo : 1,
      inclina =
        curva("inclina", fase, k_) * m_ * Math.max(0, ru) +
        0.055 * this.agarra +
        lim(this.ax * 0.012, -0.05, 0.07) +
        Math.sin(this.t * 1.55) * 0.004,
      abajo = q.agacha ?? 0,
      do_ = this.doblez + abajo * 0.62 + cu * 0.36,
      vaiven = curva("gira", fase, k_) * m_ * ru,
      hombros = curva("pecho", fase, k_) * m_ * ru * mezcla(1, 0.3, this.agarra),
      ladeo = curva("ladea", fase, k_) * m_ * cad_ * 0.85 + des.p * (this.cara ? 0.052 : 0.038);
    const cad = n.cadera!,
      col = n.columna!,
      pec = n.pecho!;
    Q[cad]!.setFromAxisAngle(EY, vaiven)
      .multiply(_q.setFromAxisAngle(EZ, ladeo))
      .multiply(_q.setFromAxisAngle(EX, -inclina * 0.35 - do_ * 0.86));
    P[cad]!.set(
      curva("lado", fase, k_) * m_ * cad_ + des.p * 0.032 * talla.k,
      0,
      R[cad]!.z + do_ * 0.05 + abajo * 0.13 + cu * 0.1,
    );
    // sube y baja dos veces por ciclo: más cuanto más larga es la zancada
    const y = talla.cadera + curva("sube", fase, k_) * m_ * Math.max(1, m_) * talla.k - (abajo * 0.3 + cu * 0.42) * talla.k;
    let techo = 9;
    this.piernas.forEach((m, i) => {
      _a.copy(R[m.a]!).sub(R[cad]!).applyQuaternion(Q[cad]!).add(P[cad]!);
      const p = tob[i]!,
        h2 = (_a.x - p.x) ** 2 + (_a.z - p.z) ** 2,
        L = (m.l1 + m.l2) * 0.996;
      // la pierna que está por pisar también cuenta, cada vez más: así la cadera ya llega a su altura
      techo = Math.min(techo, p.y + Math.sqrt(Math.max(0.05, L * L - h2)) - _a.y + (1 - pies[i]!.t) * 0.3);
    });
    muelle(this.yCadera, techo - blando(techo - y), 55, dt);
    P[cad]!.y = Math.min(this.yCadera.p, techo + 0.002);
    const hijo = (i: number, p: number): void => {
      P[i]!.copy(R[i]!).sub(R[p]!).applyQuaternion(Q[p]!).add(P[p]!);
    };
    hijo(col, cad);
    Q[col]!.setFromAxisAngle(EY, mezcla(vaiven, hombros, 0.5))
      .multiply(_q.setFromAxisAngle(EZ, -ladeo * 0.4))
      .multiply(_q.setFromAxisAngle(EX, -inclina * 0.68 - do_ * 0.95));
    hijo(pec, col);
    // los hombros giran al revés que la cadera, y se quedan casi a nivel
    Q[pec]!.setFromAxisAngle(EY, hombros + this.pecho_.p)
      .multiply(_q.setFromAxisAngle(EZ, -ladeo * mezcla(0.75, 0.5, this.agarra)))
      .multiply(_q.setFromAxisAngle(EX, -inclina - do_ + Math.sin(this.t * 1.55) * 0.006));
    // ── cabeza: sigue la mirada mientras no quede demasiado de lado
    const cue = n.cuello!,
      cab = n.cabeza!;
    hijo(cue, pec);
    if (this.cara) this.mirar(dt, q, inclina + do_);
    else {
      const dif = giro(this.g, q.mira),
        sigue = lim(dif, -1, 1) * (1 - suave(1.5, 2.3, Math.abs(dif)));
      muelle(this.cuello, sigue, 7, dt);
      muelle(this.mirada, lim(q.cabeceo * 0.55 + 0.02, -0.4, 0.3), 7, dt);
      Q[cab]!.setFromAxisAngle(EY, this.cuello.p).multiply(
        _q.setFromAxisAngle(EX, this.mirada.p - (inclina + do_) * 0.15),
      );
    }
    Q[cue]!.copy(Q[pec]!).slerp(Q[cab]!, 0.45);
    hijo(cab, cue);
    if (this.cara) this.rostro(dt, q, rap, hijo);
    // ── piernas
    this.piernas.forEach((m, i) => {
      hijo(m.a, cad);
      const g = gp[i]! * 0.55,
        A = P[m.a]!,
        F = P[m.c]!.copy(tob[i]!);
      _z.set(-Math.sin(g) + m.lado * (0.07 + 0.3 * cu), 0, -Math.cos(g));
      this.extender(m, A, F, _z, true);
      const p = pies[i]!,
        dedo = m.c + 1;
      Q[m.c]!.setFromAxisAngle(EY, gp[i]!).multiply(_q.setFromAxisAngle(EX, planta(p)));
      hijo(dedo, m.c);
      Q[dedo]!.setFromAxisAngle(EY, gp[i]!).multiply(
        _q.setFromAxisAngle(EX, p.a < 0 ? p.a * (p.t < 1 ? 0.75 * suave(0, 0.35, p.t) : 0) : p.a),
      );
    });
    // ── brazos: entre colgar a los lados y sujetar el carro
    let falta = -1;
    const e = this.agarra * this.agarra * (3 - 2 * this.agarra),
      asoma = q.ojos ? (1 - suave(0.5, 0.95, -q.ojos.rotation.x)) * Math.min(1, m_) * Math.max(0, ru) : 0;
    // al mirarse, los antebrazos se adelantan un poco: si no, la camisa taparía las manos
    const baja = q.ojos ? suave(0.6, 1.15, -q.ojos.rotation.x) : 0;
    let cerca = 0;
    this.brazos.forEach((m, i) => {
      hijo(m.a, pec);
      const A = P[m.a]!,
        L = m.lado;
      // va en contra de su pierna; el codo se recoge delante y casi se estira detrás, un instante más tarde
      const fb = fase + (i ? 0.5 : 0),
        f_ = curva("brazo", fb, k_) * m_ * ru,
        yo = propia * Math.min(1, m_),
        vaiv = 0.05 * (1 - m_) - f_ * (1 - 0.5 * cu) - yo * 0.08 - cu * 0.62 + Math.sin(this.t * 1.55 + i) * 0.006,
        dobla =
          mezcla(0.2, curva("codo", fb, k_), Math.min(1, m_)) + yo * 0.2 + cu * 0.75 + baja * mezcla(0.62, 0.25, Math.min(1, m_)),
        ante = vaiv - dobla,
        abre = this.cara ? 0 : 0.03;
      _u.set(L * (0.13 + abre), -Math.cos(vaiv), Math.sin(vaiv));
      _w.set(L * (0.02 + abre - Math.max(0, f_) * 0.25), -Math.cos(ante), Math.sin(ante));
      _u.applyQuaternion(Q[pec]!).normalize();
      _w.applyQuaternion(Q[pec]!).normalize();
      const M = _g.copy(A).addScaledVector(_u, m.l1).addScaledVector(_w, m.l2);
      // vista desde arriba, la mano se endereza hacia delante
      if (baja)
        _w.add(
          _v
            .set(L * 0.2, 0.28, -0.42)
            .multiplyScalar(baja)
            .applyQuaternion(Q[pec]!),
        ).normalize();
      // la palma mira al muslo y el pulgar, adelante
      _z.set(L * (this.cara ? 0.22 : -0.1 - 1.5 * baja), -0.3, -1);
      _z.addScaledVector(_w, -_w.dot(_z)).normalize();
      marco(_w, _z, _qr);
      _qr.multiply(this.manoRep[i]!);
      // al ir hacia delante la mano entra un momento por abajo de la vista, y sale con el brazo
      const frente =
        asoma * suave(0.25, 1, (f_ / Math.max(m_ * ru, 0.01) + mezcla(0.35, 0.62, k_)) / mezcla(0.49, 1.04, k_));
      cerca = Math.max(cerca, frente);
      // en cuclillas y sin andar, las manos descansan en las rodillas
      const posa = cu * (1 - Math.min(1, m_ * 1.6)) * (1 - e);
      if (posa > 0) {
        _u.copy(P[this.piernas[i]!.b]!).add(_v.set(L * 0.015, 0.085, 0.1));
        M.lerp(_u, posa);
        _w.set(-L * 0.22, -0.3, -1).normalize();
        _z.set(-L, 0.1, -0.15);
        marco(_w, _z, _qs);
        _qs.multiply(this.manoRep[i]!);
        _qr.slerp(_qs, posa);
      }
      if (frente > 0) {
        this.alFrente(q.ojos!, L, s, c);
        M.lerp(_u, frente);
        _u.subVectors(M, A);
        // si no llega se estira el hombro, que no se ve
        const d = _u.length() - (m.l1 + m.l2) * 0.985;
        if (d > 0) A.addScaledVector(_u.normalize(), d);
        marco(_w, _z, _qs);
        _qs.multiply(this.manoRep[i]!);
        _qr.slerp(_qs, frente);
      }
      if (e > 0 && q.manijas) {
        // la muñeca queda a un puño de la barra
        const h = q.manijas[i]!;
        loc(h.p.x, h.p.z, h.p.y, _u);
        _z.set(h.d.x * c - h.d.z * s, h.d.y, h.d.x * s + h.d.z * c).normalize();
        _w.subVectors(_u, A).normalize();
        _w.addScaledVector(_z, -_w.dot(_z) * 0.55).normalize();
        /* la muñeca cede algo: el antebrazo no va a escuadra con la barra */ _u.addScaledVector(_w, -0.083);
        const largo = (m.l1 + m.l2) * 0.992,
          d = _u.distanceTo(A),
          // con los propios ojos el hombro no se ve: que llegue la mano importa más
          cede = lim(d - largo, 0, propia ? 0.4 : 0.038) * e;
        if (cede) A.addScaledVector(_v.subVectors(_u, A), cede / d);
        /* el hombro también se estira hacia la barra */ falta = Math.max(falta, d - cede - largo);
        marco(_w, _z, _qs);
        _qs.multiply(this.manoRep[i]!);
        M.lerp(_u, e);
        _qr.slerp(_qs, e);
      }
      const o = q.manos?.[i];
      if (o && o.k > 0) {
        // va a su destino en arco, por delante del cuerpo, hasta donde alcanza el brazo
        const k = o.k * o.k * (3 - 2 * o.k),
          L_ = (m.l1 + m.l2) * 0.985;
        loc(o.p.x, o.p.z, o.p.y, _u);
        _w.subVectors(_u, A);
        const d = _w.length();
        if (d > L_) _u.copy(A).addScaledVector(_w, L_ / d);
        const arco = Math.sin(Math.PI * k);
        M.lerp(_u, k);
        M.x += L * 0.05 * arco;
        M.z -= 0.07 * arco;
        _w.set(o.d.x * c - o.d.z * s, o.d.y, o.d.x * s + o.d.z * c).normalize();
        _z.set(o.u.x * c - o.u.z * s, o.u.y, o.u.x * s + o.u.z * c);
        marco(_w, _z, _qs);
        _qs.multiply(this.manoRep[i]!);
        _qr.slerp(_qs, k);
      }
      const f = P[m.c]!.copy(M),
        sube = this.cara ? suave(-0.3, 0.02, f.y - A.y) : 0;
      _z.set(L * mezcla(0.42, 0.75, sube), mezcla(-0.18, -0.95, sube), mezcla(1, 0.15, sube)).applyQuaternion(Q[pec]!);
      if (frente > 0) _z.lerp(_v.set(L * 0.5, -1, 0.2), frente * (1 - e));
      if (this.contorno && e === 0) this.librar(m, A, f, _z);
      this.extender(m, A, f, _z, false);
      Q[m.c]!.copy(_qr); // media vuelta de la mano la da el antebrazo
      _qs.copy(Q[m.b]!).invert().multiply(_qr);
      _u.copy(R[m.c]!).sub(R[m.b]!).normalize();
      const tw = 2 * Math.atan2(_qs.x * _u.x + _qs.y * _u.y + _qs.z * _u.z, _qs.w);
      Q[m.b]!.multiply(_q.setFromAxisAngle(_u, lim(giro(0, tw), -1.4, 1.4) * 0.5));
      if (this.n.dedosD) this.dedos(i, dt, e, o, hijo);
      this.manos?.poner(i, P[m.b]!, Q[m.b]!, f, Q[m.c]!, e, frente, dt);
      const codo = this.n[i ? "codoI" : "codoD"];
      if (codo) {
        P[codo]!.copy(P[m.b]!);
        Q[codo]!.copy(Q[m.a]!).slerp(Q[m.b]!, 0.5);
      }
    });
    this.doblez = lim(this.doblez + lim((falta * 2.4 + (falta < 0 ? -0.02 : 0)) * e, -1.6 * dt, 3.2 * dt), 0, 0.42);
    // inclinado, el tronco se metería delante de sus propios ojos
    if (e < 1 || propia) this.doblez *= Math.exp((-dt * (propia ? 3 : 1 - e)) / 0.1);
    this.P.forEach((p, i) => {
      this.esqueleto.bones[i]!.matrixWorld.compose(p, Q[i]!, UNO);
    });
    this.sinCabeza = propia > 0;
    if (this.manos) {
      this.manos.asentar();
      this.manos.cerca.value = cerca * (1 - e);
      this.manos.malla.visible = this.opacidad > 0.02;
    }
    this.partes();
    this.grupo.position.set(this.x, this.h, this.z);
    this.grupo.rotation.y = this.g;
    this.sucia =
      rap > 0.01 ||
      Math.abs(this.w) > 0.01 ||
      D.t < 1 ||
      I.t < 1 ||
      Math.abs(antes - this.agarra) > 1e-3 ||
      this.quieta < 0.6;
    this.malla.visible = this.opacidad > 0.02;
    this.uVelo.value = this.opacidad;
    const mat = this.opacidad > 0.995 ? this.normal : this.velo;
    if (this.malla.material !== mat) this.malla.material = mat;
  }
  /** Reparte la mirada: un poco el pecho, sobre todo la cabeza, y lo que falta los ojos, que además saltan de un punto a otro. */
  private mirar(dt: number, q: Postura, inclina: number): void {
    const { P, Q, n, ojos, t } = this,
      cab = n.cabeza!;
    let g = giro(this.g, q.mira),
      a = q.cabeceo;
    if (q.foco) {
      const s = Math.sin(this.g),
        c = Math.cos(this.g),
        h = P[cab]!,
        dx = q.foco.x - this.x,
        dz = q.foco.z - this.z,
        x = dx * c - dz * s - h.x,
        z = dx * s + dz * c - h.z;
      g = Math.atan2(-x, -z);
      a = Math.atan2(q.foco.y - this.h - h.y - (this.de("ojoD").y - this.de("cabeza").y), Math.hypot(x, z));
    }
    g *= 1 - suave(1.9, 2.6, Math.abs(g));
    muelle(this.pecho_, lim(g * 0.28, -0.34, 0.34), 3.2, dt);
    muelle(this.cuello, lim(g * 0.8, -1.22, 1.22), 6.5, dt);
    muelle(this.mirada, lim(a * 0.72, -0.62, 0.42), 6.5, dt);
    Q[cab]!.setFromAxisAngle(EY, this.cuello.p)
      .multiply(_q.setFromAxisAngle(EX, this.mirada.p - inclina * 0.15 + Math.sin(t * 3.4) * 0.035 * this.boca))
      .multiply(_q.setFromAxisAngle(EZ, Math.sin(t * 0.37) * 0.03 + Math.sin(t * 2.3 + 1) * 0.02 * this.boca));
    if ((ojos.t -= dt) <= 0) {
      ojos.sg = (Math.random() - 0.5) * 0.1;
      ojos.sa = (Math.random() - 0.5) * 0.06;
      ojos.t = 0.4 + Math.random() * 1.9;
    }
    const k = hacia(0.022, dt),
      antes = ojos.g;
    ojos.g = mezcla(ojos.g, lim(g - this.cuello.p + ojos.sg, -0.52, 0.52), k);
    ojos.a = mezcla(ojos.a, lim(a - this.mirada.p + ojos.sa, -0.36, 0.3), k);
    if (Math.abs(ojos.g - antes) > 0.09 && this.parpadeo > 0.5) this.parpadeo = 0; // un cambio grande de mirada suele venir con un parpadeo
  }
  /** Ojos, párpados, boca y el pelo recogido, que se queda atrás y vuelve. */
  private rostro(dt: number, q: Postura, rap: number, hijo: (i: number, p: number) => void): void {
    const { Q, n, ojos, cola, t, fase } = this,
      cab = n.cabeza!,
      I = this.malla.morphTargetInfluences!;
    for (const k of [n.ojoD!, n.ojoI!]) {
      hijo(k, cab);
      Q[k]!.copy(Q[cab]!).multiply(_q.setFromAxisAngle(EY, ojos.g)).multiply(_q.setFromAxisAngle(EX, ojos.a));
    }
    if ((this.parpadeo -= dt) < -0.17) this.parpadeo = Math.random() < 0.12 ? 0.1 : 1.8 + Math.random() * 4.2;
    this.boca = mezcla(this.boca, q.habla ?? 0, hacia(0.07, dt));
    this.risa = mezcla(this.risa, q.sonrie ?? 0, hacia(0.22, dt));
    I[0] = Math.max(
      this.parpadeo < 0 ? Math.sin((Math.PI * -this.parpadeo) / 0.17) ** 0.6 : 0,
      lim(-ojos.a - this.mirada.p * 0.25 - 0.06, 0, 0.34),
    );
    const voz = this.boca < 0.01 ? 0 : this.boca * suave(-1.05, -0.65, Math.sin(t * 1.7) + 0.6 * Math.sin(t * 3.3 + 1));
    /* sílabas, con pausas entre frases */ I[1] =
      voz * lim(0.2 + 0.2 * Math.sin(t * 11.3) + 0.16 * Math.sin(t * 7.1 + 1.3) + 0.1 * Math.sin(t * 17.9), 0, 0.6);
    I[2] = this.risa < 0.01 && voz < 0.01 ? 0 : lim(this.risa + voz * 0.16 * Math.sin(t * 5.3), 0, 1);
    const h = Math.min(dt, 0.033),
      mx = -this.mirada.p * 0.75 + lim(this.ax * 0.03, -0.2, 0.2),
      mz =
        lim(-this.cuello.v * 0.1 - this.w * 0.12, -0.5, 0.5) +
        Math.sin(fase * 2 * Math.PI) * 0.07 * suave(0.3, 1.2, rap);
    cola.vx += ((mx - cola.x) * 70 - cola.vx * 6) * h;
    cola.x += cola.vx * h;
    cola.vz += ((mz - cola.z) * 70 - cola.vz * 6) * h;
    cola.z += cola.vz * h;
    const k = n.cola!;
    hijo(k, cab);
    Q[k]!.copy(Q[cab]!)
      .multiply(_q.setFromAxisAngle(EX, lim(cola.x, -0.35, 0.5)))
      .multiply(_q.setFromAxisAngle(EZ, lim(cola.z, -0.6, 0.6)));
  }
  /** Cuánto detalle hace falta: 0 de cerca, 2 de lejos. */
  nivel(k: number): void {
    const [a, c] = this.niveles[Math.min(k, this.niveles.length - 1)]!;
    this.malla.geometry.setDrawRange(a, c);
  }
  private readonly dibujada = [V(9), V(9), V(9), V(9), V(9), V(9)];
  /** Si algo se movió lo bastante desde la última vez que se dibujó su sombra. */
  cambio(margen = 0.008): boolean {
    const L = ["cabeza", "manoD", "manoI", "cadera", "pieD", "pieI"];
    let si = false;
    L.forEach((n, i) => {
      if (!si && this.articulacion(n, _v).distanceTo(this.dibujada[i]!) > margen) si = true;
    });
    if (si) L.forEach((n, i) => this.articulacion(n, this.dibujada[i]!));
    return si;
  }
  /** Los dedos: sueltos con un movimiento mínimo, cerrados en la barra o como pida el gesto. Llegan un poco después que la mano. */
  private dedos(i: number, dt: number, e: number, o: Mano | undefined, hijo: (i: number, p: number) => void): void {
    const l = i ? "I" : "D",
      mano = this.n[`mano${l}`]!,
      A = this.n[`dedos${l}`]!,
      B = this.n[`puntas${l}`]!,
      C = this.n[`pulgar${l}`]!,
      [filo, largo, junta] = this.filo[i]!,
      c = this.cierre[i]!,
      pide = o && o.k > 0.3 ? (o.c ?? SUELTA) : SUELTA,
      vivo = Math.sin(this.t * 0.9 + i * 2.3) * 0.035;
    for (let k = 0; k < 3; k++)
      c[k] = mezcla(c[k]!, mezcla(pide[k]! + (k < 2 ? vivo : 0), AGARRE[k]!, e), hacia(k === 1 ? 0.13 : 0.09, dt));
    c[3] = mezcla(c[3]!, pide === SUELTA ? 0.62 * (1 - e) : 0, hacia(0.12, dt));
    const { Q } = this;
    Q[A]!.copy(Q[mano]!).multiply(_q.setFromAxisAngle(filo, c[0]!));
    hijo(A, mano);
    Q[B]!.copy(Q[A]!).multiply(_q.setFromAxisAngle(filo, c[1]!));
    hijo(B, A);
    Q[C]!.copy(Q[mano]!).multiply(_q.setFromAxisAngle(junta, c[3]!)).multiply(_q.setFromAxisAngle(largo, c[2]!));
    hijo(C, mano);
  }
  /** Aparta la muñeca, el codo y el antebrazo del tronco. Trabaja con el cuerpo en reposo, que es donde está medido. */
  private librar(m: Miembro, a: Vector3, b: Vector3, polo: Vector3): void {
    const C = this.contorno!,
      pec = this.n.pecho!,
      sacar = (p: Vector3, r: number): boolean => {
        _l.copy(p).sub(this.P[pec]!).applyQuaternion(_qi).add(this.R[pec]!);
        if (!C.sacar(_l, r)) return false;
        p.copy(_l).sub(this.R[pec]!).applyQuaternion(this.Q[pec]!).add(this.P[pec]!);
        return true;
      };
    _qi.copy(this.Q[pec]!).invert();
    sacar(b, 0.03);
    for (let n = 0; n < 4; n++) {
      doblar(a, b, m.l1, m.l2, polo, _codo);
      _sale.copy(_codo);
      const codo = sacar(_codo, 0.048);
      // con el brazo casi recto, girar el codo lo haría saltar: se aparta el brazo entero
      if (codo) {
        _codo.sub(_sale);
        b.add(_codo);
        polo.normalize().addScaledVector(_codo, 5);
        continue;
      }
      _medio.copy(_codo).add(b).multiplyScalar(0.5);
      _sale.copy(_medio);
      const medio = sacar(_medio, 0.038);
      if (medio) b.add(_medio.sub(_sale));
      if (!medio) return;
    }
  }
  /** Coloca los dos huesos de un brazo o una pierna. En las piernas el pie se queda donde el hueso alcance. */
  private extender(m: Miembro, a: Vector3, b: Vector3, polo: Vector3, corta: boolean): void {
    if (corta) {
      _n.subVectors(b, a);
      const d = _n.length(),
        L = (m.l1 + m.l2) * 0.9995;
      if (d > L) b.copy(a).addScaledVector(_n, L / d);
    }
    const M = this.P[m.b]!;
    doblar(a, b, m.l1, m.l2, polo, M);
    _d.subVectors(b, a).normalize();
    _e.copy(polo).addScaledVector(_d, -polo.dot(_d)).normalize();
    _n.crossVectors(_d, _e);
    marco(_v.subVectors(M, a), _n, this.Q[m.a]!).multiply(m.q1);
    marco(_v.subVectors(b, M), _n, this.Q[m.b]!).multiply(m.q2);
  }
  /** Le pone manos con dedos en lugar de los puños del cuerpo, que se quedan solo para la sombra. */
  ponerManos(m: Malla, map: Texture, nra: Texture): void {
    this.manos = new Manos(m, map, nra, this.uVelo);
    this.grupo.add(this.manos.malla);
  }
  /** Ordena los triángulos: primero el cuerpo, luego la cabeza y al final los puños. Así se dibuja solo lo que hace falta. */
  private separar(m: Malla): [number, number, number] {
    const { index, attributes: a } = m.geo,
      I = index!.array,
      { uv, skinIndex: h, skinWeight: w } = a as Record<string, BufferAttribute>,
      L: number[][] = [[], [], []],
      arriba = new Set([this.n.cuello, this.n.cabeza]),
      dentro = (i: number): boolean => {
        const u = uv!.getX(i) * m.uv[2] + m.uv[0],
          v = uv!.getY(i) * m.uv[3] + m.uv[1];
        return u > PUNO[0] && u < PUNO[2] && v > PUNO[1] && v < PUNO[3];
      },
      alta = (i: number): boolean => {
        let k = 0;
        for (let j = 0; j < 4; j++) if (arriba.has(h!.getComponent(i, j))) k += w!.getComponent(i, j);
        return k > 0.5;
      };
    for (let t = 0; t < I.length; t += 3) {
      const T = [I[t]!, I[t + 1]!, I[t + 2]!];
      L[T.every(dentro) ? 2 : T.some(alta) ? 1 : 0]!.push(...T);
    }
    I.set(L.flat());
    index!.needsUpdate = true;
    return [L[0]!.length, L[0]!.length + L[1]!.length, I.length];
  }
  /** Con los propios ojos no se dibuja la cabeza; con manos de verdad, tampoco los puños. Su sombra los tiene siempre. */
  private partes(sombra = false): void {
    if (this.tramos)
      this.malla.geometry.setDrawRange(0, this.tramos[sombra || !this.manos ? 2 : this.sinCabeza ? 0 : 1]);
  }
  /** Mientras se dibuja su sombra usa un material negro propio (deforma su malla). */
  enSombra(si: boolean): void {
    this.partes(si);
    if (this.manos) this.manos.malla.visible = !si && this.opacidad > 0.02;
    this.malla.material = si ? this.negro : this.opacidad > 0.995 ? this.normal : this.velo;
  }
  /** Hasta dónde llega una mano en el braceo, vista con los propios ojos: apenas asoma por abajo, relajada y con el pulgar arriba. Deja la muñeca en _u, los dedos en _w y el pulgar en _z. */
  private alFrente(o: PerspectiveCamera, L: number, s: number, c: number): void {
    const T = Math.tan((o.fov * Math.PI) / 360),
      F = 0.37;
    _u.set(L * Math.min(0.2, T * o.aspect * F * 0.72), -T * F * (o.aspect < 1 ? 1 : 1.2), -F);
    _w.set(-L * 0.06, 0.12, -1);
    _z.set(-L * 0.45, 1, 0);
    for (const v of [_u, _w, _z]) {
      v.applyQuaternion(o.quaternion);
      if (v === _u) v.add(o.position).sub(_v.set(this.x, this.h, this.z));
      v.set(v.x * c - v.z * s, v.y, v.x * s + v.z * c);
    }
  }
  /** Dónde queda una articulación con el cuerpo en reposo, medida desde el suelo. */
  reposo(nombre: string): Vector3 {
    return this.de(nombre);
  }
  /** Dónde apoya los pies, para oscurecer el suelo debajo. */
  apoyos(sal: Vector4): void {
    const [a, b] = this.pies;
    sal.set(a.x, a.z, b.x, b.z);
  }
  /** Dónde están los tobillos en el mundo y si pisan: para comprobar que no resbalan. */
  huellas(): { x: number; z: number; pisa: boolean }[] {
    return this.pies.map((p) => ({ x: p.x, z: p.z, pisa: p.t >= 1 }));
  }
  /** En qué punto del ciclo de andar va: la mitad entera es un talón que toca el suelo. */
  get compas(): number {
    return this.fase;
  }
  /** Posición de una articulación en el mundo. */
  articulacion(nombre: string, sal: Vector3): Vector3 {
    sal.copy(this.P[this.n[nombre]!]!).applyAxisAngle(EY, this.g);
    sal.x += this.x;
    sal.y += this.h;
    sal.z += this.z;
    return sal;
  }
  /** Todos los materiales, para compilarlos antes de que haga falta. */
  get materiales(): MeshStandardMaterial[] {
    return this.cara ? [this.normal] : [this.normal, this.velo];
  }
  destruir(): void {
    this.manos?.destruir();
    this.normal.dispose();
    this.velo.dispose();
    this.negro.dispose();
    this.esqueleto.dispose();
    this.malla.geometry.dispose();
  }
}
const UNO = V(1, 1, 1),
  _t0 = V(),
  _t1 = V(),
  _u = V(),
  _w = V(),
  _g = V(),
  _l = V(),
  _codo = V(),
  _medio = V(),
  _sale = V(),
  _qi = new Quaternion(),
  _v = V(),
  _qr = new Quaternion(),
  _qs = new Quaternion();
