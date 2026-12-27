import type { Punto, Suelo } from "./choques";
import { largo, type Rejilla } from "./ruta";
import { giro, hacia, lim, suave } from "./suave";

/** Lo que hay que esquivar: quien visita con su carro, u otra persona. */
export interface Estorbo {
  x: number;
  z: number;
  vx: number;
  vz: number;
  r: number;
}
/** Radio de alguien de pie, sin carro. */
export const CUERPO = 0.28;
const AIRE = 0.1,
  PRISA = 2.5,
  ANTES = 1.6;

/** Cuánto empuja un estorbo a alguien que está en p y se mueve a v: se aparta si ya lo tiene encima y también si va a tenerlo dentro de un momento. */
export function apartarse(p: Punto, v: Punto, e: Estorbo, sal: Punto): void {
  const dx = p.x - e.x,
    dz = p.z - e.z,
    wx = v.x - e.vx,
    wz = v.z - e.vz,
    R = e.r + CUERPO + AIRE,
    w2 = wx * wx + wz * wz,
    d = Math.hypot(dx, dz);
  sal.x = sal.z = 0;
  if (d < R) {
    const k = (R - d) * 7;
    if (d > 1e-4) {
      sal.x = (dx / d) * k;
      sal.z = (dz / d) * k;
    } else sal.x = k;
  }
  if (w2 < 0.02) return;
  const t = lim(-(dx * wx + dz * wz) / w2, 0, ANTES);
  if (t <= 0) return;
  let cx = dx + wx * t,
    cz = dz + wz * t,
    c = Math.hypot(cx, cz);
  if (c >= R) return;
  // si viene de frente, se hace a un lado: siempre al mismo respecto a su marcha, para no dudar
  if (c < 0.06) {
    const l = Math.hypot(e.vx, e.vz) > 0.1 ? [-e.vz, e.vx] : [-v.z, v.x],
      n = Math.hypot(l[0]!, l[1]!) || 1,
      s = l[0]! * dx + l[1]! * dz < 0 ? -1 : 1;
    cx = (l[0]! / n) * s * 0.06;
    cz = (l[1]! / n) * s * 0.06;
    c = 0.06;
  }
  const k = ((R - c) / R) * (1 - t / (ANTES + 0.3)) * (2.2 + 0.5 * Math.sqrt(w2));
  sal.x += (cx / c) * k;
  sal.z += (cz / c) * k;
}

/** Alguien que camina solo por la sala. Sigue su ruta, cede el paso y nunca atraviesa un mueble. */
export class Andante {
  readonly p: Punto;
  readonly v: Punto = { x: 0, z: 0 };
  giro: number;
  /** hacia dónde se vuelve cuando está parado */ frente: number;
  private w = 0;
  private camino: Punto[] = [];
  private atasco = 0;
  private queda = 0;
  /** true mientras otro lo está empujando */ cede = false;
  constructor(
    private readonly suelo: Suelo,
    private readonly rejilla: Rejilla,
    x: number,
    z: number,
    g: number,
    public andar = 1.02,
  ) {
    this.p = { x, z };
    this.giro = this.frente = g;
  }
  get andando(): boolean {
    return this.camino.length > 0;
  }
  get rapidez(): number {
    return Math.hypot(this.v.x, this.v.z);
  }
  get meta(): Punto | null {
    return this.camino.at(-1) ?? null;
  }
  ir(b: Punto, frente?: number): void {
    this.camino = this.rejilla.ruta(this.p, b);
    if (frente !== undefined) this.frente = frente;
    this.atasco = 0;
    this.queda = Infinity;
  }
  parar(): void {
    this.camino = [];
  }
  poner(x: number, z: number, g: number): void {
    this.p.x = x;
    this.p.z = z;
    this.giro = this.frente = g;
    this.v.x = this.v.z = this.w = 0;
    this.camino = [];
  }

  /** Avanza. Devuelve true el cuadro en que llega (o cuando desiste porque no hay por dónde pasar). */
  paso(dt: number, estorbos: readonly Estorbo[]): boolean {
    const { p, v } = this;
    let ux = 0,
      uz = 0,
      llego = false;
    if (this.camino.length) {
      while (this.camino.length > 1 && Math.hypot(this.camino[0]!.x - p.x, this.camino[0]!.z - p.z) < 0.22)
        this.camino.shift();
      const q = this.camino[0]!,
        dx = q.x - p.x,
        dz = q.z - p.z,
        d = Math.hypot(dx, dz),
        resta = largo(p, this.camino);
      if (resta < 0.04) {
        this.camino = [];
        llego = true;
      } else {
        const tuerce = Math.abs(giro(this.giro, Math.atan2(-dx, -dz))),
          s = Math.min(this.andar, 0.12 + resta * 1.5) * (1 - 0.86 * suave(0.5, 1.7, tuerce));
        ux = (dx / d) * s;
        uz = (dz / d) * s;
      }
      if (resta < this.queda - 0.03) {
        this.queda = resta;
        this.atasco = 0;
      } else if ((this.atasco += dt) > 3.2) {
        this.camino = [];
        llego = true;
      }
    }
    this.cede = false;
    let ex = 0,
      ez = 0;
    for (const e of estorbos) {
      apartarse(p, v, e, _s);
      ex += _s.x;
      ez += _s.z;
    }
    const e = Math.hypot(ex, ez);
    if (e > 0.02) {
      this.cede = e > 0.15;
      ux += ex;
      uz += ez;
    }
    const u = Math.hypot(ux, uz);
    if (u > PRISA) {
      ux *= PRISA / u;
      uz *= PRISA / u;
    }
    const k = hacia(e > 0.3 ? 0.09 : 0.16, dt);
    v.x += (ux - v.x) * k;
    v.z += (uz - v.z) * k;
    if (!this.camino.length && e <= 0.02 && this.rapidez < 0.015) v.x = v.z = 0;
    if (v.x || v.z) this.suelo.mover(p, v, dt);
    // el cuerpo mira hacia donde camina; si solo lo apartan, da pasos de lado sin darse la vuelta
    const rumbo =
        this.camino.length && this.rapidez > 0.12
          ? Math.atan2(-this.camino[0]!.x + p.x, -this.camino[0]!.z + p.z)
          : this.camino.length
            ? this.giro
            : this.frente,
      falta = giro(this.giro, rumbo),
      w = 6.5;
    this.w += (falta * w * w - this.w * 2 * w) * Math.min(dt, 0.03);
    this.w = lim(this.w, -3.3, 3.3);
    this.giro += this.w * dt;
    if (this.giro > Math.PI) this.giro -= 2 * Math.PI;
    else if (this.giro < -Math.PI) this.giro += 2 * Math.PI;
    return llego;
  }
  /** Lo saca de un círculo de radio R. Si un mueble se lo impide, resbala a lo largo de él. Devuelve cuánto quedó dentro. */
  sacar(x: number, z: number, R: number): number {
    const p = this.p;
    for (let k = 0; k < 3; k++) {
      const dx = p.x - x,
        dz = p.z - z,
        d = Math.hypot(dx, dz),
        f = R - d;
      if (f <= 0.001) return 0;
      const nx = d > 1e-4 ? dx / d : 1,
        nz = d > 1e-4 ? dz / d : 0,
        x0 = p.x,
        z0 = p.z;
      _s.x = nx * f;
      _s.z = nz * f;
      this.suelo.mover(p, _s, 1);
      if (Math.hypot(p.x - x0, p.z - z0) > f * 0.4) continue;
      const l =
        this.suelo.holgura(p.x - nz * 0.25, p.z + nx * 0.25) >= this.suelo.holgura(p.x + nz * 0.25, p.z - nx * 0.25)
          ? 1
          : -1;
      _s.x = -nz * l * f;
      _s.z = nx * l * f;
      this.suelo.mover(p, _s, 1);
    }
    return Math.max(0, R - Math.hypot(p.x - x, p.z - z));
  }
}
const _s: Punto = { x: 0, z: 0 };
