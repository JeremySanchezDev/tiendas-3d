import { Box3, BufferAttribute, BufferGeometry, Float32BufferAttribute, Mesh, ShaderMaterial, Sphere, type Texture, Vector3 } from "three";
import { uniformesNubes } from "@motor/nubes";
import { LUZ, sombra, suave } from "./valle";

/**
 * Albañilería del pueblo: muros con grosor, huecos con su marco, tejas de barro una por una, madera torneada. Todo va a una sola malla por zona,
 * con la luz del cielo ya repartida en cada punto (aleros, rincones y pies de muro más oscuros).
 */
export type Punto = [number, number, number];
export type Color = readonly number[];
/** De lo ancho, lo alto y lo que sobresale de una pared, a su lugar en la casa. */
export type Pared = (u: number, y: number, k: number) => Punto;
/** De qué está hecho cada cosa: el sombreador lo lee. */
export const DE = { liso: 0, cal: 1, teja: 2, paja: 3, empedrado: 4, losa: 5, pirca: 6, madera: 7, piedra: 8, vidrio: 9, farol: 10, agua: 11, barro: 12, tablas: 13, hierba: 15 } as const;

export interface Hueco {
  u: number;
  y: number;
  w: number;
  h: number;
  clase: "ventana" | "reja" | "puerta" | "balcon" | "ciega";
}
/** Las paredes de cal llevan su desgaste en el tipo: de 20 a 24. */
const CAL_0 = 20,
  GRUESO = 0.24;
const MADERA = [0.17, 0.095, 0.05],
  PIEDRA = [0.5, 0.45, 0.37],
  HIERRO = [0.03, 0.035, 0.035];
const por = (c: Color, k: number): number[] => c.map((v) => v * k);

export class Obra {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly col: number[] = [];
  private readonly de: number[] = [];
  /** cuántas puntas tiene cada cara: la luz horneada viene una por punta */ private readonly puntas: number[] = [];
  /** cuánta cal se le ha caído a la casa que se está levantando: 0 recién pintada, 4 muy vieja */ gasto = 0;
  /** ventanas y balcones que piden flores: x, y, z del mundo */ readonly macetas: Punto[] = [];
  private o = new Vector3();
  private c = 1;
  private s = 0;
  constructor(readonly azar: () => number) {}
  en(x: number, y: number, z: number, giro = 0): this {
    this.o.set(x, y, z);
    this.c = Math.cos(giro);
    this.s = Math.sin(giro);
    return this;
  }
  aMundo([x, y, z]: Punto): Punto {
    return [this.o.x + x * this.c + z * this.s, this.o.y + y, this.o.z - x * this.s + z * this.c];
  }
  /** Una cara plana (o curva, si trae sus normales). `luz` es cuánto cielo le llega, por punto o parejo. */
  cara(v: readonly Punto[], color: Color, tipo = 0, luz: number | readonly number[] = 1, nor?: readonly Punto[]): void {
    const m = v.map((p) => this.aMundo(p));
    let n: Punto = [0, 1, 0];
    if (!nor) {
      const [a, b, c] = m as [Punto, Punto, Punto],
        ux = b[0] - a[0],
        uy = b[1] - a[1],
        uz = b[2] - a[2],
        wx = c[0] - a[0],
        wy = c[1] - a[1],
        wz = c[2] - a[2],
        N = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx] as Punto,
        l = Math.hypot(...N) || 1;
      n = [N[0] / l, N[1] / l, N[2] / l];
    }
    if (tipo === DE.cal) tipo = CAL_0 + this.gasto;
    this.puntas.push(m.length);
    for (let i = 0; i < m.length; i++) {
      const p = m[i]!,
        q = nor?.[i];
      this.pos.push(p[0], p[1], p[2]);
      if (q) this.nor.push(q[0] * this.c + q[2] * this.s, q[1], -q[0] * this.s + q[2] * this.c);
      else this.nor.push(n[0], n[1], n[2]);
      this.col.push(color[0]!, color[1]!, color[2]!, typeof luz === "number" ? luz : luz[i]!);
      this.de.push(tipo);
    }
  }
  /** Caja apoyada en una pared: de u0 a u1, de y0 a y1 y de k0 a k1 hacia afuera. */
  cajon(P: Pared, u0: number, u1: number, y0: number, y1: number, k0: number, k1: number, color: Color, tipo = 0, luz = 1, atras = false): void {
    const f = (v: Punto[], l = luz): void => this.cara(v, color, tipo, l);
    f([P(u0, y0, k1), P(u1, y0, k1), P(u1, y1, k1), P(u0, y1, k1)]);
    f([P(u1, y0, k1), P(u1, y0, k0), P(u1, y1, k0), P(u1, y1, k1)]);
    f([P(u0, y0, k0), P(u0, y0, k1), P(u0, y1, k1), P(u0, y1, k0)]);
    f([P(u0, y1, k1), P(u1, y1, k1), P(u1, y1, k0), P(u0, y1, k0)]);
    f([P(u0, y0, k0), P(u1, y0, k0), P(u1, y0, k1), P(u0, y0, k1)], luz * 0.5);
    if (atras) f([P(u1, y0, k0), P(u0, y0, k0), P(u0, y1, k0), P(u1, y1, k0)]);
  }
  caja(x: number, y: number, z: number, w: number, h: number, d: number, color: Color, tipo = 0, luz = 1): void {
    this.cajon((u, v, k) => [u, v, k], x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2, color, tipo, luz, true);
  }
  /** Tabla parada que va de `a` a `b` (ancho y saliente de la pared): los postigos a medio abrir. */
  tablon(P: Pared, a: readonly [number, number], b: readonly [number, number], grueso: number, y0: number, y1: number, color: Color, tipo: number, luz = 1): void {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      t = [(-(b[1] - a[1]) / l) * grueso, ((b[0] - a[0]) / l) * grueso] as const;
    let Q: (readonly [number, number])[] = [a, b, [b[0] + t[0], b[1] + t[1]], [a[0] + t[0], a[1] + t[1]]];
    const area = Q.reduce((s, p, i) => s + p[0] * Q[(i + 1) % 4]![1] - Q[(i + 1) % 4]![0] * p[1], 0);
    if (area > 0) Q = Q.reverse();
    for (let i = 0; i < 4; i++) {
      const p = Q[i]!,
        q = Q[(i + 1) % 4]!;
      this.cara([P(p[0], y0, p[1]), P(q[0], y0, q[1]), P(q[0], y1, q[1]), P(p[0], y1, p[1])], color, tipo, luz);
    }
    this.cara(Q.map((p) => P(p[0], y1, p[1])), color, tipo, luz);
  }
  /** Cuerpo torneado: radio y altura, de abajo hacia arriba. */
  torno(x: number, z: number, perfil: readonly (readonly [number, number])[], color: Color, tipo = 0, luz = 1, gajos = 8): void {
    for (let i = 0; i + 1 < perfil.length; i++) {
      const [r0, y0] = perfil[i]!,
        [r1, y1] = perfil[i + 1]!,
        l = Math.hypot(r1 - r0, y1 - y0) || 1,
        nr = (y1 - y0) / l,
        ny = (r0 - r1) / l;
      for (let k = 0; k < gajos; k++) {
        const P = (j: number, r: number, y: number): Punto => [x + Math.cos((j / gajos) * 6.28319) * r, y, z - Math.sin((j / gajos) * 6.28319) * r],
          N = (j: number): Punto => [Math.cos((j / gajos) * 6.28319) * nr, ny, -Math.sin((j / gajos) * 6.28319) * nr];
        this.cara([P(k, r0, y0), P(k + 1, r0, y0), P(k + 1, r1, y1), P(k, r1, y1)], color, tipo, ny < -0.6 ? luz * 0.55 : luz, [N(k), N(k + 1), N(k + 1), N(k)]);
      }
    }
  }
  bola([x, y, z]: Punto, [a, b, c]: Punto, color: Color, tipo = 0, luz = 1, gajos = 8, pisos = 5): void {
    const P = (i: number, j: number): [Punto, Punto] => {
      const f = (j / pisos - 0.5) * Math.PI,
        t = (i / gajos) * 6.28319,
        n = [Math.cos(f) * Math.cos(t), Math.sin(f), -Math.cos(f) * Math.sin(t)] as Punto,
        l = Math.hypot(n[0] / a, n[1] / b, n[2] / c);
      return [[x + n[0] * a, y + n[1] * b, z + n[2] * c], [n[0] / a / l, n[1] / b / l, n[2] / c / l]];
    };
    for (let j = 0; j < pisos; j++)
      for (let i = 0; i < gajos; i++) {
        const V = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)].filter((_, k) => (j > 0 || k !== 1) && (j < pisos - 1 || k !== 2)),
          bajo = luz * (0.6 + 0.4 * (j / pisos));
        this.cara(V.map((v) => v[0]), color, tipo, bajo, V.map((v) => v[1]));
      }
  }
  /** Palo o pata: de un punto a otro, con el grueso de cada extremo. */
  tubo(a: Punto, b: Punto, ra: number, rb: number, color: Color, tipo = 0, luz = 1, gajos = 6): void {
    const d = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(),
      u = new Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(),
      v = new Vector3().crossVectors(d, u),
      N = (k: number): Punto => {
        const t = (k / gajos) * 6.28319;
        return [u.x * Math.cos(t) + v.x * Math.sin(t), u.y * Math.cos(t) + v.y * Math.sin(t), u.z * Math.cos(t) + v.z * Math.sin(t)];
      },
      P = (p: Punto, n: Punto, r: number): Punto => [p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r];
    for (let k = 0; k < gajos; k++) {
      const m = N(k),
        n = N(k + 1);
      this.cara([P(a, m, ra), P(a, n, ra), P(b, n, rb), P(b, m, rb)], color, tipo, luz, [m, n, n, m]);
    }
    this.cara(Array.from({ length: gajos }, (_, k) => P(b, N(k), rb)), color, tipo, luz);
  }

  /** Muro con sus huecos: el grosor se ve en cada puerta y ventana. `cumbre` lo termina en punta. */
  muro(P: Pared, u0: number, u1: number, h: number, huecos: readonly Hueco[], color: Color, alero: boolean, cumbre = 0): void {
    const cortes = (L: number[]): number[] => [...new Set(L.map((v) => Math.round(v * 1e4) / 1e4))].sort((a, b) => a - b),
      U = cortes([u0, u1, ...huecos.flatMap((q) => [q.u - q.w / 2, q.u + q.w / 2])]),
      Y = cortes([-1, 0, 0.4, h - 0.8, h - 0.3, h, ...huecos.flatMap((q) => [q.y, q.y + q.h])]).filter((y) => y <= h),
      luz = (y: number): number => (0.6 + 0.4 * suave(-0.1, 0.75, y)) * (alero ? 1 - 0.52 * suave(h - 0.95, h - 0.1, y) : 1);
    /* más puntos donde el paño es largo: ahí se dibuja la luz horneada */
    for (const [L, paso] of [[U, 0.9], [Y, 0.75]] as const)
      for (let i = L.length - 2; i >= 0; i--) {
        const [a, b] = [L[i]!, L[i + 1]!],
          n = a < -0.5 && L === Y ? 1 : Math.ceil((b - a) / paso - 0.2);
        for (let k = n - 1; k > 0; k--) L.splice(i + 1, 0, a + ((b - a) * k) / n);
      }
    for (let i = 0; i + 1 < U.length; i++)
      for (let j = 0; j + 1 < Y.length; j++) {
        const [a, b, c, d] = [U[i]!, U[i + 1]!, Y[j]!, Y[j + 1]!];
        if (huecos.some((q) => Math.abs((a + b) / 2 - q.u) < q.w / 2 && (c + d) / 2 > q.y && (c + d) / 2 < q.y + q.h)) continue;
        this.cara([P(a, c, 0), P(b, c, 0), P(b, d, 0), P(a, d, 0)], color, DE.cal, [luz(c), luz(c), luz(d), luz(d)]);
      }
    if (cumbre) {
      /* el hastial sigue los mismos cortes del muro: así no se nota dónde empieza */
      const m = (u0 + u1) / 2,
        alto = (u: number): number => cumbre - (Math.abs(u - m) / (u1 - m)) * (cumbre - h),
        G = cortes([...U, m]);
      for (let i = 0; i + 1 < G.length; i++) {
        const [a, b] = [G[i]!, G[i + 1]!],
          V: Punto[] = [P(a, h, 0), P(b, h, 0)],
          L = [1, 1];
        for (const u of [b, a])
          if (alto(u) > h + 0.01) {
            V.push(P(u, alto(u), 0));
            L.push(0.75);
          }
        this.cara(V, color, DE.cal, L);
      }
    }
    for (const q of huecos) {
      const a = q.u - q.w / 2,
        b = q.u + q.w / 2,
        c = q.y,
        d = q.y + q.h,
        F = -GRUESO;
      this.cara([P(a, c, 0), P(a, c, F), P(a, d, F), P(a, d, 0)], color, DE.cal, [0.8, 0.45, 0.4, 0.65]);
      this.cara([P(b, c, F), P(b, c, 0), P(b, d, 0), P(b, d, F)], color, DE.cal, [0.45, 0.8, 0.65, 0.4]);
      this.cara([P(a, c, 0), P(b, c, 0), P(b, c, F), P(a, c, F)], color, DE.cal, [0.9, 0.9, 0.5, 0.5]);
      this.cara([P(a, d, F), P(b, d, F), P(b, d, 0), P(a, d, 0)], color, DE.cal, [0.3, 0.3, 0.45, 0.45]);
    }
  }
  /** Lo que va dentro de un hueco: marco, vidrios, postigos, reja u hojas de puerta. */
  carpinteria(P: Pared, q: Hueco, pintura: Color, piedra: boolean, fina: boolean): void {
    const a = q.u - q.w / 2,
      b = q.u + q.w / 2,
      c = q.y,
      d = q.y + q.h,
      F = -GRUESO,
      viga = (): void => this.cajon(P, a - 0.16, b + 0.16, d - 0.01, d + 0.15, -0.02, 0.035, MADERA, DE.madera, 0.85);
    if (q.clase === "puerta") {
      for (const [m, n] of [[a, q.u - 0.008], [q.u + 0.008, b]] as const) {
        this.cajon(P, m, n, c, d, F, F + 0.05, pintura, DE.tablas, 0.72);
        if (fina)
          for (const y of [0.12, 0.5, 0.92]) this.cajon(P, m + 0.05, n - 0.05, c + q.h * y - 0.06, c + q.h * y + 0.05, F + 0.05, F + 0.075, por(pintura, 0.85), DE.madera, 0.72);
      }
      if (fina) this.torno(...((p: Punto): [number, number] => [p[0], p[2]])(P(q.u + 0.09, 0, F + 0.09)), [[0, c + 0.98], [0.035, c + 1.0], [0.035, c + 1.04], [0, c + 1.06]], [0.55, 0.38, 0.12], DE.liso, 0.8, 5);
      if (piedra) {
        for (const [m, n] of [[a - 0.24, a], [b, b + 0.24]] as const) {
          this.cajon(P, m, n, c - 0.4, d, -0.02, 0.06, PIEDRA, DE.piedra, 0.85);
          this.cajon(P, m - 0.04, n + 0.04, c - 0.4, c + 0.28, -0.02, 0.1, por(PIEDRA, 0.92), DE.piedra, 0.75);
        }
        this.cajon(P, a - 0.24, b + 0.24, d, d + 0.24, -0.02, 0.06, PIEDRA, DE.piedra, 0.8);
        this.cajon(P, a - 0.34, b + 0.34, d + 0.24, d + 0.32, -0.02, 0.15, por(PIEDRA, 1.06), DE.piedra, 0.9);
      } else viga();
      this.cajon(P, a - 0.2, b + 0.2, c - 0.5, c, F, 0.34, por(PIEDRA, 0.86), DE.piedra, 0.85);
      return;
    }
    const f = F + 0.03,
      m = 0.055,
      tono = this.azar() < 0.4 ? [0.3, 0.27, 0.22] : [0.02, 0.022, 0.024];
    this.cara([P(a, c, f), P(b, c, f), P(b, d, f), P(a, d, f)], tono, DE.vidrio, 0.6);
    const listo = (u0: number, u1: number, y0: number, y1: number, k = 0.045): void => this.cajon(P, u0, u1, y0, y1, f, f + k, pintura, DE.madera, 0.62);
    listo(a, a + m, c, d);
    listo(b - m, b, c, d);
    listo(a + m, b - m, d - m, d);
    listo(a + m, b - m, c, c + m);
    listo(q.u - m / 2, q.u + m / 2, c + m, d - m, 0.05);
    for (let k = 1, n = q.h > 1.3 ? 3 : 2; k < n; k++) listo(a + m, b - m, c + (q.h * k) / n - 0.016, c + (q.h * k) / n + 0.016, 0.03);
    viga();
    if (q.clase === "balcon" || q.clase === "ciega") return;
    this.cajon(P, a - 0.12, b + 0.12, c - 0.08, c, F, 0.13, PIEDRA, DE.piedra, 0.9);
    if (q.clase === "reja") {
      for (let k = 0, n = Math.round(q.w / 0.13); k <= n; k++) this.cajon(P, a + (q.w * k) / n - 0.009, a + (q.w * k) / n + 0.009, c, d, 0.03, 0.048, HIERRO, DE.liso, 0.9);
      for (const y of [c + 0.1, (c + d) / 2, d - 0.1]) this.cajon(P, a - 0.03, b + 0.03, y - 0.012, y + 0.012, 0.022, 0.056, HIERRO, DE.liso, 0.9);
      return;
    }
    /* postigos, cada uno abierto a su manera */
    for (const l of [-1, 1]) {
      const t = 0.12 + this.azar() * 0.5,
        u = l < 0 ? a : b,
        L = q.w / 2 - 0.01,
        p = [u, 0.035] as const,
        r = [u + l * Math.cos(t) * L, 0.035 + Math.sin(t) * L] as const;
      this.tablon(P, p, r, 0.035 * l, c + 0.01, d - 0.02, pintura, DE.tablas, 0.95);
      if (fina)
        for (const y of [0.14, 0.86]) {
          const g = (e: number): [number, number] => [u + l * Math.cos(t) * L * e - Math.sin(t) * 0.03 * l, 0.035 + Math.sin(t) * L * e + Math.cos(t) * 0.03];
          this.tablon(P, g(0.05), g(0.95), 0.02 * l, c + q.h * y - 0.035, c + q.h * y + 0.035, por(pintura, 0.8), DE.madera, 0.95);
        }
    }
    if (fina) this.jardin(P, a + 0.06, b - 0.06, c, 0.02);
  }
  /** Macetero largo de barro con sus flores. */
  jardin(P: Pared, a: number, b: number, y: number, k: number): void {
    this.cajon(P, a, b, y, y + 0.13, k, k + 0.16, [0.36, 0.15, 0.08], DE.barro, 0.9);
    this.cara([P(a + 0.01, y + 0.132, k + 0.15), P(b - 0.01, y + 0.132, k + 0.15), P(b - 0.01, y + 0.132, k + 0.01), P(a + 0.01, y + 0.132, k + 0.01)], [0.05, 0.035, 0.02], DE.barro, 0.7);
    for (let n = Math.max(2, Math.round((b - a) / 0.34)), i = 0; i < n; i++) this.macetas.push(this.aMundo(P(a + ((b - a) * (i + 0.5)) / n, y + 0.08, k + 0.09)));
  }
  balcon(P: Pared, ancho: number, y: number, tope: number, pintura: Color): void {
    const S = 0.92,
      m = ancho / 2,
      palo = por(pintura, 0.9);
    for (let u = -m + 0.12; u <= m; u += (ancho - 0.24) / Math.round((ancho - 0.24) / 0.7)) this.cajon(P, u - 0.05, u + 0.05, y - 0.27, y - 0.12, -0.02, S - 0.08, MADERA, DE.madera, 0.5);
    this.cajon(P, -m, m, y - 0.12, y - 0.06, -0.02, S, MADERA, DE.tablas, 0.85);
    this.cajon(P, -m - 0.02, m + 0.02, y - 0.17, y - 0.02, S - 0.05, S + 0.02, pintura, DE.madera);
    for (const l of [-m + 0.04, -m / 3, m / 3, m - 0.04]) {
      this.cajon(P, l - 0.05, l + 0.05, y, tope, S - 0.1, S, palo, DE.madera, 0.9);
      /* zapata tallada bajo la viga */
      this.cajon(P, l - 0.26, l + 0.26, tope - 0.1, tope, S - 0.09, S - 0.01, palo, DE.madera, 0.7);
      this.cajon(P, l - 0.15, l + 0.15, tope - 0.19, tope - 0.1, S - 0.09, S - 0.01, palo, DE.madera, 0.7);
    }
    this.cajon(P, -m, m, tope, tope + 0.12, S - 0.12, S + 0.02, palo, DE.madera, 0.75);
    this.cajon(P, -m, m, y + 0.86, y + 0.93, S - 0.1, S + 0.02, pintura, DE.madera);
    this.cajon(P, -m, m, y + 0.1, y + 0.15, S - 0.08, S - 0.01, pintura, DE.madera, 0.9);
    const barrote = (u: number, k: number): void => {
      const p = P(u, 0, k);
      this.torno(p[0], p[2], [[0.018, y + 0.14], [0.034, y + 0.3], [0.016, y + 0.44], [0.034, y + 0.62], [0.018, y + 0.87]], pintura, DE.madera, 0.92, 5);
    };
    for (let u = -m + 0.16; u < m - 0.1; u += 0.155) barrote(u, S - 0.045);
    for (const l of [-m + 0.04, m - 0.04]) {
      for (const h of [0.1, 0.86]) this.cajon(P, l - 0.035, l + 0.035, y + h, y + h + 0.06, 0, S - 0.08, pintura, DE.madera, 0.9);
      for (let k = 0.12; k < S - 0.12; k += 0.155) barrote(l, k);
    }
    for (const l of [-m * 0.66, 0, m * 0.66]) this.jardin(P, l - 0.42, l + 0.42, y + 0.62, S + 0.03);
  }
  /**
   * Techo a dos aguas con la cumbrera a lo largo de x. `fina`: cada teja es una pieza, con su tono; si no, un plano con las tejas pintadas. `atras`: lo mismo para la falda que da la espalda a la calle.
   * `alero` es lo que vuela adelante y atrás; `lado`, por los costados.
   */
  techo(w: number, h: number, d: number, alero: number, lado: number, color: Color, tipo: number, fina: boolean, atras = fina): void {
    const c = h + d * 0.3 + 0.12,
      X = w / 2 + lado,
      Z = d / 2 + alero,
      n = 1 / Math.hypot(1, 0.6),
      vence = (x: number): number => -0.055 * Math.cos(((x / X) * Math.PI) / 2) - 0.012 * Math.sin(x * 2.3 + w),
      pared: Pared = (u, y, k) => [u, y, k];
    for (const l of [-1, 1]) {
      const P = (x: number, s: number, e: number, hunde = 1): Punto => [x, c - Z * (1 - s) * 0.6 + e * n + vence(x) * hunde * (0.35 + 0.65 * s), l * (Z * (1 - s) + e * n * 0.6)],
        gira = <T>(v: T[]): T[] => (l > 0 ? v : v.reverse()),
        N: Punto = [0, n, l * n * 0.6];
      /* la armazón: tablas por debajo, cabezas de viga y el canto */
      this.cara(gira([P(-X, 1, -0.14, 0), P(X, 1, -0.14, 0), P(X, 0, -0.14, 0), P(-X, 0, -0.14, 0)]), MADERA, DE.tablas, [0.4, 0.4, 0.62, 0.62]);
      this.cara(gira([P(-X, 0, -0.14, 0), P(X, 0, -0.14, 0), P(X, 0, 0.0), P(-X, 0, 0.0)]), MADERA, DE.madera, 0.8);
      for (const x of [-X, X]) this.cara((x > 0) === l > 0 ? [P(x, 0, -0.14, 0), P(x, 1, -0.14, 0), P(x, 1, 0.05), P(x, 0, 0.05)] : [P(x, 1, -0.14, 0), P(x, 0, -0.14, 0), P(x, 0, 0.05), P(x, 1, 0.05)], fina ? por(color, 0.75) : MADERA, fina ? DE.barro : DE.madera, 0.8);
      if (fina)
        for (let k = 0, m = Math.round((2 * X) / 0.55); k <= m; k++) {
          const u = -X + 0.1 + ((2 * X - 0.2) * k) / m,
            y0 = h + 0.0 - 0.16,
            inclina: Pared = (a, y, q) => pared(l * a, y - q * 0.6, l * (d / 2 + q));
          this.cajon(inclina, l * u - 0.045, l * u + 0.045, y0, y0 + 0.11, -0.02, alero - 0.03, MADERA, DE.madera, 0.55);
        }
      if (l > 0 ? !fina : !atras) {
        this.cara(gira([P(-X, 0, 0, 0), P(X, 0, 0, 0), P(X, 1, 0, 0), P(-X, 1, 0, 0)]), color, tipo === DE.barro ? DE.teja : tipo, 1);
        continue;
      }
      this.cara(gira([P(-X, 0, -0.07, 0), P(X, 0, -0.07, 0), P(X, 1, -0.07, 0), P(-X, 1, -0.07, 0)]), [0.06, 0.03, 0.02], DE.barro, 0.4);
      const cols = Math.round((2 * X) / 0.235),
        filas = Math.round((Z / n) / 0.4),
        a = (2 * X) / cols;
      for (let i = 0; i < cols; i++) {
        const corre = (this.azar() - 0.5) * 0.012;
        for (let j = 0; j < filas; j++) {
          const t = this.azar(),
            viejo = this.azar(),
            tono = [color[0]! * (0.62 + 0.62 * t), color[1]! * (0.6 + 0.7 * t + 0.16 * viejo), color[2]! * (0.6 + 0.62 * t + 0.35 * viejo)],
            s0 = Math.max(0, j / filas + (this.azar() - 0.5) * 0.02 * (j ? 1 : 0)),
            s1 = Math.min(1, (j + 1.12) / filas),
            x0 = -X + i * a + corre,
            E = [0, 0.074, 0.074, 0],
            T = [0, 0.3, 0.7, 1],
            L = [0.5, 0.95, 0.95, 0.5],
            Q = [[-0.25, 0], [-0.62, 1], [0.62, 1], [0.25, 0]] as const,
            nn = Q.map(([q]): Punto => [q * 0.9, N[1] * 0.85, N[2] * 0.85]);
          for (let k = 0; k < 3; k++) {
            const u = x0 + T[k]! * a,
              v = x0 + T[k + 1]! * a,
              e = E[k]!,
              f = E[k + 1]!;
            this.cara(
              gira([P(u, s0, e + 0.034), P(v, s0, f + 0.034), P(v, s1, f), P(u, s1, e)]),
              tono,
              DE.barro,
              gira([L[k]!, L[k + 1]!, L[k + 1]! * 0.72, L[k]! * 0.72]),
              gira([nn[k]!, nn[k + 1]!, nn[k + 1]!, nn[k]!]),
            );
            /* la boca de la primera fila */
            if (!j) this.cara(gira([P(u, 0, -0.02), P(v, 0, -0.02), P(v, 0, f + 0.034), P(u, 0, e + 0.034)]), por(tono, 0.55), DE.barro, 0.6);
          }
        }
      }
    }
    if (!fina) {
      this.cajon(pared, -X, X, c - 0.06, c + 0.07, -0.13, 0.13, por(color, 0.85), DE.barro, 0.95);
      return;
    }
    for (let k = 0, m = Math.round((2 * X) / 0.42); k < m; k++) {
      const x0 = -X + (2 * X * k) / m,
        x1 = -X + (2 * X * (k + 1.1)) / m,
        t = 0.75 + this.azar() * 0.5,
        R = (g: number, x: number, r: number): Punto => [x, c + 0.02 + vence(x) + Math.sin(g) * r, Math.cos(g) * r];
      for (let i = 0; i < 4; i++) {
        const g = (i / 4) * Math.PI,
          q = ((i + 1) / 4) * Math.PI;
        this.cara([R(g, x0, 0.145), R(g, Math.min(X, x1), 0.125), R(q, Math.min(X, x1), 0.125), R(q, x0, 0.145)], por(color, t), DE.barro, 1, [g, g, q, q].map((o): Punto => [0, Math.sin(o), Math.cos(o)]));
      }
    }
  }

  /** Las caras tal cual, para hornearles la luz en Blender (arte/vivero/pueblo.py). */
  crudo(): { pos: number[]; col: number[]; puntas: number[] } {
    return { pos: this.pos, col: this.col, puntas: this.puntas };
  }
  /**
   * Bloques de la obra, cada uno con su sitio: el que queda fuera de la vista no se dibuja.
   * `luz`: el cielo y los rebotes de Blender, tres bytes por punta. Si no llegó o es de otra versión del pueblo, se estima.
   */
  mallas(hacia: Vector3, tex: Record<string, Texture>, nombre: string, bloque: number, luz?: Uint8Array | null): Mesh[] {
    const n = this.de.length,
      N = new Int8Array(n * 4),
      C = new Uint8Array(n * 4),
      A = new Uint8Array(n * 4),
      horno = luz?.length === n * 3 ? luz : null;
    if (horno) for (let i = 0; i < n; i++) A.set(horno.subarray(i * 3, i * 3 + 3), i * 4);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        N[i * 4 + k] = Math.round(this.nor[i * 3 + k]! * 127);
        C[i * 4 + k] = Math.round(Math.sqrt(Math.min(1, this.col[i * 4 + k]!)) * 255);
      }
      if (!horno) {
        /* el piso soleado devuelve luz cálida a las paredes que tiene enfrente */
        const ny = this.nor[i * 3 + 1]!,
          ao = this.col[i * 4 + 3]!,
          m = ny * 0.5 + 0.5,
          pared = (1 - Math.abs(ny)) * (1 - suave(0, 4.5, this.pos[i * 3 + 1]!));
        [[0.17, 0.34, 0.3, 0.2], [0.16, 0.46, 0.245, 0.16], [0.09, 0.64, 0.17, 0.11]].forEach(([r, c, p, b], k) => {
          A[i * 4 + k] = Math.round(Math.sqrt(Math.min(1, (ao * (r! + (c! - r!) * m + p! * pared + b! * Math.max(0, -ny))) / CIELO_TOPE)) * 255);
        });
      }
      N[i * 4 + 3] = this.de[i]!;
      C[i * 4 + 3] = Math.round(Math.min(1, this.col[i * 4 + 3]!) * 255);
    }
    const bloques = new Map<string, { I: number[]; caja: Box3 }>(),
      v = new Vector3();
    for (let c = 0, p = 0; c < this.puntas.length; p += this.puntas[c++]!) {
      const k = `${Math.floor(this.pos[p * 3]! / bloque)} ${Math.floor(this.pos[p * 3 + 2]! / bloque)}`;
      let b = bloques.get(k);
      if (!b) bloques.set(k, (b = { I: [], caja: new Box3() }));
      for (let i = 0; i < this.puntas[c]!; i++) {
        b.caja.expandByPoint(v.fromArray(this.pos, (p + i) * 3));
        if (i > 1) b.I.push(p, p + i - 1, p + i);
      }
    }
    const datos = { position: new Float32BufferAttribute(this.pos, 3), cual: new BufferAttribute(N, 4), tinte: new BufferAttribute(C, 4, true), cielo: new BufferAttribute(A, 4, true) },
      mat = materialObra(hacia, tex);
    return [...bloques].map(([k, { I, caja }]) => {
      const g = new BufferGeometry();
      for (const [a, b] of Object.entries(datos)) g.setAttribute(a, b);
      g.setIndex(I);
      g.boundingBox = caja;
      g.boundingSphere = caja.getBoundingSphere(new Sphere());
      const m = new Mesh(g, mat);
      m.name = `${nombre} ${k}`;
      m.matrixAutoUpdate = false;
      m.renderOrder = 19;
      return m;
    });
  }
}

/** La luz horneada se guarda como raíz de (valor / tope). */ const CIELO_TOPE = 1.5;
/* sin `flat` en el tipo: en Windows obliga a pasar por un sombreador de geometría y la calle costaba el doble. Las puntas de una cara llevan el mismo. */
let material: ShaderMaterial | null = null;
function materialObra(hacia: Vector3, tex: Record<string, Texture>): ShaderMaterial {
  if (material && material.uniforms.cal!.value === tex.cemento_nra) return material;
  return (material = new ShaderMaterial({
    uniforms: {
      ...uniformesNubes(),
      ...sombra,
      haciaSol: { value: hacia },
      cal: { value: tex.cemento_nra },
      roca: { value: tex.roca_albedo },
      rocaN: { value: tex.roca_nra },
      madera: { value: tex.madera_albedo },
      maderaN: { value: tex.madera_nra },
    },
    vertexShader: /* glsl */ `attribute vec4 cual, tinte, cielo; varying vec3 vP, vN, vA; varying vec4 vC; varying float vT;
      void main() { vP = position; vN = cual.xyz / 127.; vC = vec4( tinte.rgb * tinte.rgb, tinte.a ); vT = cual.w; vA = cielo.rgb * cielo.rgb * ${CIELO_TOPE.toFixed(1)}; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1. ); }`,
    fragmentShader: /* glsl */ `varying vec3 vP, vN, vA; varying vec4 vC; varying float vT; uniform sampler2D cal, roca, rocaN, madera, maderaN; ${LUZ}
      /* el tono de una foto sin su promedio: tiñe sin cambiar el color elegido */
      vec3 tono( sampler2D t, vec2 u ) { vec3 r = texture2D( t, u ).rgb / max( textureLod( t, u, 12. ).rgb, vec3( .02 ) ); return mix( vec3( dot( r, vec3( .3333 ) ) ), r, .35 ); }
      void main() {
        vec3 n = normalize( vN ), base = n, c = vC.rgb, v = normalize( cameraPosition - vP ); float ao = 1., lejos = distance( cameraPosition, vP ), brillo = 0.;
        vec3 lado = normalize( vec3( n.z, 0., - n.x ) + vec3( 1e-4, 0., 0. ) ), sube = cross( n, lado ); bool piso = abs( n.y ) > .75;
        float u = dot( vP, lado ); vec2 q = piso ? vP.xz : vec2( u, vP.y ); if ( piso ) { lado = vec3( 1., 0., 0. ); sube = vec3( 0., 0., 1. ); }
        vec4 g = texture2D( uFormas, q * .34 ), f = texture2D( uFormas, q * vec2( 1.3, 2.08 ) ); vec2 bulto = vec2( 0. );
        int t = int( vT + .5 ); float gasto = 0.; if ( t >= 20 ) { gasto = float( t - 20 ) * .25; t = 1; }
        if ( t == 1 ) {
          /* cal sobre adobe: pasada a mano, manchada abajo por la lluvia y saltada en algunos sitios */
          vec4 r = texture2D( cal, q * .62 ); bulto = ( r.xy * 2. - 1. ) * .75 + ( vec2( g.g, f.r ) - .5 ) * .16; float y = vP.y + .1;
          c *= ( .86 + .2 * g.r ) * ( .93 + .12 * f.g );
          float salpica = smoothstep( 1.1, .0, y + ( g.g - .5 ) * 1.1 ); c = mix( c, c * vec3( .64, .55, .45 ), salpica * ( .25 + .5 * gasto ) );
          /* la pintura se destiñe por zonas en las casas viejas */
          c = mix( c, vec3( dot( c, vec3( .3333 ) ) ) * vec3( 1.12, 1.03, .90 ), gasto * .55 * smoothstep( .42, .66, texture2D( uFormas, q * .11 + .4 ).r ) );
          /* donde se cayó la cal: pocos paños grandes, casi siempre abajo por la humedad */
          float salta = gasto <= 0. ? 0. : smoothstep( 0., .018, texture2D( uFormas, q * .085 + gasto * .37 ).g * .8 + f.g * .13 + g.r * .07 + smoothstep( 1.9, .1, y ) * .16 - .80 + gasto * .15 );
          if ( salta > 0. ) { vec2 a = q / vec2( .38, .15 ); a.x += floor( a.y ) * .5; vec2 e = abs( fract( a ) - .5 ); float junta = smoothstep( .38, .47, max( e.x, e.y ) ); c = mix( c, vec3( .30, .185, .10 ) * ( .7 + .6 * f.g ) * mix( 1., .55, junta ), salta ); ao *= 1. - .25 * salta * ( 1. - smoothstep( .75, 1., salta ) ); }
        }
        else if ( t == 2 || t == 3 ) {
          float o = .5 + .5 * sin( u * ( t == 3 ? 46. : 26. ) ), h = fract( vP.y * ( t == 3 ? 3. : 5. ) ), d = smoothstep( 40., 130., lejos );
          c *= mix( ( .5 + .6 * o ) * ( .74 + .36 * h ), .82, d ) * ( .7 + .6 * f.g ); bulto.x = cos( u * 26. ) * .45 * ( 1. - d );
        }
        else if ( t == 4 || t == 5 ) {
          if ( n.y > .5 ) {
            /* cantos rodados partidos, o losas en las veredas */
            bool losa = t == 5; vec2 p = vP.xz / ( losa ? vec2( .95, .72 ) : vec2( .235, .165 ) ); p += ( texture2D( uFormas, vP.xz * .19 ).rg - .5 ) * ( losa ? .035 : .8 ); p.x += floor( p.y ) * .5;
            vec2 i = floor( p ), e = abs( fract( p ) - .5 ); float suyo = textureLod( uFormas, ( i + .5 ) * .1371, 0. ).g, otro = textureLod( uFormas, ( i + .5 ) * .0913, 0. ).r, w = clamp( max( fwidth( p.y ), .02 ), 0., .5 ), b = losa ? .475 : .40;
            float junta = smoothstep( b - w, b + w, losa ? max( e.x, e.y ) : length( pow( e, vec2( 2.2 ) ) ) * 1.52 + max( e.x, e.y ) * .32 ), llano = smoothstep( .25, .9, w );
            vec3 r = tono( roca, vP.xz * ( losa ? .42 : .9 ) + suyo * 3. );
            vec3 piedra = c * ( losa ? .62 + .62 * suyo : .45 + 1.05 * suyo ) * mix( vec3( .90, 1., 1.12 ), vec3( 1.13, 1., .84 ), otro ) * mix( vec3( 1. ), r, .8 );
            c = mix( mix( piedra, c * .28, junta * ( losa ? .8 : 1. ) ), c * ( losa ? .86 : .70 ), llano ) * ( .80 + .34 * g.r );
            c = mix( c, vec3( .06, .095, .028 ), junta * smoothstep( .50, .70, g.g ) * .8 * ( 1. - llano ) );
            /* tierra que se junta y por donde más se pisa */
            c = mix( c, c * vec3( .72, .62, .50 ), smoothstep( .48, .75, texture2D( uFormas, vP.xz * .053 ).g ) * .55 );
            n = normalize( n + ( vec3( fract( p.x ) - .5, 0., fract( p.y ) - .5 ) * ( losa ? .05 : .75 ) + vec3( texture2D( rocaN, vP.xz * .6 ).xy * 2. - 1., 0. ).xzy * .3 ) * ( 1. - llano ) );
          } else c *= tono( roca, q * .5 ) * .85;
        }
        else if ( t == 6 ) {
          vec2 p = q / vec2( .36, .2 ); p += ( texture2D( uFormas, p * .083 ).rg - .5 ) * 1.3; p.x += floor( p.y ) * .5;
          vec2 e = abs( fract( p ) - .5 ); float suyo = textureLod( uFormas, ( floor( p ) + .5 ) * .1371, 0. ).g, w = clamp( fwidth( p.y ), .03, .5 ), junta = smoothstep( .43 - w, .43 + w, max( e.x, e.y ) );
          c *= mix( mix( .5 + suyo, .34, junta ), .72, smoothstep( .25, .8, w ) ) * mix( vec3( 1. ), tono( roca, q * .7 + suyo ), .8 ); c = mix( c, vec3( .09, .13, .04 ), smoothstep( .55, .75, g.g ) * .5 );
          bulto = ( fract( p ) - .5 ) * .95;
        }
        else if ( t == 7 || t == 13 ) {
          vec2 m = abs( n.y ) > .5 ? vP.xz : vec2( u, vP.y ); c *= mix( vec3( 1. ), tono( madera, m.yx * vec2( .55, 1.1 ) ), .85 ) * ( .82 + .3 * f.g ); bulto = ( texture2D( maderaN, m.yx * vec2( .55, 1.1 ) ).yx * 2. - 1. ) * .5;
          if ( t == 13 ) { float a = u / .145, e = abs( fract( a ) - .5 ), w = clamp( fwidth( a ), .02, .5 ); c *= mix( 1., .3, smoothstep( .47 - w, .47 + w, e ) * ( 1. - smoothstep( .3, .5, w ) ) ) * ( .84 + .3 * textureLod( uFormas, vec2( floor( a ) * .137, .3 ), 0. ).g ); }
          brillo = .10;
        }
        else if ( t == 8 ) { c *= mix( vec3( 1. ), tono( roca, q * .8 ), .85 ) * ( .85 + .25 * g.r ); bulto = ( texture2D( rocaN, q * .8 ).xy * 2. - 1. ) * .8; }
        else if ( t == 12 ) {
          c *= .74 + .5 * f.g; c = mix( c, vec3( .20, .185, .13 ), smoothstep( .56, .74, texture2D( uFormas, vP.xz * .27 ).g * .6 + f.r * .4 ) * .5 ); bulto = ( vec2( f.g, f.r ) - .5 ) * .35;
        }
        else if ( t == 15 ) { c *= .5 + .9 * f.g; bulto = vec2( f.g, g.g ) - .5; }
        n = normalize( n + lado * bulto.x + sube * bulto.y );
        if ( t == 9 || t == 11 ) {
          if ( t == 11 ) { vec2 o = vec2( texture2D( uFormas, vP.xz * .5 + uT * .03 ).g, texture2D( uFormas, vP.zx * .7 - uT * .04 ).g ) - .5; n = normalize( vec3( o.x * .22, 1., o.y * .22 ) ); }
          else n = normalize( n + lado * ( g.g - .5 ) * .06 + sube * ( f.g - .5 ) * .04 );
          vec3 r = reflect( - v, n ); float F = .05 + .95 * pow( 1. - max( 0., dot( n, v ) ), 5. );
          vec3 cielo = mix( vec3( .30, .33, .27 ), mix( vec3( .72, .82, .92 ), vec3( .24, .42, .74 ), smoothstep( 0., .7, r.y ) ), smoothstep( -.06, .12, r.y ) );
          float s = bajoSol( vP, base ); c = c * ( SOL * max( 0., dot( base, haciaSol ) ) * s * .8 + vA ) + cielo * ( F + ( t == 9 ? .10 : .05 ) ) * clamp( .35 + vA.g * 1.6, 0., 1. ) + SOL * pow( max( 0., dot( r, haciaSol ) ), 260. ) * 3. * s;
        }
        else if ( t == 10 ) c = c * 1.05;
        else {
          float s = nublado( vP.xz ), d = dot( base, haciaSol ); if ( d > 0. ) s *= bajoSol( vP, base );
          c = c * ( SOL * max( 0., dot( n, haciaSol ) ) * s + vA * ao * ( 1. + .55 * ( n.y - base.y ) ) ) + SOL * brillo * pow( max( 0., dot( reflect( - v, n ), haciaSol ) ), 14. ) * s * .5;
        }
        gl_FragColor = vec4( aire( c, vP ), 1. );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
}
