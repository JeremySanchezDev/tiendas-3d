import type RAPIER from "@dimforge/rapier3d-compat";
import { Quaternion, Vector3 } from "three";
import { insistir } from "./red";
type R = typeof RAPIER;
type Cuerpo = RAPIER.RigidBody;
export type Forma =
  | { t: "maceta"; base: number; boca: number; alto: number; masa: number }
  | { t: "caja"; ancho: number; alto: number; fondo: number; masa: number }
  | { t: "bola"; radio: number; masa: number };
export interface Pose {
  p: Vector3;
  q: Quaternion;
}
interface Objeto {
  c: Cuerpo;
  a: Pose;
  b: Pose;
  v: number;
}
const PASO = 1 / 60;

let carga: Promise<R> | null = null;
/** El motor de física (Rapier, en Rust) pesa: se descarga aparte, cuando la tienda ya se ve. */
export function cargarFisica(): Promise<R> {
  return (carga ??= insistir(async () => {
    const { default: r } = await import("@dimforge/rapier3d-compat");
    await r.init();
    return r;
  }).catch((x: unknown) => {
    carga = null;
    throw x;
  }));
}

function colisionador(r: R, f: Forma): RAPIER.ColliderDesc {
  if (f.t === "caja")
    return r.ColliderDesc.cuboid(f.ancho / 2, f.alto / 2, f.fondo / 2)
      .setTranslation(0, f.alto / 2, 0)
      .setMass(f.masa);
  if (f.t === "bola") return r.ColliderDesc.ball(f.radio).setMass(f.masa);
  const n = 20,
    P = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    P.set([Math.cos(a) * f.base, 0, Math.sin(a) * f.base, Math.cos(a) * f.boca, f.alto, Math.sin(a) * f.boca], i * 6);
  }
  return (
    r.ColliderDesc.convexHull(P) ?? r.ColliderDesc.cylinder(f.alto / 2, f.boca).setTranslation(0, f.alto / 2, 0)
  ).setMass(f.masa);
}

/** Mundo con paso fijo de 1/60 s: el resultado no depende de los fotogramas por segundo, y se interpola para que se vea fluido. */
class Mundo {
  readonly w: RAPIER.World;
  readonly obj = new Map<number, Objeto>();
  private resto = 0;
  /** golpe más fuerte del último avance, en m/s */ golpe = 0;
  protected mezcla = 0;
  /** pasos seguidos con todo casi quieto */ private calma = 0;
  constructor(protected readonly r: R) {
    this.w = new r.World({ x: 0, y: -9.81, z: 0 });
    this.w.timestep = PASO;
  }
  protected fijo(
    ancho: number,
    alto: number,
    fondo: number,
    x: number,
    y: number,
    z: number,
    q?: Quaternion,
    roce = 0.8,
  ): void {
    const d = this.r.ColliderDesc.cuboid(ancho / 2, alto / 2, fondo / 2)
      .setTranslation(x, y, z)
      .setFriction(roce);
    if (q) d.setRotation(q);
    this.w.createCollider(d);
  }
  poner(id: number, f: Forma, p: Vector3, q: Quaternion, v?: Vector3): void {
    this.quitar(id);
    const c = this.w.createRigidBody(
      this.r.RigidBodyDesc.dynamic()
        .setTranslation(p.x, p.y, p.z)
        .setRotation(q)
        .setLinearDamping(0.2)
        .setAngularDamping(1.4)
        .setCcdEnabled(true),
    );
    if (v) c.setLinvel(v, true);
    this.w.createCollider(colisionador(this.r, f).setFriction(0.72).setRestitution(0.06), c);
    this.obj.set(id, { c, a: { p: p.clone(), q: q.clone() }, b: { p: p.clone(), q: q.clone() }, v: 0 });
  }
  quitar(id: number): void {
    const o = this.obj.get(id);
    if (o) {
      this.w.removeRigidBody(o.c);
      this.obj.delete(id);
      for (const x of this.obj.values()) x.c.wakeUp();
    }
  }
  protected fuerzas(_o: Objeto): void {
    /* cada mundo pone las suyas */
  }
  get despierto(): boolean {
    for (const o of this.obj.values()) if (!o.c.isSleeping()) return true;
    return false;
  }
  protected avanza(dt: number): void {
    this.resto = Math.min(this.resto + dt, PASO * 4);
    this.golpe = 0;
    while (this.resto >= PASO) {
      let quieto = true;
      this.resto -= PASO;
      for (const o of this.obj.values()) this.fuerzas(o);
      this.w.step();
      for (const o of this.obj.values()) {
        const t = o.c.translation(),
          q = o.c.rotation(),
          v = o.c.linvel(),
          r = Math.hypot(v.x, v.y, v.z);
        o.a.p.copy(o.b.p);
        o.a.q.copy(o.b.q);
        o.b.p.set(t.x, t.y, t.z);
        o.b.q.set(q.x, q.y, q.z, q.w);
        this.golpe = Math.max(this.golpe, o.v - r);
        o.v = r;
        if (o.c.isSleeping()) continue;
        const g = o.c.angvel();
        if (r >= 0.03 || Math.hypot(g.x, g.y, g.z) >= 0.14) quieto = false;
      }
      this.calma = quieto ? this.calma + 1 : 0;
      if (this.calma > 26) {
        this.calma = 0;
        for (const o of this.obj.values()) o.c.sleep();
      } // todas a la vez: dormir una sola pieza en medio de una pila la desequilibra
    }
    this.mezcla = this.resto / PASO;
  }
  leer(id: number, sal: Pose): boolean {
    const o = this.obj.get(id);
    if (!o) return false;
    sal.p.lerpVectors(o.a.p, o.b.p, this.mezcla);
    sal.q.slerpQuaternions(o.a.q, o.b.q, this.mezcla);
    return true;
  }
  rapidez(id: number): number {
    return this.obj.get(id)?.v ?? 0;
  }
  destruir(): void {
    this.obj.clear();
    this.w.free();
  }
}

export interface MedidasBandeja {
  fondo: number;
  borde: number;
  cz: number;
  /** mitades del fondo y de la boca */ ax: number;
  az: number;
  bx: number;
  bz: number;
}
const _v = new Vector3(),
  _u = new Vector3(),
  _q = new Quaternion();
/** Lo que va en el carro. Se simula en el sistema del propio carro sumando las fuerzas de inercia: las macetas se inclinan al arrancar y al girar, y nunca se caen. */
export class Bandeja extends Mundo {
  private ax = 0;
  private az = 0;
  private w2 = 0;
  private al = 0;
  /** `endereza`: las macetas tienden a volver a ponerse de pie; las cajas no. */
  constructor(
    r: R,
    readonly m: MedidasBandeja,
    private readonly endereza = true,
  ) {
    super(r);
    const h = m.borde - m.fondo,
      g = 0.06;
    this.fijo(m.bx * 2.4, g, m.bz * 2.4, 0, m.fondo - g / 2, m.cz);
    const ladoX = Math.atan2(m.bx - m.ax, h),
      ladoZ = Math.atan2(m.bz - m.az, h);
    for (const s of [-1, 1]) {
      this.fijo(
        g,
        h * 1.3,
        m.bz * 2.2,
        s * ((m.ax + m.bx) / 2 + g / 2),
        m.fondo + h / 2,
        m.cz,
        new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -s * ladoX),
        0.5,
      );
      this.fijo(
        m.bx * 2.2,
        h * 1.3,
        g,
        0,
        m.fondo + h / 2,
        m.cz + s * ((m.az + m.bz) / 2 + g / 2),
        new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), s * ladoZ),
        0.5,
      );
      this.fijo(0.1, 1.4, m.bz * 2.4, s * (m.bx + 0.05), m.borde + 0.7, m.cz, undefined, 0.1);
      this.fijo(m.bx * 2.4, 1.4, 0.1, 0, m.borde + 0.7, m.cz + s * (m.bz + 0.05), undefined, 0.1);
    }
  }
  /** Mueve el carro: aceleración en sus ejes (x derecha, z atrás), giro w y su variación. */
  mover(dt: number, ax: number, az: number, w: number, alfa: number): void {
    const l = (x: number, m: number): number => (x < -m ? -m : x > m ? m : x);
    this.ax = l(ax, 5);
    this.az = l(az, 5);
    this.w2 = l(w, 3);
    this.al = l(alfa, 8);
    const fuerte = Math.hypot(this.ax, this.az) > 0.25 || Math.abs(this.w2) > 0.15 || Math.abs(this.al) > 0.4;
    if (!this.obj.size || (!fuerte && !this.despierto)) {
      this.golpe = 0;
      return;
    }
    if (fuerte) for (const o of this.obj.values()) o.c.wakeUp();
    this.avanza(dt);
  }
  protected override fuerzas(o: Objeto): void {
    const c = o.c;
    if (c.isSleeping()) return;
    const m = c.mass(),
      t = c.translation(),
      v = c.linvel(),
      q = c.rotation(),
      w = this.w2,
      a = this.al;
    c.resetForces(false);
    c.resetTorques(false);
    c.addForce(
      {
        x: -m * (this.ax + a * t.z - w * w * t.x + 2 * w * v.z),
        y: 0,
        z: -m * (this.az - a * t.x - w * w * t.z - 2 * w * v.x),
      },
      false,
    );
    if (!this.endereza) return;
    _u.set(0, 1, 0).applyQuaternion(_q.set(q.x, q.y, q.z, q.w));
    _v.set(_u.x, _u.y, _u.z).cross({ x: 0, y: 1, z: 0 } as Vector3);
    const k = m * 3,
      d = m * 0.085,
      g = c.angvel();
    c.addTorque({ x: _v.x * k - g.x * d, y: -g.y * m * 0.012, z: _v.z * k - g.z * d }, false); // par que la endereza: se inclina, pero vuelve
  }
}

/** La tierra del huerto: lo que se arranca sale, choca entre sí y rueda por el surco. */
export class Cosecha extends Mundo {
  private suelo: RAPIER.Collider | null = null;
  constructor(
    r: R,
    private readonly zona: { x0: number; x1: number; z0: number; z1: number; y: number },
  ) {
    super(r);
    const { x0, x1, z0, z1, y } = zona,
      cx = (x0 + x1) / 2,
      cz = (z0 + z1) / 2,
      h = 1.2;
    for (const s of [-1, 1]) {
      this.fijo(0.1, h, z1 - z0 + 0.2, s < 0 ? x0 - 0.05 : x1 + 0.05, y + h / 2 - 0.1, cz, undefined, 0.3);
      this.fijo(x1 - x0 + 0.2, h, 0.1, cx, y + h / 2 - 0.1, s < 0 ? z0 - 0.05 : z1 + 0.05, undefined, 0.3);
    }
  }
  /** Copia el relieve de ahora mismo: `altura` en metros sobre el nivel del bancal. */
  relieve(altura: (x: number, z: number) => number, nx = 24, nz = 72): void {
    const { x0, x1, z0, z1, y } = this.zona,
      H = new Float32Array((nx + 1) * (nz + 1));
    for (let j = 0; j <= nx; j++)
      for (let i = 0; i <= nz; i++) H[i + j * (nz + 1)] = altura(x0 + ((x1 - x0) * j) / nx, z0 + ((z1 - z0) * i) / nz); // por columnas: las filas corren en z
    if (this.suelo) this.w.removeCollider(this.suelo, true);
    this.suelo = this.w.createCollider(
      this.r.ColliderDesc.heightfield(nz, nx, H, { x: x1 - x0, y: 1, z: z1 - z0 })
        .setTranslation((x0 + x1) / 2, y, (z0 + z1) / 2)
        .setFriction(0.95),
    );
  }
  mover(dt: number): boolean {
    if (!this.obj.size) return false;
    this.avanza(dt);
    return true;
  }
}

export interface CajaFija {
  x: number;
  y: number;
  z: number;
  ancho: number;
  alto: number;
  fondo: number;
}
/** Lo que está suelto por la sala: se puede tumbar al pasar. */
export class Sueltos extends Mundo {
  private yo: Cuerpo;
  private contorno: RAPIER.Collider;
  private ini = new Map<number, Pose>();
  constructor(r: R, fijas: CajaFija[], radio: number, x: number, z: number) {
    super(r);
    for (const f of fijas) this.fijo(f.ancho, f.alto, f.fondo, f.x, f.y, f.z);
    this.yo = this.w.createRigidBody(r.RigidBodyDesc.kinematicPositionBased().setTranslation(x, 0.5, z));
    this.contorno = this.w.createCollider(r.ColliderDesc.cylinder(0.5, radio).setFriction(0.35), this.yo);
  }
  /** Quien camina ocupa más o menos según lleve el carro. */
  ancho(radio: number): void {
    this.contorno.setRadius(radio);
  }
  sembrar(id: number, f: Forma, p: Vector3, q: Quaternion): void {
    this.poner(id, f, p, q);
  }
  /** Con todo ya sembrado, deja que las pilas se acomoden solas antes de que nadie las vea; así quedan también al recogerlas. */
  asentar(): void {
    for (let i = 0; i < 400 && this.despierto; i++) this.avanza(PASO);
    for (const [id, o] of this.obj) this.ini.set(id, { p: o.b.p.clone(), q: o.b.q.clone() });
    this.golpe = 0;
  }
  /** Distancia del visitante al objeto más cercano. */
  cerca(x: number, z: number): number {
    let d = Infinity;
    for (const o of this.obj.values()) d = Math.min(d, Math.hypot(o.b.p.x - x, o.b.p.z - z));
    return d;
  }
  mover(dt: number, x: number, z: number): boolean {
    if (!this.despierto && this.cerca(x, z) > 1.15) {
      this.yo.setTranslation({ x, y: 0.5, z }, false);
      this.golpe = 0;
      return false;
    }
    this.yo.setNextKinematicTranslation({ x, y: 0.5, z });
    this.avanza(dt);
    return true;
  }
  /** Un golpe en lo que las sostiene: lo de arriba se mueve más que lo de abajo. */
  sacudir(vx: number, vz: number, suelo: number): void {
    for (const o of this.obj.values()) {
      const h = Math.max(0, o.b.p.y - suelo),
        k = 0.35 + h * 2.6,
        a = Math.sin(o.b.p.x * 41 + o.b.p.z * 67) * 0.5;
      o.c.setLinvel({ x: vx * k, y: 0.25 + h, z: vz * k }, true);
      o.c.setAngvel({ x: vz * k * 2 + a, y: a * 2, z: -vx * k * 2 - a }, true);
    }
  }
  /** Devuelve a su sitio lo que esté revuelto (se llama cuando nadie mira). */
  recoger(id: number): boolean {
    const o = this.obj.get(id),
      i = this.ini.get(id);
    if (!o || !i || o.b.p.distanceTo(i.p) < 0.01) return false;
    o.c.setTranslation(i.p, true);
    o.c.setRotation(i.q, true);
    o.c.setLinvel({ x: 0, y: 0, z: 0 }, true);
    o.c.setAngvel({ x: 0, y: 0, z: 0 }, true);
    for (const s of [o.a, o.b]) {
      s.p.copy(i.p);
      s.q.copy(i.q);
    }
    o.v = 0;
    return true;
  }
  perdido(id: number, x0: number, x1: number, z0: number, z1: number): boolean {
    const p = this.obj.get(id)?.b.p;
    return !!p && (p.y < -0.05 || p.y > 3 || p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1);
  }
}
