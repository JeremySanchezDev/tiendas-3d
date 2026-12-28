import type { BufferGeometry, Vector3 } from "three";
import { lim, mezcla } from "./suave";

/** Alto de cada rebanada del tronco. */
const PASO = 0.04;
/**
 * El bulto del tronco, ropa incluida, medido en la malla de cada persona: con él ningún brazo se mete en el cuerpo, tenga la talla que tenga.
 * Va en rebanadas; cada una es un óvalo con distinto fondo por delante (−z) y por detrás.
 */
export class Contorno {
  private readonly y0: number;
  private readonly n: number;
  private readonly ancho: Float32Array;
  private readonly delante: Float32Array;
  private readonly detras: Float32Array;
  constructor(geo: BufferGeometry, tronco: ReadonlySet<number>, y0: number, y1: number) {
    const P = geo.getAttribute("position"),
      J = geo.getAttribute("skinIndex"),
      W = geo.getAttribute("skinWeight");
    this.y0 = y0;
    this.n = Math.max(2, Math.ceil((y1 - y0) / PASO) + 1);
    const caja = (): number[][] => Array.from({ length: this.n }, () => []),
      X = caja(),
      A = caja(),
      B = caja();
    for (let i = 0; i < P.count; i++) {
      const k = Math.round((P.getY(i) - y0) / PASO);
      if (k < 0 || k >= this.n) continue;
      let w = 0;
      for (let j = 0; j < 4; j++) if (tronco.has(J.getComponent(i, j))) w += W.getComponent(i, j);
      if (w < 0.75) continue;
      const z = P.getZ(i);
      X[k]!.push(Math.abs(P.getX(i)));
      (z < 0 ? A : B)[k]!.push(Math.abs(z));
    }
    // casi el máximo: un pliegue suelto o el fotocheck no cuentan
    const casi = (L: number[][], falta: number): Float32Array => {
      const r = Float32Array.from(L, (q) => (q.length ? q.sort((a, b) => a - b)[Math.floor(q.length * 0.97)]! : 0));
      for (let i = 0; i < r.length; i++) if (!r[i]) r[i] = r[i - 1] || falta;
      return r;
    };
    this.ancho = casi(X, 0.15);
    this.delante = casi(A, 0.11);
    this.detras = casi(B, 0.11);
  }
  private en(L: Float32Array, y: number): number {
    const u = lim((y - this.y0) / PASO, 0, this.n - 1.001),
      i = Math.floor(u);
    return mezcla(L[i]!, L[i + 1]!, u - i);
  }
  /** Hasta dónde llega el cuerpo por delante a esa altura (positivo hacia delante). */
  frente(y: number): number {
    return this.en(this.delante, y);
  }
  /** Medio ancho del cuerpo a esa altura. */
  costado(y: number): number {
    return this.en(this.ancho, y);
  }
  /** Si el punto queda a menos de `r` del cuerpo, lo saca por el camino más corto. Devuelve si lo movió. */
  sacar(p: Vector3, r: number): boolean {
    const alto = this.y0 + (this.n - 1) * PASO;
    if (p.y < this.y0 - 0.02 || p.y > alto) return false;
    const a = this.en(this.ancho, p.y) + r,
      b = this.en(p.z < 0 ? this.delante : this.detras, p.y) + r,
      // óvalo algo cuadrado, como un tronco
      e = ((Math.abs(p.x) / a) ** 2.5 + (Math.abs(p.z) / b) ** 2.5) ** 0.4;
    if (e >= 1) return false;
    if (e < 1e-3) {
      p.z = -b;
      return true;
    }
    p.x /= e;
    p.z /= e;
    return true;
  }
}
