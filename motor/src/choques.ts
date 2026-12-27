/** Choques del visitante en planta: un círculo contra rectángulos y círculos. Exacto y sin dependencias, para poder probarlo a fondo. */
export type Obstaculo =
  { t: "r"; x: number; z: number; mx: number; mz: number } | { t: "c"; x: number; z: number; r: number };
export interface Limites {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}
export interface Punto {
  x: number;
  z: number;
}

export const rect = (x: number, z: number, ancho: number, fondo: number): Obstaculo => ({
  t: "r",
  x,
  z,
  mx: ancho / 2,
  mz: fondo / 2,
});
export const circ = (x: number, z: number, r: number): Obstaculo => ({ t: "c", x, z, r });

/** Distancia con signo del punto al borde del obstáculo (negativa si está dentro). Se llama miles de veces por camino: sqrt y no hypot, que es varias veces más lenta. */
export function distancia(o: Obstaculo, x: number, z: number): number {
  const dx = x - o.x,
    dz = z - o.z;
  if (o.t === "c") return Math.sqrt(dx * dx + dz * dz) - o.r;
  const qx = Math.abs(dx) - o.mx,
    qz = Math.abs(dz) - o.mz;
  return qx > 0 && qz > 0 ? Math.sqrt(qx * qx + qz * qz) : Math.max(qx, qz);
}

/** ¿Pasa el tramo que sale de a y avanza (dx, dz) a menos de r del obstáculo? */
function roza(o: Obstaculo, a: Punto, dx: number, dz: number, r: number): boolean {
  const L = dx * dx + dz * dz,
    // cuánto se acerca el tramo a un punto, al cuadrado
    aPunto = (x: number, z: number): number => {
      const t = L ? Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / L)) : 0,
        u = a.x + dx * t - x,
        w = a.z + dz * t - z;
      return u * u + w * w;
    };
  if (o.t === "c") return aPunto(o.x, o.z) < (r + o.r) ** 2;
  if (distancia(o, a.x, a.z) < r || distancia(o, a.x + dx, a.z + dz) < r) return true;
  // lo atraviesa: el trozo de tramo que cae entre sus lados, en cada eje
  let t0 = 0,
    t1 = 1;
  for (const [p, d, m] of [
    [a.x - o.x, dx, o.mx],
    [a.z - o.z, dz, o.mz],
  ] as const) {
    if (!d) {
      if (Math.abs(p) > m) t1 = -1;
      continue;
    }
    const u = (-m - p) / d,
      w = (m - p) / d;
    t0 = Math.max(t0, Math.min(u, w));
    t1 = Math.min(t1, Math.max(u, w));
  }
  if (t0 <= t1) return true;
  // si no lo toca, lo más cercano está en una esquina
  for (const x of [o.x - o.mx, o.x + o.mx])
    for (const z of [o.z - o.mz, o.z + o.mz]) if (aPunto(x, z) < r * r) return true;
  return false;
}

/** Normal hacia fuera en el punto más cercano del borde. */
function normal(o: Obstaculo, x: number, z: number, sal: Punto): void {
  const dx = x - o.x,
    dz = z - o.z;
  if (o.t === "c") {
    const d = Math.hypot(dx, dz);
    sal.x = d > 1e-9 ? dx / d : 1;
    sal.z = d > 1e-9 ? dz / d : 0;
    return;
  }
  const qx = Math.abs(dx) - o.mx,
    qz = Math.abs(dz) - o.mz,
    sx = dx < 0 ? -1 : 1,
    sz = dz < 0 ? -1 : 1;
  if (qx > 0 && qz > 0) {
    const d = Math.hypot(qx, qz);
    sal.x = (sx * qx) / d;
    sal.z = (sz * qz) / d;
  } else if (qx > qz) {
    sal.x = sx;
    sal.z = 0;
  } else {
    sal.x = 0;
    sal.z = sz;
  }
}

export class Suelo {
  constructor(
    readonly lim: Limites,
    readonly obs: readonly Obstaculo[],
    readonly radio: number,
  ) {}

  /** Holgura del círculo en ese punto: negativa si choca. */
  holgura(x: number, z: number, r = this.radio): number {
    const l = this.lim;
    let d = Math.min(x - l.x0, l.x1 - x, z - l.z0, l.z1 - z) - r;
    for (const o of this.obs) {
      const q = distancia(o, x, z) - r;
      if (q < d) d = q;
    }
    return d;
  }
  libre(x: number, z: number, r = this.radio): boolean {
    return this.holgura(x, z, r) >= -1e-6;
  }
  /** ¿Cabe el círculo por todo el tramo de a a b y le sobra m a cada lado? Exacto: mide contra cada obstáculo, no a saltos. */
  despejado(a: Punto, b: Punto, m = 0): boolean {
    const l = this.lim,
      r = this.radio + m - 1e-9,
      x0 = Math.min(a.x, b.x) - r,
      x1 = Math.max(a.x, b.x) + r,
      z0 = Math.min(a.z, b.z) - r,
      z1 = Math.max(a.z, b.z) + r;
    if (x0 < l.x0 || x1 > l.x1 || z0 < l.z0 || z1 > l.z1) return false;
    for (const o of this.obs) {
      const mx = o.t === "c" ? o.r : o.mx,
        mz = o.t === "c" ? o.r : o.mz;
      if (o.x + mx < x0 || o.x - mx > x1 || o.z + mz < z0 || o.z - mz > z1) continue; // ni de cerca
      if (roza(o, a, b.x - a.x, b.z - a.z, r)) return false;
    }
    return true;
  }

  /** Mueve p por v·dt deslizando sobre lo que toque. Nunca termina dentro de un obstáculo. Devuelve si hubo contacto. */
  mover(p: Punto, v: Punto, dt: number): boolean {
    const largo = Math.hypot(v.x, v.z) * dt,
      n = Math.max(1, Math.ceil(largo / (this.radio * 0.4)));
    let toca = false;
    const nor = { x: 0, z: 0 },
      l = this.lim,
      r = this.radio;
    for (let k = 0; k < n; k++) {
      const ax = p.x,
        az = p.z;
      p.x += (v.x * dt) / n;
      p.z += (v.z * dt) / n;
      for (let i = 0; i < 8; i++) {
        let peor = -1e-7,
          ox = 0,
          oz = 0;
        const ve = (d: number, nx: number, nz: number): void => {
          if (d < peor) {
            peor = d;
            ox = nx;
            oz = nz;
          }
        };
        ve(p.x - l.x0 - r, 1, 0);
        ve(l.x1 - p.x - r, -1, 0);
        ve(p.z - l.z0 - r, 0, 1);
        ve(l.z1 - p.z - r, 0, -1);
        for (const o of this.obs) {
          const d = distancia(o, p.x, p.z) - r;
          if (d < peor) {
            normal(o, p.x, p.z, nor);
            ve(d, nor.x, nor.z);
          }
        }
        if (peor >= -1e-7) break;
        toca = true;
        p.x -= ox * (peor - 1e-5);
        p.z -= oz * (peor - 1e-5);
        const e = v.x * ox + v.z * oz;
        if (e < 0) {
          v.x -= e * ox;
          v.z -= e * oz;
        }
      }
      if (this.holgura(p.x, p.z) < -1e-4) {
        p.x = ax;
        p.z = az;
        v.x = v.z = 0;
        return true;
      } // rincón imposible: se queda donde estaba
    }
    return toca;
  }
}
