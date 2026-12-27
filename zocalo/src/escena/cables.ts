import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Sphere, Vector3 } from "three";
/** Celdas del atlas de piezas (arte/zocalo/atlas_piezas.py): u0, v0, u1, v1. */
const FORRO = {
  cable: [0.969727, 0.001953, 0.999023, 0.123047],
  tela: [0.797852, 0.408203, 0.827148, 0.466797],
} as const;
export type Forro = keyof typeof FORRO;
const _t = new Vector3(),
  _n = new Vector3(),
  _b = new Vector3(),
  _a = new Vector3(),
  _c = new Vector3();

/** Un haz de tubos con la misma textura que las piezas, que se puede volver a trazar mientras se mueve. */
export class Haz {
  readonly geo = new BufferGeometry();
  private readonly pos: Float32Array;
  private readonly nor: Float32Array;
  private readonly porTubo: number;
  /** `vuelta`: cuántas veces se repite la textura a lo largo. */
  constructor(
    private readonly tubos: number,
    private readonly tramos: number,
    private readonly lados: number,
    private readonly r: number,
    forro: Forro,
    color: readonly [number, number, number],
    vuelta: number,
    private readonly aplana = 1,
  ) {
    const F = tramos + 1,
      L = lados + 1,
      n = tubos * F * L;
    this.porTubo = F * L;
    this.pos = new Float32Array(n * 3);
    this.nor = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2),
      col = new Float32Array(n * 4),
      idx: number[] = [],
      [u0, v0, u1, v1] = FORRO[forro];
    for (let t = 0, i = 0; t < tubos; t++)
      for (let f = 0; f < F; f++)
        for (let l = 0; l < L; l++, i++) {
          const s = (f / tramos) * vuelta,
            k = s % 2 > 1 ? 2 - (s % 2) : s % 2;
          /* de ida y vuelta: la celda del atlas no se repite sola */ uv[i * 2] = u0 + (u1 - u0) * (l / lados);
          uv[i * 2 + 1] = v0 + (v1 - v0) * k;
          col.set([...color, 1], i * 4);
          if (f < tramos && l < lados) {
            const a = i,
              b = i + L;
            idx.push(a, b, a + 1, a + 1, b, b + 1);
          }
        }
    const g = this.geo,
      p = new BufferAttribute(this.pos, 3),
      q = new BufferAttribute(this.nor, 3);
    p.setUsage(DynamicDrawUsage);
    q.setUsage(DynamicDrawUsage);
    g.setAttribute("position", p);
    g.setAttribute("normal", q);
    g.setAttribute("uv", new BufferAttribute(uv, 2));
    g.setAttribute("color", new BufferAttribute(col, 4));
    g.setIndex(idx);
    g.boundingSphere = new Sphere(new Vector3(), 0.6);
  }
  /** `P(k, s)` da el punto del tubo `k` en la fracción `s` (0..1); `lado` orienta la sección. */
  trazar(P: (k: number, s: number, sal: Vector3) => Vector3, lado: Vector3): void {
    const L = this.lados + 1,
      T = this.tramos;
    for (let k = 0; k < this.tubos; k++)
      for (let f = 0; f <= T; f++) {
        const s = f / T,
          e = 0.5 / T;
        P(k, s, _c);
        P(k, Math.min(1, s + e), _t);
        P(k, Math.max(0, s - e), _a);
        _t.sub(_a).normalize();
        _n.copy(lado).addScaledVector(_t, -lado.dot(_t));
        if (_n.lengthSq() < 1e-6) _n.set(_t.y, _t.z, _t.x).addScaledVector(_t, -_n.dot(_t));
        _n.normalize();
        _b.crossVectors(_t, _n);
        for (let l = 0; l < L; l++) {
          const a = (l / this.lados) * Math.PI * 2,
            c = Math.cos(a),
            w = Math.sin(a),
            i = (k * this.porTubo + f * L + l) * 3;
          this.nor[i] = _n.x * c + _b.x * w;
          this.nor[i + 1] = _n.y * c + _b.y * w;
          this.nor[i + 2] = _n.z * c + _b.z * w;
          const r = this.r,
            h = this.r * this.aplana;
          this.pos[i] = _c.x + _n.x * c * r + _b.x * w * h;
          this.pos[i + 1] = _c.y + _n.y * c * r + _b.y * w * h;
          this.pos[i + 2] = _c.z + _n.z * c * r + _b.z * w * h;
        }
      }
    this.geo.attributes.position!.needsUpdate = true;
    this.geo.attributes.normal!.needsUpdate = true;
  }
  /** Hasta dónde se ve, de 0 a 1: el cable crece desde su origen. Solo para haces de un tubo o que crecen todos a la vez. */
  crecer(k: number): void {
    const porTubo = this.tramos * this.lados * 6;
    if (this.tubos === 1) this.geo.setDrawRange(0, Math.round(k * this.tramos) * this.lados * 6);
    else this.geo.setDrawRange(0, k > 0 ? porTubo * this.tubos : 0);
  }
  destruir(): void {
    this.geo.dispose();
  }
}

/** Bézier cúbica entre dos racores, con la panza justa para que el tubo mida siempre lo mismo. */
export class Curva {
  private readonly p = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  en(s: number, sal: Vector3): Vector3 {
    const [a, b, c, d] = this.p as [Vector3, Vector3, Vector3, Vector3],
      t = 1 - s;
    return sal
      .set(0, 0, 0)
      .addScaledVector(a, t * t * t)
      .addScaledVector(b, 3 * t * t * s)
      .addScaledVector(c, 3 * t * s * s)
      .addScaledVector(d, s * s * s);
  }
  /** Une A (sale hacia `da`) con B (sale hacia `db`). `largo` en metros; si están más lejos, queda tirante. */
  tender(A: Vector3, da: Vector3, B: Vector3, db: Vector3, largo: number, piso = -Infinity): this {
    const [a, b, c, d] = this.p as [Vector3, Vector3, Vector3, Vector3];
    a.copy(A);
    d.copy(B);
    let lo = 0.012,
      hi = largo;
    for (let i = 0; i < 9; i++) {
      const h = (lo + hi) / 2;
      b.copy(A).addScaledVector(da, h);
      c.copy(B).addScaledVector(db, h);
      if (this.mide() > largo) hi = h;
      else lo = h;
    }
    b.copy(A).addScaledVector(da, lo);
    c.copy(B).addScaledVector(db, lo);
    b.y = Math.max(b.y, piso);
    c.y = Math.max(c.y, piso);
    return this;
  }
  private mide(): number {
    let L = 0;
    this.en(0, _a);
    for (let i = 1; i <= 10; i++) {
      this.en(i / 10, _c);
      L += _a.distanceTo(_c);
      _a.copy(_c);
    }
    return L;
  }
}
