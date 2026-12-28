import type { Punto, Suelo } from "./choques";

/** Rutas a pie: A* sobre una rejilla fina y después se tensa la cuerda para que el camino salga natural. */
export class Rejilla {
  readonly nx: number;
  readonly nz: number;
  private abierta: Uint8Array;
  constructor(
    readonly suelo: Suelo,
    readonly paso = 0.2,
    readonly margen = 0.04,
  ) {
    const l = suelo.lim;
    this.nx = Math.floor((l.x1 - l.x0) / paso) + 1;
    this.nz = Math.floor((l.z1 - l.z0) / paso) + 1;
    this.abierta = new Uint8Array(this.nx * this.nz);
    for (let j = 0; j < this.nz; j++)
      for (let i = 0; i < this.nx; i++)
        this.abierta[j * this.nx + i] = suelo.holgura(l.x0 + i * paso, l.z0 + j * paso) >= margen ? 1 : 0;
  }
  /** Casillas por las que se puede pasar. */
  get abiertas(): number {
    let n = 0;
    for (const a of this.abierta) n += a;
    return n;
  }
  /** Cambió algo a menos de `r` de ahí: se vuelve a medir solo ese trozo. */
  rehacer(p: Punto, r: number): void {
    const l = this.suelo.lim,
      i0 = Math.max(0, Math.floor((p.x - r - l.x0) / this.paso)),
      i1 = Math.min(this.nx - 1, Math.ceil((p.x + r - l.x0) / this.paso)),
      j0 = Math.max(0, Math.floor((p.z - r - l.z0) / this.paso)),
      j1 = Math.min(this.nz - 1, Math.ceil((p.z + r - l.z0) / this.paso));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++)
        this.abierta[j * this.nx + i] = this.suelo.holgura(this.x(i), this.z(j)) >= this.margen ? 1 : 0;
  }
  /** Cuántas casillas se alcanzan caminando desde ahí. */
  alcanza(p: Punto): number {
    const { nx, nz, abierta } = this,
      ini = this.cercana(p.x, p.z);
    if (ini < 0) return 0;
    const ya = new Uint8Array(nx * nz),
      cola = [ini];
    ya[ini] = 1;
    let n = 0;
    while (cola.length) {
      const k = cola.pop()!,
        i = k % nx;
      n++;
      for (const q of [i ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx])
        if (q >= 0 && q < ya.length && abierta[q] && !ya[q]) {
          ya[q] = 1;
          cola.push(q);
        }
    }
    return n;
  }
  private x(i: number): number {
    return this.suelo.lim.x0 + i * this.paso;
  }
  private z(j: number): number {
    return this.suelo.lim.z0 + j * this.paso;
  }

  /** Celda abierta más cercana a un punto cualquiera (también dentro de un mueble). */
  cercana(x: number, z: number): number {
    let mejor = -1,
      d = Infinity;
    for (let k = 0; k < this.abierta.length; k++)
      if (this.abierta[k]) {
        const q = (this.x(k % this.nx) - x) ** 2 + (this.z(Math.floor(k / this.nx)) - z) ** 2;
        if (q < d) {
          d = q;
          mejor = k;
        }
      }
    return mejor;
  }
  punto(k: number): Punto {
    return { x: this.x(k % this.nx), z: this.z(Math.floor(k / this.nx)) };
  }

  /** ¿Cabe el visitante caminando en línea recta de a a b? */
  recta(a: Punto, b: Punto, m = 0.004): boolean {
    return this.suelo.despejado(a, b, m);
  }

  /** Camino de a hasta b (o hasta lo más cerca que se pueda). Vacío si ya está allí. */
  ruta(a: Punto, b: Punto): Punto[] {
    const fin = this.suelo.holgura(b.x, b.z) >= 0.004 ? { ...b } : this.punto(this.cercana(b.x, b.z));
    if (Math.hypot(fin.x - a.x, fin.z - a.z) < 0.02) return [];
    if (this.recta(a, fin)) return [fin];
    const s = this.cercana(a.x, a.z),
      g = this.cercana(fin.x, fin.z),
      { nx, nz, abierta } = this,
      N = nx * nz;
    const coste = new Float32Array(N).fill(Infinity),
      de = new Int32Array(N).fill(-1),
      lista = new Uint8Array(N),
      gx = g % nx,
      gz = Math.floor(g / nx);
    const h = (k: number): number => {
      const dx = Math.abs((k % nx) - gx),
        dz = Math.abs(Math.floor(k / nx) - gz);
      return Math.max(dx, dz) + 0.4142 * Math.min(dx, dz);
    };
    const mon: number[] = [],
      pri: number[] = []; // montículo binario
    const mete = (k: number, p: number): void => {
      let i = mon.length;
      mon.push(k);
      pri.push(p);
      while (i > 0) {
        const q = (i - 1) >> 1;
        if (pri[q]! <= p) break;
        mon[i] = mon[q]!;
        pri[i] = pri[q]!;
        i = q;
      }
      mon[i] = k;
      pri[i] = p;
    };
    const saca = (): number => {
      const r = mon[0]!,
        k = mon.pop()!,
        p = pri.pop()!;
      if (mon.length) {
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= mon.length) break;
          if (c + 1 < mon.length && pri[c + 1]! < pri[c]!) c++;
          if (pri[c]! >= p) break;
          mon[i] = mon[c]!;
          pri[i] = pri[c]!;
          i = c;
        }
        mon[i] = k;
        pri[i] = p;
      }
      return r;
    };
    coste[s] = 0;
    mete(s, h(s));
    while (mon.length) {
      const k = saca();
      if (k === g) break;
      if (lista[k]) continue;
      lista[k] = 1;
      const i = k % nx,
        j = Math.floor(k / nx);
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz) continue;
          const x = i + dx,
            z = j + dz;
          if (x < 0 || z < 0 || x >= nx || z >= nz) continue;
          const q = z * nx + x;
          if (!abierta[q] || lista[q]) continue;
          if (dx && dz && (!abierta[j * nx + x] || !abierta[z * nx + i])) continue;
          const c = coste[k]! + (dx && dz ? 1.4142 : 1);
          if (c < coste[q]! - 1e-6) {
            coste[q] = c;
            de[q] = k;
            mete(q, c + h(q));
          }
        }
    }
    if (g !== s && de[g] === -1) return [];
    const cam: Punto[] = [fin];
    for (let k = g; k !== -1 && k !== s; k = de[k]!) cam.push(this.punto(k));
    cam.push(this.punto(s));
    cam.reverse();
    const sal: Punto[] = [];
    let p: Punto = { ...a },
      i = 0;
    if (!this.recta(p, cam[0]!)) {
      sal.push(cam[0]!);
      p = cam[0]!;
    }
    while (i < cam.length - 1) {
      let k = cam.length - 1;
      while (k > i + 1 && !this.recta(p, cam[k]!, 0.02)) k--;
      sal.push(cam[k]!);
      p = cam[k]!;
      i = k;
    }
    return this.tensar(a, sal);
  }

  /** Redondea las esquinas como una goma elástica apoyada en los muebles. */
  private tensar(a: Punto, cam: Punto[]): Punto[] {
    const P: Punto[] = [{ ...a }];
    let p = a;
    for (const q of cam) {
      const d = Math.hypot(q.x - p.x, q.z - p.z),
        n = Math.max(1, Math.round(d / 0.22));
      for (let i = 1; i <= n; i++) P.push({ x: p.x + ((q.x - p.x) * i) / n, z: p.z + ((q.z - p.z) * i) / n });
      p = q;
    }
    for (let k = 0; k < 90; k++)
      for (let i = 1; i < P.length - 1; i++) {
        const u = P[i - 1]!,
          w = P[i + 1]!,
          q = P[i]!,
          x = (u.x + w.x) / 2,
          z = (u.z + w.z) / 2;
        if (Math.abs(x - q.x) + Math.abs(z - q.z) < 1e-5) continue; // ya está tenso
        if (this.suelo.holgura(x, z) >= 0.028) {
          q.x = x;
          q.z = z;
        } else {
          const x2 = (x + q.x) / 2,
            z2 = (z + q.z) / 2;
          if (this.suelo.holgura(x2, z2) >= 0.028) {
            q.x = x2;
            q.z = z2;
          }
        }
      }
    const sal: Punto[] = [];
    let i = 0;
    while (i < P.length - 1) {
      let k = i + 1;
      while (
        k + 1 < P.length &&
        this.recta(P[i]!, P[k + 1]!) &&
        Math.hypot(P[k + 1]!.x - P[i]!.x, P[k + 1]!.z - P[i]!.z) < 4 &&
        this.casiRecta(P, i, k + 1)
      )
        k++;
      sal.push(P[k]!);
      i = k;
    }
    p = a;
    for (const [n, q] of sal.entries()) {
      if (n && !this.recta(p, q)) return cam;
      p = q;
    }
    return sal; // si el redondeo roza algo, vale el camino sin redondear
  }
  private casiRecta(P: Punto[], i: number, k: number): boolean {
    const a = P[i]!,
      b = P[k]!,
      dx = b.x - a.x,
      dz = b.z - a.z,
      L = Math.hypot(dx, dz) || 1;
    for (let j = i + 1; j < k; j++) if (Math.abs((P[j]!.x - a.x) * dz - (P[j]!.z - a.z) * dx) / L > 0.02) return false;
    return true;
  }
}
export const largo = (a: Punto, r: readonly Punto[]): number => {
  let d = 0,
    p = a;
  for (const q of r) {
    d += Math.hypot(q.x - p.x, q.z - p.z);
    p = q;
  }
  return d;
};
