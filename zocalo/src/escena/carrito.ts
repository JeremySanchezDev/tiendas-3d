import {
  type BufferGeometry,
  Group,
  type Material,
  Matrix4,
  Mesh,
  type Object3D,
  Quaternion,
  type Texture,
  Vector3,
} from "three";
import type { Bandeja, Forma, MedidasBandeja, Pose } from "@motor/fisica";
import type { Malla } from "@motor/paquete";
import type { Guia } from "@motor/llevar";
import type { Manija } from "@motor/persona";
import { materialPlanta } from "@motor/materiales";
import { entraSale, giro, hacia, lim, mezcla, suave } from "@motor/suave";
import { cajas } from "../datos/plano";
import { esDe, producto } from "../datos/productos";
import type { Torre } from "./mesa";

type Fase = "vuela" | "cae" | "quieta" | "sale";
/** Dónde queda una caja: centro de su base, giro y alto que ocupa. */
export interface Sitio {
  p: Vector3;
  q: Quaternion;
}
interface Carga {
  clave: number;
  producto: string;
  malla: Object3D;
  /** lo que ocupa: ancho, alto y fondo */ medida: readonly [number, number, number];
  /** una computadora ya armada, y cuál */ torre?: { k: number; propias: BufferGeometry[] };
  fase: Fase;
  t: number;
  de: Pose;
  a: Sitio;
  dentro: boolean;
  abajo: boolean;
}
const VUELO = 0.66,
  CELDA = 0.01,
  PILA = 0.4,
  /** ruedas locas: del eje de giro al eje de la rueda */ COLA = 0.03,
  BAJA = 0.1,
  RUEDA = 0.05;
const _p: Pose = { p: new Vector3(), q: new Quaternion() },
  _m = new Matrix4(),
  _v = new Vector3(),
  _w = new Vector3(),
  ARRIBA = new Vector3(0, 1, 0),
  ACOSTAR = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
/** Kilos por metro cúbico de una caja con su contenido. */
export const forma = (id: string): Forma => {
  const [ancho, alto, fondo] = cajas[id]!;
  return { t: "caja", ancho, alto, fondo, masa: Math.max(0.2, ancho * alto * fondo * 260) };
};
const formaDe = (c: Pick<Carga, "producto" | "medida" | "torre">): Forma =>
  c.torre ? { t: "caja", ancho: c.medida[0], alto: c.medida[1], fondo: c.medida[2], masa: 9 } : forma(c.producto);
const esGabinete = (id: string): boolean => esDe(producto(id), "gabinete");

/** Alturas de lo que ya hay en la bandeja, en celdas de un centímetro. */
export class Alturas {
  readonly nx: number;
  readonly nz: number;
  readonly h: Float32Array;
  constructor(readonly m: MedidasBandeja) {
    this.nx = Math.floor((m.ax * 2) / CELDA);
    this.nz = Math.floor((m.az * 2) / CELDA);
    this.h = new Float32Array(this.nx * this.nz).fill(m.fondo);
  }
  /** Suma una caja con su pose real: el contorno de sus ocho esquinas y su punto más alto. */
  suma(p: Vector3, q: Quaternion, [an, al, fo]: readonly [number, number, number]): void {
    const P: [number, number][] = [];
    let cima = -1;
    for (const x of [-an / 2, an / 2])
      for (const y of [0, al])
        for (const z of [-fo / 2, fo / 2]) {
          _w.set(x, y, z).applyQuaternion(q).add(p);
          P.push([_w.x, _w.z]);
          cima = Math.max(cima, _w.y);
        }
    const C = contorno(P),
      x0 = Math.min(...C.map((c) => c[0])),
      x1 = Math.max(...C.map((c) => c[0])),
      z0 = Math.min(...C.map((c) => c[1])),
      z1 = Math.max(...C.map((c) => c[1])),
      m = this.m;
    for (
      let i = Math.max(0, Math.floor((x0 + m.ax) / CELDA));
      i < Math.min(this.nx, Math.ceil((x1 + m.ax) / CELDA));
      i++
    )
      for (
        let j = Math.max(0, Math.floor((z0 - m.cz + m.az) / CELDA));
        j < Math.min(this.nz, Math.ceil((z1 - m.cz + m.az) / CELDA));
        j++
      ) {
        const k = i + j * this.nx;
        if (this.h[k]! < cima && dentroDe(C, (i + 0.5) * CELDA - m.ax, (j + 0.5) * CELDA + m.cz - m.az))
          this.h[k] = cima;
      }
  }
  /** El lugar más bajo y mejor apoyado para una caja acostada. null si ya no cabe. */
  lugar([an, al, fo]: readonly [number, number, number]): { x: number; z: number; y: number; giro: number } | null {
    let mejor = Infinity,
      sal: { x: number; z: number; y: number; giro: number } | null = null;
    const m = this.m;
    for (const vuelta of [0, 1]) {
      const w = vuelta ? al : an,
        d = vuelta ? an : al,
        nw = Math.ceil((w + 0.004) / CELDA),
        nd = Math.ceil((d + 0.004) / CELDA);
      if (nw > this.nx || nd > this.nz) continue;
      for (let j = 0; j <= this.nz - nd; j++)
        for (let i = 0; i <= this.nx - nw; i++) {
          if ((i % 2 && i !== this.nx - nw) || (j % 2 && j !== this.nz - nd)) continue;
          let y = 0;
          for (let b = j; b < j + nd; b++)
            for (let a = i; a < i + nw; a++) {
              const h = this.h[a + b * this.nx]!;
              if (h > y) y = h;
            }
          if (y + fo > m.borde + PILA || y * 10 >= mejor) continue;
          let apoya = 0,
            izq = 0,
            der = 0,
            fr = 0,
            at = 0;
          for (let b = j; b < j + nd; b++)
            for (let a = i; a < i + nw; a++)
              if (this.h[a + b * this.nx]! > y - 0.007) {
                apoya++;
                if (a < i + nw / 2) izq++;
                else der++;
                if (b < j + nd / 2) fr++;
                else at++;
              }
          const n = nw * nd;
          if (apoya < n * 0.5 || Math.min(izq, der, fr, at) < n * 0.12) continue; // sin apoyo a los dos lados se volcaría
          const orilla = Math.min(i, this.nx - nw - i) / this.nx + j / this.nz,
            nota = y * 10 + orilla * 0.5 + (1 - apoya / n) * 0.6 + vuelta * 0.04;
          if (nota < mejor) {
            mejor = nota;
            sal = {
              x: (i + nw / 2) * CELDA - m.ax,
              z: (j + nd / 2) * CELDA + m.cz - m.az,
              y,
              giro: vuelta ? Math.PI / 2 : 0,
            };
          }
        }
    }
    return sal;
  }
}
/** Envolvente convexa, en sentido antihorario. */
function contorno(P: [number, number][]): [number, number][] {
  const L = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    cruz = (o: [number, number], a: [number, number], b: [number, number]): number =>
      (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]),
    medio = (Q: [number, number][]): [number, number][] => {
      const S: [number, number][] = [];
      for (const p of Q) {
        while (S.length > 1 && cruz(S[S.length - 2]!, S[S.length - 1]!, p) <= 1e-12) S.pop();
        S.push(p);
      }
      S.pop();
      return S;
    };
  return [...medio(L), ...medio(L.reverse())];
}
function dentroDe(C: [number, number][], x: number, z: number): boolean {
  for (let i = 0; i < C.length; i++) {
    const a = C[i]!,
      b = C[(i + 1) % C.length]!;
    if ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) return false;
  }
  return true;
}

/** El carrito: cuatro ruedas locas que se orientan solas, cajas sueltas en la bandeja de arriba y un gabinete en la de abajo. */
export class Carrito {
  readonly grupo = new Group();
  readonly m: MedidasBandeja;
  carga: Carga[] = [];
  giro: number;
  private readonly patas: { eje: Group; rueda: Mesh; x: number; z: number }[] = [];
  private readonly plataforma: number;
  private readonly mano: [number, number];
  private vel = new Vector3();
  private wAntes = 0;
  private ac = new Vector3();
  private fisica: Bandeja | null = null;
  private clave = 1;
  private tiembla = 0;
  /** cambió algo que afecta a su sombra */ sucia = true;
  private ultimo = new Vector3(1e9, 0, 0);
  alCaer: ((fuerza: number) => void) | null = null;
  quieto = false;
  private readonly manijas: [Manija, Manija] = [
    { p: new Vector3(), d: new Vector3() },
    { p: new Vector3(), d: new Vector3() },
  ];
  private readonly materiales: Material[] = [];
  constructor(
    mallas: Map<string, Malla>,
    chapa: [Texture, Texture],
    private readonly carton: Material,
    private readonly caja: (producto: string) => BufferGeometry,
    giroIni: number,
  ) {
    const c = mallas.get("carrito")!,
      h = mallas.get("carrito_horquilla")!,
      x = c.extras as {
        fondo: number;
        borde: number;
        cz: number;
        ax: number;
        az: number;
        bx: number;
        bz: number;
        abajo: number;
        manillar: [number, number];
      };
    this.m = { fondo: x.fondo, borde: x.borde, cz: x.cz, ax: x.ax, az: x.az, bx: x.bx, bz: x.bz };
    this.plataforma = x.abajo;
    this.mano = x.manillar;
    this.giro = giroIni;
    const una = (n: string): Material => {
        const u = mallas.get(n)!.uv,
          [map, nra] = chapa.map((t) => {
            const q = t.clone();
            q.offset.set(u[0], u[1]);
            q.repeat.set(u[2], u[3]);
            q.needsUpdate = true;
            return q;
          }) as [Texture, Texture],
          m = materialPlanta({ map, nra, opaco: true });
        m.normalScale.setScalar(0.35);
        this.materiales.push(m);
        return m;
      },
      malla = (n: string, m: Material): Mesh => {
        const o = new Mesh(mallas.get(n)!.geo, m);
        o.receiveShadow = true;
        o.name = n;
        return o;
      },
      mh = una("carrito_horquilla"),
      mr = una("carrito_rueda");
    this.grupo.add(malla("carrito", una("carrito")));
    for (const [ex, ey, ez] of (h.extras as { ejes: [number, number, number][] }).ejes) {
      const eje = new Group(),
        rueda = malla("carrito_rueda", mr);
      eje.position.set(ex, ey, ez);
      rueda.position.set(0, -BAJA, COLA);
      eje.add(malla("carrito_horquilla", mh), rueda);
      this.grupo.add(eje);
      this.patas.push({ eje, rueda, x: ex, z: ez });
    }
  }
  get cuantas(): number {
    return this.carga.filter((c) => c.fase !== "sale").length;
  }
  conectar(f: Bandeja): void {
    this.fisica = f;
    for (const c of this.carga)
      if (c.fase === "quieta" && !c.abajo) {
        f.poner(c.clave, formaDe(c), c.malla.position, c.malla.quaternion);
        c.fase = "cae";
      }
  }

  /** Sitio en la bandeja, o en la plataforma si es un gabinete. null si ya no cabe a la vista. */
  private hueco(id: string): Sitio | null {
    const [an, al, fo] = cajas[id]!,
      m = this.m;
    if (esGabinete(id)) {
      if (this.carga.some((c) => c.abajo && c.dentro && c.fase !== "sale")) return null;
      const acostada = fo <= al,
        q = new Quaternion().setFromAxisAngle(ARRIBA, (acostada ? al : fo) >= an ? 0 : Math.PI / 2),
        p = new Vector3(0, this.plataforma, m.cz);
      if (acostada) {
        q.multiply(ACOSTAR);
        p.y += fo / 2;
        p.sub(_v.set(0, al / 2, 0).applyQuaternion(q));
      }
      return { p, q };
    }
    const l = this.alturas().lugar(cajas[id]!);
    if (!l) return null;
    const q = new Quaternion().setFromAxisAngle(ARRIBA, l.giro).multiply(ACOSTAR);
    return { q, p: new Vector3(l.x, l.y + fo / 2, l.z).sub(_v.set(0, al / 2, 0).applyQuaternion(q)) };
  }
  private alturas(): Alturas {
    const A = new Alturas(this.m);
    for (const c of this.carga) {
      if (c.abajo || !c.dentro || c.fase === "sale") continue;
      const s = c.fase === "vuela" ? c.a : { p: c.malla.position, q: c.malla.quaternion };
      A.suma(s.p, s.q, c.medida);
    }
    return A;
  }
  /** La computadora armada pasa de la mesa a la bandeja, acostada y con el vidrio hacia arriba. Devuelve false si no cabe a la vista. */
  ponerTorre(k: number, t: Torre): boolean {
    const [an, al, fo] = t.medida,
      l = this.alturas().lugar([an, fo, al]);
    return this.sumar(
      "",
      t.grupo,
      t.medida,
      l && { p: new Vector3(l.x, l.y, l.z), q: new Quaternion().setFromAxisAngle(ARRIBA, l.giro) },
      { p: t.p, q: t.q },
      0,
      false,
      { k, propias: t.propias },
    );
  }
  /** Se queda solo con estas computadoras armadas. */
  dejarTorres(K: readonly number[]): void {
    for (const c of this.carga)
      if (c.torre && !K.includes(c.torre.k) && c.fase !== "sale") {
        this.fisica?.quitar(c.clave);
        c.fase = "sale";
        c.t = 0;
      }
  }
  tieneTorre(k: number): boolean {
    return this.carga.some((c) => c.torre?.k === k && c.dentro && c.fase !== "sale");
  }
  /** Añade una caja. `desde` es su sitio en el mundo; sin él aparece ya colocada. Devuelve false si ya no cabe a la vista. */
  poner(id: string, desde?: { p: Vector3; q: Quaternion }, retraso = 0): boolean {
    const a = this.hueco(id);
    if (!a && !desde) return false;
    const malla = new Mesh(this.caja(id), this.carton);
    malla.receiveShadow = true;
    return this.sumar(id, malla, cajas[id]!, a, desde, retraso, esGabinete(id));
  }
  private sumar(
    id: string,
    malla: Object3D,
    medida: readonly [number, number, number],
    a: Sitio | null,
    desde: { p: Vector3; q: Quaternion } | undefined,
    retraso: number,
    abajo: boolean,
    torre?: Carga["torre"],
  ): boolean {
    const c: Carga = {
      clave: this.clave++,
      producto: id,
      malla,
      medida,
      ...(torre ? { torre } : {}),
      fase: desde ? "vuela" : "quieta",
      t: desde ? -retraso / VUELO : 0,
      de: { p: new Vector3(), q: new Quaternion() },
      a: a ?? { p: new Vector3(0, this.m.borde + 0.1, this.m.cz), q: ACOSTAR.clone() },
      dentro: !!a,
      abajo,
    };
    this.grupo.add(malla);
    this.carga.push(c);
    this.sucia = true;
    if (desde) {
      this.grupo.updateMatrixWorld(true);
      _m.copy(this.grupo.matrixWorld).invert();
      c.de.p.copy(desde.p).applyMatrix4(_m);
      c.de.q.setFromRotationMatrix(_m).multiply(desde.q);
      malla.position.copy(c.de.p);
      malla.quaternion.copy(c.de.q);
    } else {
      malla.position.copy(c.a.p);
      malla.quaternion.copy(c.a.q);
      if (this.fisica && !c.abajo) {
        this.fisica.poner(c.clave, formaDe(c), malla.position, malla.quaternion);
        c.fase = "cae";
      }
    }
    return !!a;
  }
  /** Saca una unidad de ese producto (la última que entró). `llevar` recibe su pose en el mundo: la caja sigue por su cuenta. */
  quitar(id: string, llevar?: (p: Pose) => void): boolean {
    for (let i = this.carga.length - 1; i >= 0; i--) {
      const c = this.carga[i]!;
      if (c.producto === id && c.fase !== "sale") {
        this.fisica?.quitar(c.clave);
        if (llevar) {
          c.malla.updateWorldMatrix(true, false);
          const s: Pose = { p: new Vector3(), q: new Quaternion() };
          c.malla.matrixWorld.decompose(s.p, s.q, _w);
          llevar(s);
          this.grupo.remove(c.malla);
          this.carga.splice(i, 1);
          this.sucia = true;
        } else {
          c.fase = "sale";
          c.t = 0;
        }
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
  visibles(id: string): number {
    return this.carga.filter((c) => c.producto === id && c.fase !== "sale" && c.dentro).length;
  }

  paso(dt: number, j: Guia): boolean {
    const g0 = this.giro,
      dif = lim(giro(j.cuerpo, g0), -0.6, 0.6);
    this.giro = this.quieto ? j.cuerpo : j.cuerpo + dif * (1 - hacia(0.09, dt));
    const w = dt > 0 ? giro(g0, this.giro) / dt : 0,
      s = Math.sin(this.giro),
      c = Math.cos(this.giro),
      lx = j.v.x * c - j.v.z * s,
      lz = j.v.x * s + j.v.z * c,
      rap = j.rapidez;
    for (const q of this.patas) {
      const vx = lx + w * q.z,
        vz = lz - w * q.x,
        v = Math.hypot(vx, vz);
      if (v < 0.01) continue;
      const f = q.eje.rotation;
      f.y += giro(f.y, Math.atan2(-vx, -vz)) * (this.quieto ? 1 : hacia(0.055 / Math.max(v, 0.15), dt));
      q.rueda.rotation.x -= ((-Math.sin(f.y) * vx - Math.cos(f.y) * vz) * dt) / RUEDA;
    }
    this.tiembla += rap * dt * 34;
    const y = this.quieto ? 0 : Math.sin(this.tiembla) * Math.sin(this.tiembla * 0.31) * 0.0009 * lim(rap / 2, 0, 1);
    this.grupo.position.set(j.p.x, y, j.p.z);
    this.grupo.rotation.y = this.giro;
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
        q.t = Math.min(1, q.t + dt / VUELO);
        vivo = true;
        if (q.t <= 0) continue;
        const e = entraSale(q.t);
        if (q.abajo) {
          /* entra por delante, a la altura de la plataforma */ const k = suave(0.45, 1, q.t);
          _v.copy(q.a.p);
          _v.z = mezcla(this.m.cz - this.m.bz - 0.55 + (q.a.p.z - this.m.cz), q.a.p.z, k);
          _v.y = q.a.p.y + 0.02 * (1 - k);
          o.position.lerpVectors(q.de.p, _v, suave(0, 0.62, q.t));
          o.quaternion.slerpQuaternions(q.de.q, q.a.q, suave(0, 0.55, q.t));
        } else {
          _v.copy(q.a.p);
          _v.y += 0.07;
          o.position.lerpVectors(q.de.p, _v, e);
          o.position.y += Math.sin(Math.PI * e) * 0.16;
          o.quaternion.slerpQuaternions(q.de.q, q.a.q, suave(0, 0.85, q.t));
        }
        if (!q.dentro) o.scale.setScalar(Math.max(0.001, 1 - suave(0.45, 1, q.t)));
        if (q.t < 1) continue;
        if (!q.dentro) {
          q.fase = "sale";
          q.t = 1;
        } else if (q.abajo) {
          q.fase = "quieta";
          q.t = 0;
          o.position.copy(q.a.p);
          o.quaternion.copy(q.a.q);
          this.alCaer?.(0.8);
        } else if (this.fisica) {
          this.fisica.poner(q.clave, formaDe(q), o.position, o.quaternion, new Vector3(0, -0.4, 0));
          q.fase = "cae";
        } else {
          q.fase = "quieta";
          q.t = 0;
        }
      } else if (q.fase === "quieta") {
        if (o.position.y > q.a.p.y) {
          o.position.y = Math.max(q.a.p.y, o.position.y - (q.t += dt * 4) * dt);
          if (o.position.y === q.a.p.y && q.t > 0.3) this.alCaer?.(0.5);
          vivo = true;
        }
      } else if (q.fase === "sale") {
        q.t = Math.min(1, q.t + dt / 0.24);
        o.scale.setScalar(Math.max(0.001, 1 - entraSale(q.t)) * (q.dentro ? 1 : 0) + 0.0001);
        vivo = true;
        if (q.t >= 1) {
          this.grupo.remove(o);
          for (const g of q.torre?.propias ?? []) g.dispose();
        }
      }
    }
    if (this.carga.some((q) => q.fase === "sale" && q.t >= 1))
      this.carga = this.carga.filter((q) => q.fase !== "sale" || q.t < 1);
    if (this.fisica && dt > 0) {
      this.fisica.mover(dt, this.ac.x * c - this.ac.z * s, this.ac.x * s + this.ac.z * c, w, alfa);
      if (this.fisica.golpe > 0.35) this.alCaer?.(lim(this.fisica.golpe / 2.5, 0.12, 1));
      if (this.fisica.despierto) vivo = true;
      for (const q of this.carga)
        if (q.fase === "cae" && this.fisica.leer(q.clave, _p)) {
          q.malla.position.copy(_p.p);
          q.malla.quaternion.copy(_p.q);
        }
    }
    _v.set(j.p.x, this.giro, j.p.z);
    if (vivo || this.sucia || _v.distanceToSquared(this.ultimo) > 1e-7) {
      this.ultimo.copy(_v);
      this.sucia = false;
      return true;
    }
    return false;
  }
  /** Parado donde lo dejaron, su sombra es una más de la sala; al empujarlo la lleva consigo. */
  fijar(si: boolean): void {
    // el vidrio de una computadora armada va en otra capa y deja pasar el sol
    this.grupo.traverse((o) => (o.castShadow = si && (o.layers.mask & 1) === 1));
  }
  /** Dónde van las manos ahora mismo: derecha e izquierda, sobre el manillar. */
  asas(): readonly [Manija, Manija] {
    this.grupo.updateMatrix();
    this.manijas.forEach((h, i) => {
      const l = i ? -1 : 1;
      h.p.set(l * 0.15, this.mano[0], this.mano[1]).applyMatrix4(this.grupo.matrix);
      h.d.set(-l, 0, 0).transformDirection(this.grupo.matrix);
    });
    return this.manijas;
  }
  destruir(): void {
    for (const m of this.materiales) m.dispose();
    this.fisica?.destruir();
    this.fisica = null;
  }
}
