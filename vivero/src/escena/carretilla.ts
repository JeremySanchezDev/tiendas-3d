import { type BufferGeometry, Group, type Material, Matrix4, Mesh, Quaternion, type Ray, type Texture, Vector3 } from "three";
import type { Bandeja, Forma, MedidasBandeja, Pose } from "@motor/fisica";
import type { Malla } from "@motor/paquete";
import type { Guia } from "@motor/llevar";
import type { Manija } from "@motor/persona";
import { materialPlanta } from "@motor/materiales";
import { entraSale, giro, hacia, lim, mezcla, suave } from "@motor/suave";
import { medidas } from "../datos/plano";

type Fase = "vuela" | "cae" | "quieta" | "sale";
interface Carga {
  clave: number;
  producto: string;
  malla: Mesh;
  fase: Fase;
  t: number;
  de: Pose;
  a: Vector3;
  r: number;
  dentro: boolean;
  /** lo que tarda en llegar por el aire */ dura: number;
}
export const MAXIMO = 12;
const _p: Pose = { p: new Vector3(), q: new Quaternion() },
  _m = new Matrix4(),
  _v = new Vector3(),
  ARRIBA = new Vector3(0, 1, 0);
export const forma = (id: string): Forma => {
  const m = medidas.plantas[id]!;
  return id === "sustrato"
    ? { t: "caja", ancho: 0.29, alto: 0.39, fondo: 0.15, masa: 6 }
    : {
        t: "maceta",
        base: m.radio * 0.74,
        boca: m.radio,
        alto: m.maceta,
        masa: Math.max(0.35, Math.PI * m.radio ** 2 * m.maceta * 620),
      };
};

/** La carretilla: sigue los giros con un poco de retraso, levanta las patas al andar y lleva las plantas sueltas en la bandeja. */
export class Carretilla {
  readonly grupo = new Group();
  readonly cuerpo = new Group();
  private readonly rueda: Mesh;
  readonly m: MedidasBandeja;
  carga: Carga[] = [];
  giro: number;
  private alza = 0;
  private vel = new Vector3();
  private wAntes = 0;
  private ac = new Vector3();
  fisica: Bandeja | null = null;
  private clave = 1;
  private tiembla = 0;
  /** cambió algo que afecta a su sombra */ sucia = true;
  private ultimo = new Vector3(1e9, 0, 0);
  alCaer: ((fuerza: number) => void) | null = null;
  quieto = false;
  /** altura del suelo donde no es plano */ piso: ((x: number, z: number) => number) | null = null;
  /** en tercera persona los brazos la levantan más: 0..1 */ lejos = 0;
  private readonly manijas: [Manija, Manija] = [
    { p: new Vector3(), d: new Vector3() },
    { p: new Vector3(), d: new Vector3() },
  ];
  private readonly materiales: Material[] = [];
  constructor(
    mallas: Map<string, Malla>,
    tex: { chapa: [Texture, Texture]; madera: [Texture, Texture] },
    private readonly material: Material,
    private readonly planta: (producto: string, variante: number) => BufferGeometry,
    giroIni: number,
  ) {
    const una = (n: string, [map, nra]: [Texture, Texture], relieve: number): Mesh => {
      const m = mallas.get(n)!,
        a = map.clone(),
        b = nra.clone();
      for (const t of [a, b]) {
        t.offset.set(m.uv[0], m.uv[1]);
        t.repeat.set(m.uv[2], m.uv[3]);
        t.needsUpdate = true;
      }
      const mat = materialPlanta({ map: a, nra: b, opaco: true });
      mat.normalScale.setScalar(relieve);
      this.materiales.push(mat);
      const o = new Mesh(m.geo, mat);
      o.receiveShadow = true;
      o.name = n;
      return o;
    };
    const x = mallas.get("carretilla_chapa")!.extras as {
        fondo: number;
        cz: number;
        ax: number;
        bz: number;
        bx: number;
        bbz: number;
        alto: number;
      },
      e = (mallas.get("carretilla_rueda")!.extras as { eje: [number, number, number] }).eje;
    this.m = { fondo: x.fondo, borde: x.alto, cz: x.cz, ax: x.ax, az: x.bz, bx: x.bx, bz: x.bbz };
    this.rueda = una("carretilla_rueda", tex.chapa, 0.4);
    this.rueda.position.set(...e);
    this.cuerpo.position.set(...e);
    const dentro = new Group();
    dentro.position.set(-e[0], -e[1], -e[2]);
    dentro.add(una("carretilla_chapa", tex.chapa, 0.35), una("carretilla_madera", tex.madera, 1));
    this.cuerpo.add(dentro);
    this.bandeja = dentro;
    this.grupo.add(this.cuerpo, this.rueda);
    this.giro = giroIni;
  }
  /** sistema propio de la bandeja: aquí cuelgan las plantas */ readonly bandeja: Group;
  get cuantas(): number {
    return this.carga.filter((c) => c.fase !== "sale").length;
  }

  conectar(f: Bandeja): void {
    this.fisica = f;
    for (const c of this.carga)
      if (c.fase === "quieta") {
        f.poner(c.clave, forma(c.producto), c.malla.position, c.malla.quaternion);
        c.fase = "cae";
      }
  }
  /** Sitio libre en la bandeja para algo de radio r, o null si ya no cabe. */
  private hueco(r: number): Vector3 | null {
    const m = this.m,
      mx = Math.max(0, m.ax - r * 0.92 + 0.012),
      mz = Math.max(0, m.az - r * 0.92 + 0.012),
      P = this.carga.filter((c) => c.fase !== "sale" && c.dentro);
    let mejor = -1e9,
      sal: Vector3 | null = null;
    for (let i = 0; i <= 10; i++)
      for (let j = 0; j <= 14; j++) {
        const x = mx * (i / 5 - 1),
          z = m.cz + mz * (j / 7 - 1);
        let d = 0.06;
        for (const c of P) {
          const q = c.fase === "vuela" ? c.a : c.malla.position;
          d = Math.min(d, Math.hypot(q.x - x, q.z - z) - (c.r + r) * 0.97);
        }
        const n = d * 10 - Math.abs(x) * 0.04 + (z - m.cz) * 0.12;
        if (d > -0.008 && n > mejor) {
          mejor = n;
          sal = new Vector3(x, m.fondo, z);
        }
      }
    return sal;
  }
  /** Añade una planta. `desde` es su sitio en el mundo; sin él aparece ya colocada. Devuelve false si ya no cabe a la vista. */
  poner(producto: string, variante: number, desde?: { p: Vector3; q: Quaternion }, retraso = 0): boolean {
    const r = Math.min(medidas.plantas[producto]!.radio, 0.15),
      a = this.cuantas < MAXIMO ? this.hueco(r) : null;
    if (!a && !desde) return false;
    const malla = new Mesh(this.planta(producto, variante), this.material);
    malla.receiveShadow = true;
    const c: Carga = {
      clave: this.clave++,
      producto,
      malla,
      fase: desde ? "vuela" : "quieta",
      t: desde ? -retraso / 0.62 : 0,
      de: { p: new Vector3(), q: new Quaternion() },
      a: a ?? new Vector3(0, this.m.fondo, this.m.cz),
      r,
      dentro: !!a,
      dura: 0.62,
    };
    this.bandeja.add(malla);
    this.carga.push(c);
    this.sucia = true;
    if (desde) {
      this.grupo.updateMatrixWorld(true);
      _m.copy(this.bandeja.matrixWorld).invert();
      c.de.p.copy(desde.p).applyMatrix4(_m);
      c.de.q.setFromRotationMatrix(_m).multiply(desde.q);
      c.dura += 0.07 * Math.max(0, c.de.p.length() - 2); // desde lejos el vuelo es más largo, no más rápido
      malla.position.copy(c.de.p);
      malla.quaternion.copy(c.de.q);
    } else {
      malla.position.copy(c.a);
      malla.quaternion.setFromAxisAngle(ARRIBA, (c.clave * 2.4) % 6.28);
      if (this.fisica) {
        this.fisica.poner(c.clave, forma(producto), malla.position, malla.quaternion);
        c.fase = "cae";
      }
    }
    return !!a;
  }
  /** Entrega la última que entró de ese producto, tal como está: la bandeja ya no la lleva. */
  sacar(producto: string): Mesh | null {
    const i = this.carga.findLastIndex((c) => c.producto === producto && c.fase !== "sale" && c.dentro);
    if (i < 0) return null;
    const [c] = this.carga.splice(i, 1);
    this.fisica?.quitar(c!.clave);
    this.sucia = true;
    return c!.malla;
  }
  /** Lo que lleva bajo el rayo. */
  apunta(r: Ray): { producto: string; t: number } | null {
    let mejor: { producto: string; t: number } | null = null;
    for (const c of this.carga) {
      if ((c.fase !== "cae" && c.fase !== "quieta") || !c.dentro) continue;
      const m = medidas.plantas[c.producto]!;
      _v.set(0, m.alto * 0.45, 0).applyMatrix4(c.malla.matrixWorld);
      const t = _v.sub(r.origin).dot(r.direction),
        lejos = _v.addScaledVector(r.direction, -t).length();
      if (t > 0 && lejos < lim(Math.min(m.copa, m.alto * 0.5), 0.07, 0.2) && (!mejor || t < mejor.t)) mejor = { producto: c.producto, t };
    }
    return mejor;
  }
  /** Saca una unidad de ese producto (la última que entró). */
  quitar(producto: string): boolean {
    for (let i = this.carga.length - 1; i >= 0; i--) {
      const c = this.carga[i]!;
      if (c.producto === producto && c.fase !== "sale") {
        this.fisica?.quitar(c.clave);
        c.fase = "sale";
        c.t = 0;
        return true;
      }
    }
    return false;
  }
  vaciar(): void {
    this.carga.forEach((c) => {
      this.fisica?.quitar(c.clave);
      c.fase = "sale";
      c.t = 0;
    });
  }
  visibles(producto: string): number {
    return this.carga.filter((c) => c.producto === producto && c.fase !== "sale" && c.dentro).length;
  }

  paso(dt: number, j: Guia): boolean {
    const g0 = this.giro,
      dif = lim(giro(j.cuerpo, g0), -0.6, 0.6);
    this.giro = this.quieto ? j.cuerpo : j.cuerpo + dif * (1 - hacia(mezcla(0.11, 0.05, this.lejos), dt));
    const w = dt > 0 ? giro(g0, this.giro) / dt : 0,
      rap = j.rapidez;
    this.alza = mezcla(this.alza, suave(0.05, 0.5, rap + Math.abs(j.w) * 0.3), hacia(0.13, dt));
    // avance en su propia dirección: la rueda gira lo que de verdad ruede
    const s = Math.sin(this.giro),
      c = Math.cos(this.giro),
      av = -(j.v.x * s + j.v.z * c);
    this.rueda.rotation.x -= (av * dt) / 0.171;
    this.tiembla += rap * dt * 21;
    const y = this.quieto ? 0 : Math.sin(this.tiembla) * Math.sin(this.tiembla * 0.37) * 0.0022 * lim(rap / 2, 0, 1);
    this.grupo.position.set(j.p.x, y + (this.piso?.(j.p.x, j.p.z) ?? 0), j.p.z);
    this.grupo.rotation.y = this.giro;
    this.cuerpo.rotation.x = -mezcla(0.075, 0.17, this.lejos) * this.alza;
    const ax = (j.v.x - this.vel.x) / Math.max(dt, 0.004),
      az = (j.v.z - this.vel.z) / Math.max(dt, 0.004);
    this.vel.set(j.v.x, 0, j.v.z);
    this.ac.x = mezcla(this.ac.x, ax, hacia(0.07, dt));
    this.ac.z = mezcla(this.ac.z, az, hacia(0.07, dt));
    const alfa = (w - this.wAntes) / Math.max(dt, 0.004);
    this.wAntes = w;
    let vivo = false;
    for (const q of this.carga) {
      const o = q.malla;
      if (q.fase === "vuela") {
        q.t = Math.min(1, q.t + dt / q.dura);
        vivo = true;
        o.visible = q.t > 0;
        if (q.t <= 0) continue;
        const e = entraSale(q.t),
          alto = this.m.borde + 0.1;
        _v.set(q.a.x, alto, q.a.z);
        o.position.lerpVectors(q.de.p, _v, e);
        o.position.y += Math.sin(Math.PI * e) * (0.12 + 0.6 * (q.dura - 0.62));
        o.quaternion.slerpQuaternions(q.de.q, _p.q.setFromAxisAngle(ARRIBA, (q.clave * 2.4) % 6.28), e);
        if (!q.dentro) o.scale.setScalar(Math.max(0.001, 1 - suave(0.45, 1, q.t)));
        if (q.t >= 1) {
          if (!q.dentro) {
            q.fase = "sale";
            q.t = 1;
          } else if (this.fisica) {
            this.fisica.poner(q.clave, forma(q.producto), o.position, o.quaternion, new Vector3(0, -0.5, 0));
            q.fase = "cae";
          } else {
            q.fase = "quieta";
            q.t = 0;
          }
        }
      } else if (q.fase === "quieta") {
        if (o.position.y > this.m.fondo) {
          o.position.y = Math.max(this.m.fondo, o.position.y - (q.t += dt * 4) * dt);
          if (o.position.y === this.m.fondo && q.t > 0.3) this.alCaer?.(0.6);
          vivo = true;
        }
      } else if (q.fase === "sale") {
        q.t = Math.min(1, q.t + dt / 0.24);
        o.scale.setScalar(Math.max(0.001, 1 - entraSale(q.t)) * (q.dentro ? 1 : 0) + 0.0001);
        vivo = true;
        if (q.t >= 1) this.bandeja.remove(o);
      }
    }
    if (this.carga.some((q) => q.fase === "sale" && q.t >= 1))
      this.carga = this.carga.filter((q) => q.fase !== "sale" || q.t < 1);
    if (this.fisica && dt > 0) {
      this.fisica.mover(dt, this.ac.x * c - this.ac.z * s, this.ac.x * s + this.ac.z * c, w, alfa);
      if (this.fisica.golpe > 0.35) this.alCaer?.(lim(this.fisica.golpe / 2.5, 0.15, 1));
      if (this.fisica.despierto) vivo = true;
      for (const q of this.carga)
        if (q.fase === "cae" && this.fisica.leer(q.clave, _p)) {
          q.malla.position.copy(_p.p);
          q.malla.quaternion.copy(_p.q);
        }
    }
    _v.set(j.p.x, this.giro, j.p.z);
    if (vivo || this.sucia || _v.distanceToSquared(this.ultimo) > 1e-7 || this.alza > 0.001) {
      this.ultimo.copy(_v);
      this.sucia = false;
      return true;
    }
    return false;
  }
  /** Cuánto la tiene levantada quien la empuja. */
  get levantada(): number {
    return this.alza;
  }
  /** Parado donde lo dejaron, su sombra es una más de la sala; al empujarlo la lleva consigo. */
  fijar(si: boolean): void {
    this.grupo.traverse((o) => (o.castShadow = si));
  }
  /** Dónde van las manos ahora mismo: derecha e izquierda. */
  asas(): readonly [Manija, Manija] {
    this.grupo.updateMatrix();
    this.cuerpo.updateMatrix();
    _m.multiplyMatrices(this.grupo.matrix, this.cuerpo.matrix);
    const e = this.cuerpo.position;
    this.manijas.forEach((h, i) => {
      const l = i ? -1 : 1;
      h.p.set(l * 0.273 - e.x, 0.58 - e.y, 0.347 - e.z).applyMatrix4(_m);
      h.d.set(-l * 0.197, -0.408, -0.891).transformDirection(_m);
    });
    return this.manijas;
  }
  destruir(): void {
    for (const m of this.materiales) m.dispose();
    this.fisica?.destruir();
    this.fisica = null;
  }
}
