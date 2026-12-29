import { Box3, type Mesh, type Object3D, type Ray, Vector3 } from "three";
import type { Linea } from "./dinero";
import { entraSale, lim, mezcla } from "./suave";

/** Dónde se apoyan los productos: la fila del cliente y la de los que ya pasaron, del lado de quien cobra. */
export interface Tablero {
  x0: number;
  x1: number;
  y: number;
  cliente: number;
  pasado: number;
  /** son cajas: van derechas, con este aire entre una y otra, y la que no entra no se saca */ entre?: number;
}
interface Pieza {
  id: string;
  m: Mesh;
  de: Vector3;
  a: Vector3;
  /** 0 a 1 en el salto; menos de 0: espera su turno */ t: number;
  escala0: number;
  escala: number;
  pasada: boolean;
  seVa: boolean;
}
const DURA = 0.42,
  GUARDA = 0.75,
  _c = new Vector3(),
  _p = new Vector3(),
  _b = new Box3();

/** Lo que el cliente deja sobre el mostrador. Se toca para pasarlo por el lector, y al pagar se lo lleva. */
export class Mostrador {
  private L: Pieza[] = [];
  /** cambia lo que se ve: hay que rehacer su sombra */ private sucio = false;
  quieto = false;
  constructor(
    private readonly casa: Object3D,
    private readonly tablero: Tablero,
    private readonly crea: (id: string, i: number) => Mesh | null,
  ) {}
  /** Cuánto ocupa a lo ancho: una caja, todo su ancho. Las hojas pueden rozarse; las macetas no. */
  private ancho(m: Mesh): number {
    const g = m.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const b = g.boundingBox as Box3;
    return this.tablero.entre ? b.max.x - b.min.x + this.tablero.entre : lim((b.max.x - b.min.x) * 0.72, 0.16, 0.4);
  }
  poner(lineas: readonly Linea[]): void {
    this.vaciar();
    const T = this.tablero;
    let queda = T.entre ? T.x1 - T.x0 : Infinity;
    for (const { id, n } of lineas)
      for (let i = 0; i < n; i++) {
        const m = this.crea(id, i);
        if (!m) continue;
        queda -= this.ancho(m);
        if (queda < -1e-6) return this.reparte();
        m.castShadow = m.receiveShadow = true;
        this.casa.add(m);
        this.L.push({
          id,
          m,
          de: new Vector3(),
          a: new Vector3(),
          t: this.quieto ? 1 : -0.35 * this.L.length,
          escala0: 0.01,
          escala: 1,
          pasada: false,
          seVa: false,
        });
      }
    this.reparte();
  }
  /** En fila y centradas. */
  private reparte(): void {
    const T = this.tablero,
      W = this.L.map((q) => this.ancho(q.m)),
      total = W.reduce((a, b) => a + b, 0),
      k = Math.min(1, (T.x1 - T.x0) / (total || 1));
    let x = (T.x0 + T.x1) / 2 - (total * k) / 2;
    this.L.forEach((q, i) => {
      x += (W[i]! * k) / 2;
      q.a.set(x, T.y, T.cliente + (i % 2 ? -0.04 : 0.04));
      q.de.copy(q.a).add(_c.set(0, 0.18, -0.34)); // sale de las manos del cliente
      q.m.rotation.y = T.entre ? (i % 2 ? 0.05 : -0.04) : i * 2.1;
      this.pon(q);
      x += (W[i]! * k) / 2;
    });
    this.sucio = true;
  }
  /** Pone del lado de quien cobra tantos como haya en la cuenta. */
  pasados(cuenta: readonly Linea[]): void {
    const van = new Map(cuenta.map((l) => [l.id, l.n]));
    for (const q of this.L) {
      if (q.seVa) continue;
      const n = van.get(q.id) ?? 0,
        si = n > 0;
      van.set(q.id, n - 1);
      if (si !== q.pasada) {
        q.pasada = si;
        this.mueve(q, q.a.x, this.tablero.y, si ? this.tablero.pasado : this.tablero.cliente, 1);
      }
    }
  }
  /** El cliente recoge todo y lo guarda en su bolsa, detrás del borde: desde aquí ya no se ve. */
  entregar(): void {
    const { x0, x1, y, cliente } = this.tablero;
    for (const q of this.L) {
      q.seVa = true;
      this.mueve(q, mezcla(q.a.x, (x0 + x1) / 2, 0.55), y - 0.52, cliente - 0.5, 0.6);
    }
  }
  private mueve(q: Pieza, x: number, y: number, z: number, escala: number): void {
    q.de.copy(q.m.position);
    q.a.set(x, y, z);
    q.escala0 = q.m.scale.x;
    q.escala = escala;
    q.t = this.quieto ? 1 : 0;
    this.pon(q);
  }
  private pon(q: Pieza): void {
    const k = entraSale(lim(q.t, 0, 1));
    q.m.visible = q.t >= 0 && !(q.seVa && q.t >= 1);
    q.m.position.lerpVectors(q.de, q.a, k);
    q.m.position.y += Math.sin(Math.PI * k) * (q.seVa ? 0.34 : 0.11);
    q.m.scale.setScalar(Math.max(0.001, mezcla(q.escala0, q.escala, k)));
    this.sucio = true;
  }
  /** Devuelve si algo se movió. */
  paso(dt: number): boolean {
    for (const q of this.L)
      if (q.t < 1) {
        q.t = Math.min(1, q.t + dt / (q.seVa ? GUARDA : DURA));
        this.pon(q);
      }
    if (this.L.length && this.L.every((q) => q.seVa && q.t >= 1)) this.vaciar();
    const s = this.sucio;
    this.sucio = false;
    return s;
  }
  /** El producto sin pasar que está bajo el rayo. */
  bajo(r: Ray, tactil = false): string | null {
    let mejor: string | null = null,
      menos = Infinity;
    for (const q of this.L) {
      if (q.pasada || q.seVa || q.t < 0) continue;
      const b = q.m.geometry.boundingBox!,
        alto = b.max.y - b.min.y;
      if (this.tablero.entre) {
        _b.copy(b)
          .translate(q.m.position)
          .expandByScalar(tactil ? 0.025 : 0.006);
        const d = r.intersectBox(_b, _p) ? _p.distanceTo(r.origin) : Infinity;
        if (d < menos) {
          menos = d;
          mejor = q.id;
        }
        continue;
      }
      // tres esferas a lo alto se ajustan mejor a una planta que su caja
      for (const h of [0.18, 0.5, 0.82]) {
        _c.copy(q.m.position).setY(q.m.position.y + alto * h);
        const radio = Math.max(alto * 0.22, (b.max.x - b.min.x) * 0.34) + (tactil ? 0.05 : 0.015),
          d = r.closestPointToPoint(_c, _p).distanceTo(_c);
        if (d < radio && _p.distanceTo(r.origin) + d < menos) {
          menos = _p.distanceTo(r.origin) + d;
          mejor = q.id;
        }
      }
    }
    return mejor;
  }
  vaciar(): void {
    for (const q of this.L) q.m.removeFromParent();
    if (this.L.length) this.sucio = true;
    this.L = [];
  }
}
