import { lim, mezcla, suave } from "@motor/suave";
import type { IdTierra } from "../datos/chacra";

/** La forma que cada cultura le dio a su tierra. `a` corre a lo ancho del terreno (0 a 10 m) y `b` de la entrada hacia el fondo (0 a 7 m). */
export const CAMPO = { x0: -3.5, x1: 3.5, z0: -5, z1: 5 } as const,
  LARGO = CAMPO.z1 - CAMPO.z0,
  FONDO = CAMPO.x1 - CAMPO.x0,
  SURCOS = 12,
  ENTRE = LARGO / SURCOS;
/** Costa: una hoya cavada en la arena, y en una esquina un puquio. */
export const HOYA = { hondo: 0.5, /** dónde acaba la cuesta */ pie: 1.05, puquio: { a: 7.75, b: 4.9, r: 1.05, fondo: 0.3, hondo: 0.62 } } as const;
/** Sierra: tres andenes. `muros`: dónde sube cada uno; por el medio pasan las gradas. */
export const ANDEN = { muros: [2.3, 4.65], alto: 0.38, grueso: 0.26, gradas: { a: 5, medio: 0.62, hondo: 0.72 } } as const;
/** Selva: camellones de dos lomos, con agua entre uno y otro. */
export const CAMELLON = { cada: 2 * ENTRE, alto: 0.17, zanja: 0.2, /** la zanja que los une al fondo */ fondo: FONDO - 0.75, /** nivel del agua */ agua: -0.085, tocon: { a: 4.58, b: 5.05, r: 0.17 } } as const;

const trozo = (x: number, z: number): number => {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
/** Manchas suaves, de 0 a 1. */
export const manchas = (x: number, z: number): number => {
  const i = Math.floor(x),
    j = Math.floor(z),
    u = suave(0, 1, x - i),
    v = suave(0, 1, z - j);
  return mezcla(mezcla(trozo(i, j), trozo(i + 1, j), u), mezcla(trozo(i, j + 1), trozo(i + 1, j + 1), u), v);
};
/** 0 en el borde del terreno: ahí se funde con el suelo de alrededor. */
const borde = (a: number, b: number): number =>
  Math.min(suave(0, 0.32, Math.min(a, LARGO - a)), suave(0, 0.35, Math.min(b, FONDO - b)));
const grano = (a: number, b: number): number => (manchas(a * 5, b * 5) - 0.5) * 0.02 + (manchas(a * 13 + 7, b * 13) - 0.5) * 0.012;
const onda = (a: number): number => {
  const ola = -Math.cos((a / ENTRE) * 2 * Math.PI);
  return 0.052 * Math.sign(ola) * Math.abs(ola) ** 0.8;
};
/** El lomo más cercano: ahí se siembra. */
export const lomo = (a: number): number => (lim(Math.floor(a / ENTRE), 0, SURCOS - 1) + 0.5) * ENTRE;

/** Cuánto se ha entrado en la hoya desde su borde, que tiene las esquinas redondas. */
export function enHoya(a: number, b: number): number {
  const R = 1.4,
    x = Math.abs(a - LARGO / 2) - LARGO / 2 + R,
    y = Math.abs(b - FONDO / 2) - FONDO / 2 + R;
  return Math.max(0, R - Math.hypot(Math.max(x, 0), Math.max(y, 0)) - Math.min(Math.max(x, y), 0));
}
const alPuquio = (a: number, b: number): number => Math.hypot(a - HOYA.puquio.a, b - HOYA.puquio.b);
/** La altura de los andenes a esa distancia de la entrada. Sigue igual fuera del terreno: toda la zona sube. */
const andenes = (b: number): number => ANDEN.muros.reduce((h, m) => h + ANDEN.alto * suave(m - 0.05, m + 0.02, b), 0);
/** Altura del suelo de cada tierra en `x`, sin surcos: lo que comparten el terreno y lo que lo rodea. */
export const nivel = (id: IdTierra, x: number): number => (id === "sierra" ? andenes(x - CAMPO.x0) : 0);

function costa(a: number, b: number): number {
  const { hondo, pie, puquio: q } = HOYA,
    d = enHoya(a, b),
    /* la arena que se sacó queda amontonada en el borde */
    monte = 0.1 * suave(0, 0.2, d) * (1 - suave(0.18, 0.5, d)) * (0.7 + 0.6 * manchas(a * 1.7, b * 1.7)),
    r = alPuquio(a, b),
    libre = suave(pie, pie + 0.35, d) * suave(q.r + 0.05, q.r + 0.4, r);
  return (
    monte -
    hondo * suave(0.15, pie, d) -
    q.hondo * lim((q.r - r) / (q.r - q.fondo), 0, 1) +
    onda(a) * libre +
    grano(a, b) * suave(0, 0.3, d)
  );
}
function sierra(a: number, b: number): number {
  const { muros, alto, gradas: g } = ANDEN,
    alMedio = Math.abs(a - g.a);
  let h = andenes(b),
    libre = 1;
  for (const m of muros) {
    const t = b - (m - g.hondo);
    libre *= suave(0.2, 0.42, Math.abs(b - (m - 0.08)));
    if (alMedio < g.medio && t > 0 && b < m + 0.02) h += (alto * Math.min(4, Math.floor((t / g.hondo) * 3) + 1)) / 4 - alto * suave(m - 0.05, m + 0.02, b);
    if (t > -0.3 && b < m + 0.4) libre *= suave(g.medio, g.medio + 0.25, alMedio);
  }
  return h + borde(a, b) * (onda(a) * libre + grano(a, b));
}
/** De 0 en la zanja a 1 sobre el camellón. */
function camellon(a: number, b: number): number {
  const { cada, zanja, fondo } = CAMELLON,
    k = Math.round(a / cada),
    e = k <= 0 || k >= LARGO / cada - 0.01 ? 1 : Math.abs(a - k * cada),
    larga = Math.max(suave(zanja, 0.41, e), 1 - suave(0.4, 0.75, b)),
    cruza = Math.max(suave(zanja * 0.8, 0.4, Math.abs(b - fondo)), 1 - suave(0.4, 0.75, Math.min(a, LARGO - a)));
  return b > fondo ? cruza : Math.min(larga, cruza);
}
function selva(a: number, b: number): number {
  const k = camellon(a, b);
  return borde(a, b) * (mezcla(-0.21, CAMELLON.alto, k) + (onda(a) * 0.45 + grano(a, b)) * k);
}
const PERFIL: Record<IdTierra, (a: number, b: number) => number> = { costa, sierra, selva };
export const perfil = (id: IdTierra): ((a: number, b: number) => number) => PERFIL[id];

/** ¿Se puede sembrar ahí? No en la cuesta de la hoya, ni en el puquio, los muros, las gradas o el agua. */
export function sembrable(id: IdTierra, a: number, b: number): boolean {
  if (id === "costa") return enHoya(a, b) > HOYA.pie + 0.1 && alPuquio(a, b) > HOYA.puquio.r + 0.26;
  if (id === "sierra") {
    const g = ANDEN.gradas;
    return ANDEN.muros.every(
      (m) => (b < m - ANDEN.grueso - 0.2 || b > m + 0.2) && !(Math.abs(a - g.a) < g.medio + 0.16 && b > m - g.hondo - 0.24 && b < m + 0.34),
    );
  }
  const t = CAMELLON.tocon;
  return b < CAMELLON.fondo - 0.45 && Math.hypot(a - t.a, b - t.b) > 0.42;
}
/** ¿Llega ahí el agua de riego? */
export const regable = (id: IdTierra, a: number, b: number): boolean => id !== "costa" || (enHoya(a, b) > HOYA.pie - 0.05 && alPuquio(a, b) > HOYA.puquio.r);
/** Las láminas de agua que llenan los surcos: una por cada altura. [a0, a1, b0, b1, y] */
export const LAMINAS: Record<IdTierra, readonly (readonly [number, number, number, number, number])[]> = {
  costa: (() => {
    const { pie: p, hondo, puquio: q } = HOYA;
    return [
      [p, LARGO - p, p, q.b - q.r, -hondo],
      [p, q.a - q.r, q.b - q.r, FONDO - p, -hondo],
      [q.a + q.r, LARGO - p, q.b - q.r, FONDO - p, -hondo],
    ] as const;
  })(),
  sierra: (() => {
    const { muros: [m, n], grueso: g, alto } = ANDEN;
    return [
      [0.35, LARGO - 0.35, 0.06, m - g, 0],
      [0.35, LARGO - 0.35, m + 0.04, n - g, alto],
      [0.35, LARGO - 0.35, n + 0.04, FONDO - 0.06, 2 * alto],
    ] as const;
  })(),
  selva: [[0.35, LARGO - 0.35, 0.06, FONDO - 0.06, 0]],
};
