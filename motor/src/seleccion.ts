import { type Box3, type BufferGeometry, Matrix4, Ray, Sphere, Vector3 } from "three";
interface Blanco {
  id: number;
  geo: BufferGeometry;
  caja: Box3;
  inv: Matrix4;
  bola: Sphere;
  activo: boolean;
}
export interface Acierto {
  id: number;
  t: number;
  /** true si el rayo toca la malla; false si solo pasa por su caja */ exacto: boolean;
}
const _r = new Ray(),
  _p = new Vector3(),
  _a = new Vector3(),
  _b = new Vector3(),
  _c = new Vector3(),
  _e = new Vector3();

/** Qué objeto hay bajo el puntero: primero su esfera, después su caja y al final sus triángulos (con la malla más simple). */
export class Selector {
  private readonly L = new Map<number, Blanco>();
  pon(id: number, geo: BufferGeometry, m: Matrix4): void {
    const caja = geo.boundingBox!;
    this.L.set(id, {
      id,
      geo,
      caja,
      inv: m.clone().invert(),
      bola: geo.boundingSphere!.clone().applyMatrix4(m),
      activo: true,
    });
  }
  activar(id: number, si: boolean): void {
    const b = this.L.get(id);
    if (b) b.activo = si;
  }
  /** margen: metros de más alrededor de cada caja, para que el dedo acierte con plantas finas. */
  lanza(rayo: Ray, margen = 0, max = 40): Acierto | null {
    let fino: Acierto | null = null,
      laxo: Acierto | null = null,
      mejor = Infinity;
    for (const b of this.L.values()) {
      if (!b.activo || rayo.distanceSqToPoint(b.bola.center) > (b.bola.radius + margen) ** 2) continue;
      _r.copy(rayo).applyMatrix4(b.inv);
      const e = _r.direction.length();
      _r.direction.divideScalar(e);
      const t0 = caja(_r, b.caja, margen);
      if (t0 === null || t0 / e > max || (fino && t0 / e > fino.t)) continue;
      const t1 = triangulos(_r, b.geo);
      if (t1 !== null && t1 / e < max && (!fino || t1 / e < fino.t)) fino = { id: b.id, t: t1 / e, exacto: true };
      // si el rayo se cuela entre las hojas, gana la planta cuyo eje queda más cerca
      b.caja.getCenter(_p);
      const lado = Math.sqrt(_r.distanceSqToPoint(_p)) + (t0 / e) * 0.15;
      if (lado < mejor) {
        mejor = lado;
        laxo = { id: b.id, t: t0 / e, exacto: false };
      }
    }
    return fino ?? laxo;
  }
}
function caja(r: Ray, b: Box3, g: number): number | null {
  let a = -Infinity,
    z = Infinity;
  for (const k of ["x", "y", "z"] as const) {
    const i = 1 / r.direction[k],
      p = (b.min[k] - g - r.origin[k]) * i,
      q = (b.max[k] + g - r.origin[k]) * i;
    a = Math.max(a, Math.min(p, q));
    z = Math.min(z, Math.max(p, q));
  }
  return z < Math.max(a, 0) ? null : Math.max(a, 0);
}
function triangulos(r: Ray, g: BufferGeometry): number | null {
  const P = g.attributes.position!,
    I = g.index!;
  let m = Infinity;
  for (let i = 0; i < I.count; i += 3) {
    _a.fromBufferAttribute(P, I.getX(i));
    _b.fromBufferAttribute(P, I.getX(i + 1));
    _c.fromBufferAttribute(P, I.getX(i + 2));
    if (r.intersectTriangle(_a, _b, _c, false, _e)) m = Math.min(m, _e.distanceTo(r.origin));
  }
  return m === Infinity ? null : m;
}
