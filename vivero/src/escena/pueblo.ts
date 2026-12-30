import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial, type Texture, type Vector3 } from "three";
import { azar as casilla, uniformesNubes } from "@motor/nubes";
import { type Color, DE, type Hueco, Obra, type Pared, type Punto } from "./obra";
import { CALLE, type Casa, EN_CALLE, IGLESIA, JARDINERAS, LUZ, SUELTAS, VEREDAS, aCasa, aLaCalle, afuera, altura, camino, rio } from "./valle";

/** El pueblo frente al vivero: la avenida con sus casonas, la plaza, la iglesia y lo que hay suelto por el valle. */

const TEJA = [[0.4, 0.16, 0.075], [0.34, 0.14, 0.075], [0.44, 0.185, 0.085]],
  PAJA = [0.34, 0.25, 0.11],
  CAL = [[0.8, 0.77, 0.69], [0.72, 0.5, 0.25], [0.79, 0.74, 0.63], [0.62, 0.42, 0.28]],
  ADOBE = [[0.52, 0.34, 0.2], [0.72, 0.67, 0.57], [0.58, 0.4, 0.25], [0.78, 0.72, 0.6], [0.45, 0.29, 0.18]],
  PINTURA = [[0.045, 0.13, 0.27], [0.05, 0.17, 0.12], [0.2, 0.095, 0.04], [0.27, 0.055, 0.045]],
  ZOCALO = [[0.14, 0.21, 0.31], [0.3, 0.13, 0.09], [0.26, 0.22, 0.18], [0.4, 0.25, 0.09]],
  PIEDRA = [0.5, 0.45, 0.37],
  HIERRO = [0.03, 0.04, 0.038],
  MADERA = [0.24, 0.135, 0.065];

/** Las cuatro paredes de un cuerpo de w × d con el centro en (x, z). */
const paredes = (w: number, d: number, x = 0, z = 0): [Pared, Pared, Pared, Pared] => [
  (u, y, k) => [x + u, y, z + d / 2 + k],
  (u, y, k) => [x + w / 2 + k, y, z - u],
  (u, y, k) => [x - u, y, z - d / 2 - k],
  (u, y, k) => [x - w / 2 - k, y, z + u],
];

interface Estilo {
  cal: Color;
  teja: Color;
  paja?: boolean;
  zocalo: Color;
  pintura: Color;
  modelo: number;
  /** cal caída, de 0 a 4 */ gasto: number;
  /** costado que da a una esquina: 1 derecha, 3 izquierda */ esquina?: number;
  fina: boolean;
  /** tejas en relieve: adelante y atrás */ tejas?: readonly [boolean, boolean];
}
function casona(o: Obra, w: number, h: number, d: number, e: Estilo): void {
  const P = paredes(w, d),
    alta = h > 4.4,
    V = (u: number, an = 0.95, clase: Hueco["clase"] = "ventana"): Hueco => ({ u: u * w, y: 0.92, w: an, h: 1.18, clase }),
    puerta = (u: number, an = 1.1): Hueco => ({ u: u * w, y: 0.06, w: an, h: 2.1, clase: "puerta" }),
    frente = alta
      ? [V(-0.33, 1, "reja"), puerta(e.modelo % 2 ? 0 : -0.06, 1.35), V(0.31, 1, "reja"), ...[-0.24, 0, 0.24].map((u): Hueco => ({ u: u * w, y: 2.78, w: 0.98, h: 1.85, clase: "balcon" }))]
      : w < 5
        ? [puerta(-0.18, 0.9), V(0.25, 0.7)]
        : [[V(-0.32), puerta(0), V(0.32)], [puerta(-0.33), V(-0.02), V(0.31)], [V(-0.36, 0.9, "reja"), puerta(-0.13, 1.3), puerta(0.13, 1.3), V(0.36, 0.9, "reja")]][e.fina ? e.modelo % 3 : 0]!,
    atras: Hueco[] = w < 5 ? [] : [-0.28, 0.28].map((u) => ({ u: u * w, y: 1.15, w: 0.75, h: 0.85, clase: "ciega" })),
    lado = (i: number): Hueco[] =>
      e.esquina === i ? [-1.15, 1.15].flatMap((u): Hueco[] => [{ u, y: 0.95, w: 0.85, h: 1.15, clase: "reja" }, ...(alta ? [{ u, y: 3.1, w: 0.8, h: 1.1, clase: "ventana" } as Hueco] : [])]) : [],
    H = [frente, lado(1), atras, lado(3)];
  o.gasto = e.gasto;
  P.forEach((p, i) => {
    const L = i % 2 ? d : w,
      q = H[i]!;
    o.muro(p, -L / 2, L / 2, h, q, e.cal, !(i % 2), i % 2 ? h + d * 0.3 : 0);
    for (const x of q) o.carpinteria(p, x, e.pintura, i === 0 && (alta || e.modelo % 2 === 0) && e.fina, e.fina);
    /* zócalo pintado, que se corta en las puertas */
    let u = -L / 2 - 0.045;
    for (const x of [...q.filter((c) => c.clase === "puerta").sort((a, b) => a.u - b.u), null]) {
      const hasta = x ? x.u - x.w / 2 : L / 2 + 0.045;
      o.cajon(p, u, hasta, -1, 0.52, -0.02, 0.045, e.zocalo, DE.cal, 0.78);
      if (x) u = x.u + x.w / 2;
    }
  });
  o.techo(w, h, d, alta ? 1.02 : 0.6, e.fina ? 0.12 : 0.4, e.paja ? PAJA : e.teja, e.paja ? DE.paja : DE.teja, e.tejas?.[0] ?? false, e.tejas?.[1] ?? false);
  if (alta) o.balcon(P[0], w * 0.74, 2.76, h - 0.74, e.pintura);
}

/** Arco de medio punto: rellena el hueco entre el arco y su dintel. */
function arco(o: Obra, P: Pared, u0: number, u1: number, y0: number, y1: number, k0: number, k1: number, color: Color, tipo: number): void {
  const m = (u0 + u1) / 2,
    r = (u1 - u0) / 2,
    n = 10,
    A = (i: number): [number, number] => [m - Math.cos((i / n) * Math.PI) * r, y0 + Math.sin((i / n) * Math.PI) * Math.min(r, y1 - y0 - 0.02)];
  for (let i = 0; i < n; i++) {
    const [a, b] = A(i),
      [c, d] = A(i + 1);
    o.cara([P(a, b, k1), P(c, d, k1), P(c, y1, k1), P(a, y1, k1)], color, tipo, 0.85);
    o.cara([P(c, d, k0), P(a, b, k0), P(a, y1, k0), P(c, y1, k0)], color, tipo, 0.6);
    o.cara([P(a, b, k0), P(c, d, k0), P(c, d, k1), P(a, b, k1)], color, tipo, [0.4, 0.4, 0.65, 0.65]);
  }
}

function iglesia(o: Obra): void {
  const [x, , , , , h] = IGLESIA as [number, number, number, number, number, number],
    cal = [0.82, 0.785, 0.7],
    W = 11.4,
    D = 7,
    suelo = -0.12;
  o.en(x - 1.6, suelo, 0, 0);
  paredes(W, D).forEach((p, i) => {
    const L = i % 2 ? D : W,
      q: Hueco[] = i % 2 ? [] : [-3.4, 0, 3.4].map((u) => ({ u, y: 2.9, w: 0.75, h: 1.2, clase: "ciega" }));
    o.muro(p, -L / 2, L / 2, h, q, cal, !(i % 2), i % 2 ? h + D * 0.3 : 0);
    for (const v of q) o.carpinteria(p, v, PINTURA[2]!, false, false);
    o.cajon(p, -L / 2 - 0.05, L / 2 + 0.05, -1, 0.6, -0.02, 0.05, PIEDRA, DE.piedra, 0.75);
    if (!(i % 2)) for (const u of [-5.1, -1.7, 1.7, 5.1]) o.cajon(p, u - 0.35, u + 0.35, -1, 3.4, 0, 0.5, cal, DE.cal, 0.85);
  });
  o.techo(W, h, D, 0.4, 0.1, TEJA[0]!, DE.teja, false);
  /* fachada: portada de piedra, ventana del coro y remate */
  o.en(x + 4.4, suelo, 0, Math.PI / 2);
  const F: Pared = (u, y, k) => [u, y, 0.9 + k],
    B: Pared = (u, y, k) => [-u, y, -0.1 - k],
    portada: Hueco = { u: 0, y: 0.12, w: 1.9, h: 3.6, clase: "puerta" },
    coro: Hueco = { u: 0, y: 4.75, w: 0.95, h: 1.15, clase: "ciega" };
  o.muro(F, -1.95, 1.95, 6.7, [portada, coro], cal, false);
  o.muro(B, -1.95, 1.95, 6.7, [], cal, false);
  arco(o, F, -0.95, 0.95, 2.75, 3.73, -0.24, 0.02, PIEDRA, DE.piedra);
  for (const l of [-1, 1]) {
    o.cajon(F, l < 0 ? -0.95 : 0.006, l < 0 ? -0.006 : 0.95, 0.12, 3.7, -0.24, -0.17, [0.15, 0.075, 0.035], DE.tablas, 0.7);
    for (const y of [0.45, 1.3, 2.15]) o.cajon(F, l < 0 ? -0.86 : 0.08, l < 0 ? -0.08 : 0.86, y, y + 0.09, -0.17, -0.14, [0.1, 0.05, 0.025], DE.madera, 0.7);
    /* columnas de la portada */
    const p = F(l * 1.32, 0, 0.12);
    o.torno(p[0], p[2], [[0.24, -0.3], [0.24, 0.35], [0.19, 0.42], [0.15, 0.5], [0.14, 2.9], [0.19, 2.98], [0.24, 3.1], [0.24, 3.3]], PIEDRA, DE.piedra, 0.9, 10);
    o.cajon(F, l * 1.32 - 0.27, l * 1.32 + 0.27, -0.3, 0.3, -0.05, 0.42, PIEDRA, DE.piedra, 0.8);
  }
  o.cajon(F, -0.14, 0.14, 3.62, 4, 0, 0.12, PIEDRA, DE.piedra);
  o.cajon(F, -1.7, 1.7, 4.02, 4.2, -0.02, 0.36, PIEDRA, DE.piedra, 0.9);
  o.cajon(F, -1.6, 1.6, 3.76, 4.02, -0.02, 0.16, PIEDRA, DE.piedra, 0.7);
  o.carpinteria(F, coro, PINTURA[2]!, false, false);
  for (const [a, b, c, d] of [[-0.72, -0.5, 4.6, 6.1], [0.5, 0.72, 4.6, 6.1], [-0.72, 0.72, 5.92, 6.14], [-0.8, 0.8, 4.52, 4.66]] as const) o.cajon(F, a, b, c, d, -0.02, 0.09, PIEDRA, DE.piedra, 0.9);
  o.cajon(F, -2, 2, 6.7, 6.92, -1.05, 0.2, PIEDRA, DE.piedra, 0.95);
  /* remate de curvas y contracurvas */
  const R: [number, number][] = [[-1.95, 6.9], [-1.9, 7.35], [-1.55, 7.45], [-1.3, 7.7], [-1.2, 8.05], [-0.85, 8.2], [-0.6, 8.5], [-0.3, 8.72], [0.3, 8.72], [0.6, 8.5], [0.85, 8.2], [1.2, 8.05], [1.3, 7.7], [1.55, 7.45], [1.9, 7.35], [1.95, 6.9]];
  for (let i = 0; i + 1 < R.length; i++) {
    const [a, b] = R[i]!,
      [c, d] = R[i + 1]!;
    o.cara([F(0, 6.9, 0), F(c, d, 0), F(a, b, 0)], cal, DE.cal, 0.95);
    o.cara([F(0, 6.9, -0.8), F(a, b, -0.8), F(c, d, -0.8)], cal, DE.cal, 0.9);
    o.cara([F(a, b, 0.07), F(c, d, 0.07), F(c, d, -0.87), F(a, b, -0.87)], PIEDRA, DE.piedra);
    o.cara([F(a, b - 0.12, 0.07), F(c, d - 0.12, 0.07), F(c, d, 0.07), F(a, b, 0.07)], PIEDRA, DE.piedra, 0.95);
  }
  const cruz = (u: number, y: number, k: number, e: number): void => {
    o.cajon(F, u - 0.045 * e, u + 0.045 * e, y, y + 1.05 * e, k - 0.035 * e, k + 0.035 * e, HIERRO, DE.liso, 1, true);
    o.cajon(F, u - 0.32 * e, u + 0.32 * e, y + 0.62 * e, y + 0.71 * e, k - 0.035 * e, k + 0.035 * e, HIERRO, DE.liso, 1, true);
  };
  o.cajon(F, -0.2, 0.2, 8.7, 8.98, -0.6, -0.2, PIEDRA, DE.piedra, 1, true);
  cruz(0, 8.98, -0.4, 1);
  for (const l of [-1, 1]) {
    const cx = l * 3.1,
      cz = 0.1,
      T = paredes(2.4, 2.4, cx, cz);
    T.forEach((p, i) => {
      const q: Hueco[] = i ? [] : [{ u: 0, y: 3.3, w: 0.5, h: 1, clase: "ciega" }];
      o.muro(p, -1.2, 1.2, 6.5, q, cal, false);
      for (const v of q) o.carpinteria(p, v, PINTURA[2]!, false, false);
      o.cajon(p, -1.28, 1.28, -1, 0.85, -0.02, 0.08, PIEDRA, DE.piedra, 0.8);
      for (const [y, s] of [[6.5, 0.1], [6.62, 0.2], [9.05, 0.1], [9.17, 0.2]] as const) o.cajon(p, -1.2 - s, 1.2 + s, y, y + 0.12, -0.6, s, PIEDRA, DE.piedra, 0.92);
      /* campanario: cuatro pilares y sus arcos, abierto de lado a lado */
      o.cajon(p, -1.2, -0.62, 6.74, 9.05, -0.58, 0, cal, DE.cal, 0.92, true);
      o.cajon(p, 0.62, 1.2, 6.74, 9.05, -0.58, 0, cal, DE.cal, 0.92, true);
      arco(o, p, -0.62, 0.62, 8.1, 9.05, -0.4, 0, cal, DE.cal);
      o.cajon(p, -0.62, 0.62, 6.74, 7.05, -0.12, -0.02, cal, DE.cal, 0.85, true);
    });
    o.cara([[cx - 1.2, 6.75, cz + 1.2], [cx + 1.2, 6.75, cz + 1.2], [cx + 1.2, 6.75, cz - 1.2], [cx - 1.2, 6.75, cz - 1.2]], cal, DE.cal, 0.6);
    o.caja(cx, 8.35, cz, 1.9, 0.12, 0.12, MADERA, DE.madera, 0.6);
    o.torno(cx, cz, [[0.36, 7.6], [0.33, 7.68], [0.25, 7.85], [0.21, 8.1], [0.16, 8.24], [0, 8.3]], [0.3, 0.2, 0.08], DE.liso, 0.8, 10);
    /* media naranja */
    o.torno(cx, cz, [[1.18, 9.28], [1.14, 9.55], [1, 9.85], [0.78, 10.12], [0.5, 10.32], [0.24, 10.42], [0.2, 10.5], [0.2, 10.75], [0.26, 10.8], [0.1, 10.95], [0, 11]], [0.42, 0.2, 0.105], DE.barro, 1, 12);
    for (const a of [-1, 1]) for (const b of [-1, 1]) o.torno(cx + a * 1.12, cz + b * 1.12, [[0.13, 9.28], [0.13, 9.4], [0.07, 9.48], [0.12, 9.6], [0.1, 9.75], [0, 9.95]], PIEDRA, DE.piedra, 1, 6);
    cruz(cx, 10.98, cz - 0.9, 0.6);
  }
  for (const [y, s] of [[0.0, 0.95], [0.12, 0.5]] as const) o.cajon(F, -2.1 - s, 2.1 + s, -0.6, y, -0.3, s, PIEDRA, DE.losa, 0.95);
}

function farol(o: Obra): void {
  o.torno(0, 0, [[0.17, -0.1], [0.17, 0.12], [0.11, 0.2], [0.125, 0.34], [0.06, 0.48], [0.045, 1.38], [0.066, 1.43], [0.045, 1.5], [0.038, 2.52], [0.075, 2.58], [0.045, 2.64], [0.12, 2.74]], HIERRO, DE.liso, 0.95, 8);
  o.torno(0, 0, [[0.105, 2.74], [0.16, 3.1]], [0.86, 0.78, 0.6], DE.farol, 1, 6);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * 6.28319;
    o.tubo([Math.cos(a) * 0.112, 2.72, -Math.sin(a) * 0.112], [Math.cos(a) * 0.168, 3.12, -Math.sin(a) * 0.168], 0.012, 0.012, HIERRO, DE.liso, 1, 3);
  }
  o.torno(0, 0, [[0.215, 3.09], [0.2, 3.14], [0.1, 3.25], [0.05, 3.34], [0.055, 3.4], [0, 3.5]], HIERRO, DE.liso, 1, 6);
}
function banca(o: Obra): void {
  for (const x of [-0.72, 0.72]) {
    /* el parante sube por detrás de las tablas del respaldo y termina antes que ellas */
    for (const [a, b] of [[[0.2, 0], [0.17, 0.42]], [[-0.27, 0], [-0.219, 0.42]], [[-0.219, 0.42], [-0.312, 0.89]], [[0.2, 0.414], [-0.219, 0.414]]] as const)
      o.tubo([x, a[1], a[0]], [x, b[1], b[0]], 0.022, 0.022, HIERRO, DE.liso, 0.9, 5);
  }
  /* apoyabrazos a los costados, fuera de las tablas */
  for (const x of [-0.885, 0.885]) {
    o.tubo([x, 0.45, 0.17], [x, 0.63, 0.18], 0.018, 0.018, HIERRO, DE.liso, 0.9, 5);
    o.tubo([x, 0.63, 0.2], [x, 0.65, -0.29], 0.02, 0.02, HIERRO, DE.liso, 0.95, 5);
    o.tubo([x, 0.45, 0.17], [x * 0.94, 0.45, 0.15], 0.018, 0.018, HIERRO, DE.liso, 0.85, 5);
    o.tubo([x, 0.65, -0.28], [x * 0.8, 0.65, -0.268], 0.018, 0.018, HIERRO, DE.liso, 0.85, 5);
  }
  for (const z of [-0.15, -0.05, 0.05, 0.15]) o.caja(0, 0.44, z, 1.7, 0.035, 0.085, MADERA, DE.madera);
  for (const [y, z] of [[0.56, -0.205], [0.69, -0.232], [0.82, -0.258]] as const) o.caja(0, y, z, 1.7, 0.095, 0.03, MADERA, DE.madera);
}
function pila(o: Obra): void {
  const P = (r: number, y: number): Punto[] => Array.from({ length: 16 }, (_, k) => [Math.cos((k / 16) * 6.28319) * r, y, -Math.sin((k / 16) * 6.28319) * r]);
  o.torno(0, 0, [[2.75, -0.4], [2.75, 0.13], [1.95, 0.13]], PIEDRA, DE.piedra, 0.9, 16);
  o.torno(0, 0, [[2.05, 0.13], [2.08, 0.22], [1.94, 0.28], [1.94, 0.56], [2.08, 0.62], [2.08, 0.71], [1.74, 0.71], [1.74, 0.4]], PIEDRA, DE.piedra, 0.95, 16);
  o.cara(P(1.76, 0.58), [0.06, 0.13, 0.13], DE.agua, 0.9);
  o.torno(0, 0, [[0.42, 0.4], [0.42, 0.7], [0.25, 0.8], [0.2, 1.25], [0.34, 1.4], [0.86, 1.62], [0.94, 1.72], [0.86, 1.74], [0.2, 1.66]], PIEDRA, DE.piedra, 0.95, 16);
  o.cara(P(0.87, 1.705), [0.06, 0.13, 0.13], DE.agua, 0.9);
  o.torno(0, 0, [[0.16, 1.6], [0.1, 1.95], [0.2, 2.08], [0.3, 2.2], [0.09, 2.26], [0.06, 2.42], [0, 2.48]], PIEDRA, DE.piedra, 1, 10);
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * 6.28319,
      Q = (r: number, y: number): Punto => [Math.cos(a) * r, y, -Math.sin(a) * r];
    o.tubo(Q(0.92, 1.72), Q(1.06, 1.45), 0.014, 0.016, [0.55, 0.63, 0.66], DE.liso, 1, 4);
    o.tubo(Q(1.06, 1.45), Q(1.16, 0.58), 0.016, 0.022, [0.6, 0.68, 0.7], DE.liso, 1, 4);
  }
}

/** Sombra de una casa lejana en el piso: el contorno de su base y de su techo corrido por el sol. */
function silueta(hacia: Vector3, [x, z, giro, w, d]: Casa, h: number, S: number[]): void {
  const c = Math.cos(giro),
    s = Math.sin(giro),
    P: [number, number][] = [];
  for (const [a, b, y] of [[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0], [-1, -1, h - 0.27], [1, -1, h - 0.27], [1, 1, h - 0.27], [-1, 1, h - 0.27], [-1, 0, h + d * 0.3], [1, 0, h + d * 0.3]] as const) {
    const u = a * (w / 2 + (y ? 0.45 : 0)),
      v = b * (d / 2 + (y ? 0.45 : 0));
    P.push([x + u * c + v * s - (hacia.x / hacia.y) * y, z - u * s + v * c - (hacia.z / hacia.y) * y]);
  }
  P.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const borde = (L: [number, number][]): [number, number][] => {
      const B: [number, number][] = [];
      for (const p of L) {
        while (B.length > 1) {
          const a = B[B.length - 2]!,
            b = B[B.length - 1]!;
          if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
          B.pop();
        }
        B.push(p);
      }
      return B.slice(0, -1);
    },
    C = [...borde(P), ...borde([...P].reverse())];
  for (let k = 1; k + 1 < C.length; k++) for (const p of [C[0]!, C[k]!, C[k + 1]!]) S.push(p[0], altura(p[0], p[1]) + 0.06, p[1]);
}

/** Lo que abarca la sombra fija del pueblo: x0, z0, x1, z1. */
export const ZONA_SOMBRA = [-88, -46, -1, 40] as const;

/** Levanta todo, sin pintarlo todavía. */
export function levantar(ligera: boolean): { calle: Obra; campo: Obra } {
  let n = 3;
  const azar = (): number => casilla(n++, 17, 88),
    calle = new Obra(azar),
    campo = new Obra(azar),
    nada: Pared = (u, y, k) => [u, y, k];
  EN_CALLE.forEach(([x, z, giro, w, d, h], i) => {
    calle.en(x, -0.06, z, giro);
    casona(calle, w, h!, d, {
      cal: CAL[(i * 3 + (i > 2 ? 1 : 0)) % 4]!,
      teja: TEJA[i % 3]!,
      zocalo: ZOCALO[(i + 2) % 4]!,
      pintura: PINTURA[(i * 3 + 1) % 4]!,
      gasto: [0, 1, 0, 0, 2, 0, 0, 0, 4, 0][i]!,
      modelo: [1, 0, 2, 0, 2, 0, 0, 1, 0, 1][i]!,
      esquina: i === 0 ? 1 : i === 3 ? 3 : i === 2 ? 3 : i === 5 ? 1 : 0,
      fina: !ligera || i < 6,
      /* las de la plaza quedan a más de cuarenta metros: ahí una teja mide menos que un punto de la pantalla */
      tejas: [i < 6, i === 0 || i === 3],
    });
  });
  calle.gasto = 0;
  iglesia(calle);
  /* calle, veredas con su sardinel, y la plaza: el piso se oscurece al pie de las paredes */
  calle.en(0, 0, 0, 0);
  const piso = ([x0, z0, x1, z1]: readonly number[], y: number, color: Color, tipo: number, X: number[] = [], Z: number[] = [], luz: (x: number, z: number) => number = () => 1): void => {
      calle.cajon(nada, x0!, x1!, y - 1, y - 0.001, z0!, z1!, color, tipo, 0.8, true);
      const xs = [x0!, ...X, x1!],
        zs = [z0!, ...Z, z1!];
      for (let i = 0; i + 1 < xs.length; i++)
        for (let j = 0; j + 1 < zs.length; j++) {
          const Q: Punto[] = [[xs[i]!, y, zs[j + 1]!], [xs[i + 1]!, y, zs[j + 1]!], [xs[i + 1]!, y, zs[j]!], [xs[i]!, y, zs[j]!]];
          calle.cara(Q, color, tipo, Q.map((p) => luz(p[0], p[2])));
        }
    },
    cada = (a: number, b: number, paso: number): number[] => Array.from({ length: Math.round((b - a) / paso) - 1 }, (_, i) => a + ((b - a) * (i + 1)) / Math.round((b - a) / paso)),
    EMPEDRADO = [0.36, 0.33, 0.285],
    LOSA = [0.42, 0.385, 0.325],
    [A, B, C, D, E] = VEREDAS;
  piso(CALLE.cruce, -0.2, EMPEDRADO, DE.empedrado, [-20.1, ...cada(-20.1, -15.1, 1.7), -15.1], cada(-45, 38.6, 2.4), (x) => (x < -20.3 || x > -14.9 ? 0.62 : 1));
  piso(CALLE.avenida, -0.2, EMPEDRADO, DE.empedrado, cada(-50, -20.4, 1.3), [-2.4, ...cada(-2.4, 2.4, 1.2), 2.4], (_, z) => (Math.abs(z) > 2.6 ? 0.62 : 1));
  piso(CALLE.plaza, -0.12, LOSA, DE.losa, cada(-66, -50, 0.9), [-12.4, ...cada(-12.4, 12.4, 0.9), 12.4], (_, z) => (Math.abs(z) > 12.9 ? 0.6 : 1));
  piso(A, -0.04, LOSA, DE.losa, [-13], cada(-8, 8, 1.6));
  piso(B, -0.04, LOSA, DE.losa, [-21.6], cada(-30, -2.7, 1.3));
  piso(C, -0.04, LOSA, DE.losa, [-21.6], cada(2.7, 30, 1.3));
  piso(D, -0.04, LOSA, DE.losa, cada(-50, -22.2, 0.8), [-4.3, -3.6], (_, z) => (z < -4.6 ? 0.52 : 1));
  piso(E, -0.04, LOSA, DE.losa, cada(-50, -22.2, 0.8), [3.6, 4.3], (_, z) => (z > 4.6 ? 0.52 : 1));
  for (const [x, z] of [[-14.45, -3.6], [-14.45, 3.6], [-20.75, -5.2], [-20.75, 5.2], [-30.8, -3], [-30.8, 3], [-39.3, -3], [-39.3, 3], [-49.5, -3], [-49.5, 3], [-20.75, -14], [-20.75, 14], [-54, -4.6], [-54, 4.6], [-62, -4.6], [-62, 4.6]] as const) {
    calle.en(x, x < -50 ? -0.12 : -0.04, z);
    farol(calle);
  }
  for (const [x, z, g] of [[-13.9, -5.2, Math.PI / 2], [-13.9, 5.2, Math.PI / 2], [-55.5, -7.4, 0], [-60.5, -7.4, 0], [-55.5, 7.4, Math.PI], [-60.5, 7.4, Math.PI]] as const) {
    calle.en(x, x < -50 ? -0.12 : -0.04, z, g);
    banca(calle);
  }
  calle.en(-58, -0.12, 0);
  pila(calle);
  for (const [x, z] of JARDINERAS) {
    calle.en(x, -0.12, z);
    for (const p of paredes(1.9, 1.9)) {
      calle.cajon(p, -0.95, 0.95, -0.2, 0.38, -0.22, 0, PIEDRA, DE.piedra, 0.85, true);
      calle.cajon(p, -1, 1, 0.38, 0.45, -0.26, 0.05, PIEDRA, DE.piedra, 1, true);
    }
    calle.cara([[-0.8, 0.34, 0.8], [0.8, 0.34, 0.8], [0.8, 0.34, -0.8], [-0.8, 0.34, -0.8]], [0.08, 0.14, 0.03], DE.hierba, 0.75);
  }

  SUELTAS.forEach(([x, z, giro, w, d, h], i) => {
    campo.en(x, altura(x, z), z, giro);
    casona(campo, w, h ?? 2.7 + azar() * 0.6, d, { cal: ADOBE[i % 5]!, teja: TEJA[i % 3]!, paja: i % 7 === 5, zocalo: [0.27, 0.23, 0.19], pintura: PINTURA[(i * 5 + 2) % 4]!, modelo: i, gasto: [0, 0, 2, 0, 1, 0, 3, 0][i % 8]!, fina: false });
  });
  /* pircas alrededor de los potreros y cerco de palos en el camino */
  const piedra = [0.36, 0.33, 0.29],
    palo = [0.22, 0.15, 0.095],
    piedras = (a: number, b: number): number[] => {
      const k = a + azar() * b;
      return piedra.map((v) => v * k);
    },
    pirca = (o: Obra, x0: number, z0: number, x1: number, z1: number, cerca: boolean): void => {
      const l = Math.hypot(x1 - x0, z1 - z0),
        k = Math.ceil(l / (cerca ? 0.95 : 1.4)),
        giro = -Math.atan2(z1 - z0, x1 - x0);
      for (let i = 0; i < k; i++) {
        const t = (i + 0.5) / k,
          x = x0 + (x1 - x0) * t,
          z = z0 + (z1 - z0) * t;
        if (!cerca && (azar() < 0.05 || aCasa(x, z) < 1.2 || aLaCalle(x, z) < 1 || afuera(x, z) < 3 || Math.abs(z - camino(x)) < 3.5 || Math.abs(z - rio(x)) < 7)) continue;
        const c = piedras(0.8, 0.4),
          h = 0.78 + azar() * 0.16,
          m = l / k;
        o.en(x, altura(x, z) - 0.25, z, giro + (azar() - 0.5) * 0.07);
        o.caja(0, 0, 0, m + 0.1, h, 0.46 + azar() * 0.1, c, DE.pirca, 0.9);
        if (!cerca || ligera) continue;
        /* piedras sueltas encima: el filo del muro no es una regla */
        for (const u of [-0.25, 0.25])
          o.bola([u * m + (azar() - 0.5) * 0.1, h + 0.015, (azar() - 0.5) * 0.1], [0.2 + azar() * 0.08, 0.07 + azar() * 0.06, 0.17 + azar() * 0.07], piedras(0.75, 0.6), DE.piedra, 1, 5, 3);
      }
    };
  for (const [x0, z0, x1, z1] of [
    [-14, 8.8, -14, 35], [-14, -8.8, -14, -45], [-23, 13, -23, 35], [-23, -13, -23, -34], [-23, 13, -47, 13], [-23, -13, -47, -13],
  ] as const)
    pirca(calle, x0, z0, x1, z1, true);
  for (let i = 0; i < 9; i++) {
    const a = azar() * 6.28,
      x = 6 + Math.cos(a) * 88,
      z = Math.sin(a) * 66,
      g = azar() * 3;
    pirca(campo, x, z, x + Math.cos(g) * 24, z + Math.sin(g) * 24, false);
  }
  campo.en(0, 0, 0);
  for (let x = -90; x < 100; x += 2.6) {
    const E = (a: number): Punto => [a, altura(a, camino(a) - 3.1), camino(a) - 3.1],
      p = E(x),
      q = E(x + 2.6);
    /* se abre en la calle, y no cruza ninguna casa */
    if (aLaCalle(p[0], p[2]) < 0.6 || aLaCalle(q[0], q[2]) < 0.6 || aCasa(p[0], p[2]) < 0.4 || aCasa(q[0], q[2]) < 0.4) continue;
    campo.tubo([p[0], p[1] - 0.3, p[2]], [p[0] + (azar() - 0.5) * 0.08, p[1] + 1.08 + azar() * 0.14, p[2]], 0.075, 0.06, palo, DE.madera, 0.95, 6);
    for (const h of [0.45, 0.88]) campo.tubo([p[0], p[1] + h, p[2] + 0.07], [q[0], q[1] + h + (azar() - 0.5) * 0.06, q[2] + 0.07], 0.04, 0.035, palo, DE.madera, 1, 5);
  }
  return { calle, campo };
}

export function pueblo(hacia: Vector3, tex: Record<string, Texture>, ligera: boolean, luz: Uint8Array | null): { mallas: Mesh[]; lejos: Mesh; macetas: Punto[] } {
  const { calle, campo } = levantar(ligera),
    S: number[] = [];
  for (const c of SUELTAS) if (c[0] < ZONA_SOMBRA[0] + 6 || c[0] > ZONA_SOMBRA[2] - 8 || c[1] < ZONA_SOMBRA[1] + 8 || c[1] > ZONA_SOMBRA[3] - 6) silueta(hacia, c, c[5] ?? 3, S);
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(S, 3));
  const lejos = new Mesh(
    g,
    new ShaderMaterial({
      uniforms: { ...uniformesNubes(), haciaSol: { value: hacia } },
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      vertexShader: /* glsl */ `varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1. ); }`,
      fragmentShader: /* glsl */ `varying vec3 vP; ${LUZ} void main() { gl_FragColor = vec4( .02, .026, .035, .5 * nublado( vP.xz ) * exp( - distance( cameraPosition, vP ) * .006 ) ); }`,
    }),
  );
  lejos.name = "sombra de las casas lejanas";
  lejos.frustumCulled = false;
  lejos.matrixAutoUpdate = false;
  lejos.renderOrder = -5;
  return { mallas: [...calle.mallas(hacia, tex, "pueblo", 18, luz), ...campo.mallas(hacia, tex, "casas del valle", 70)], lejos, macetas: calle.macetas };
}
