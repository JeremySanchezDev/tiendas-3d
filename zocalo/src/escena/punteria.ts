import { type PerspectiveCamera, Ray, Vector3 } from "three";
import type { Aparcado } from "@motor/aparcado";
import type { Punto } from "@motor/choques";
import type { Selector } from "@motor/seleccion";
import type { IdNota } from "../datos/notas";
import type { IdPersona } from "../datos/personas";
import { BANCA, cuerpoDe, type Equipo, type Modulo, MOSTRADOR, plano, type Unidad } from "../datos/plano";

/** Muebles que tapan el piso y lo que hay detrás. */
interface Bloque {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
  que: "estante" | "carro" | "caja" | "mesa" | "pila" | "nota" | "otro";
  modulo?: Modulo;
  nota?: IdNota;
}
export type Bajo =
  | { que: "unidad"; unidad: Unidad }
  | { que: "equipo"; equipo: Equipo }
  | { que: "estante"; modulo: Modulo; x: number }
  | { que: "caja" }
  | { que: "carro" }
  | { que: "mesa" }
  | { que: "pila" }
  | { que: "nota"; nota: IdNota }
  | { que: "persona"; quien: IdPersona }
  | { que: "piso"; p: Punto }
  | { que: "nada" };
/** Los equipos de la isla van en el mismo selector, a partir de este número. */
export const EQUIPOS = 10000;

const S = plano.sala,
  M = plano.mesa,
  I = plano.isla,
  G = plano.guia,
  T = plano.tarima,
  bloque = (q: { x: number; z: number; ancho: number; fondo: number; alto: number }, que: Bloque["que"]): Bloque => ({
    x0: q.x - q.ancho / 2,
    x1: q.x + q.ancho / 2,
    y0: 0,
    y1: q.alto,
    z0: q.z - q.fondo / 2,
    z1: q.z + q.fondo / 2,
    que,
  });
const BLOQUES: Bloque[] = [
  ...plano.modulos.map((m) => ({ ...bloque(cuerpoDe(m), "estante"), modulo: m })),
  bloque(MOSTRADOR, "caja"),
  /* el letrero sobre el mostrador */ {
    x0: MOSTRADOR.x - 0.86,
    x1: MOSTRADOR.x + 0.86,
    y0: 2.1,
    y1: 2.5,
    z0: S.z1 - 0.05,
    z1: S.z1,
    que: "caja",
  },
  bloque(BANCA, "otro"),
  {
    x0: M.x - M.fondo / 2,
    x1: M.x + M.fondo / 2,
    y0: 0,
    y1: M.alto,
    z0: M.z - M.ancho / 2,
    z1: M.z + M.ancho / 2,
    que: "mesa",
  },
  /* el monitor también lleva a la mesa */ {
    x0: 5.96,
    x1: 6.12,
    y0: M.alto,
    y1: 1.5,
    z0: -0.29,
    z1: 0.29,
    que: "mesa",
  },
  {
    x0: I.x - I.fondo / 2,
    x1: I.x + I.fondo / 2,
    y0: 0,
    y1: I.alto,
    z0: I.z - I.ancho / 2,
    z1: I.z + I.ancho / 2,
    que: "otro",
  },
  {
    x0: T.x - T.lado / 2,
    x1: T.x + T.lado / 2,
    y0: 0,
    y1: T.alto + 0.5,
    z0: T.z - T.lado / 2,
    z1: T.z + T.lado / 2,
    que: "pila",
  },
  { x0: S.x1 - 0.02, x1: S.x1 + 0.02, y0: 0.12, y1: 3.27, z0: S.z0, z1: S.z1, que: "nota", nota: "mural" },
  {
    x0: G.x - G.ancho / 2,
    x1: G.x + G.ancho / 2,
    y0: G.y - G.alto / 2,
    y1: G.y + G.alto / 2,
    z0: S.z0,
    z1: S.z0 + 0.04,
    que: "nota",
    nota: "guia",
  },
];

/** El carro donde lo dejaron: la caja recta que lo encierra, esté como esté girado. */
function bloqueDe({ p, giro, m }: Aparcado): Bloque {
  const s = Math.abs(Math.sin(giro)),
    c = Math.abs(Math.cos(giro)),
    x = m.mx * c + m.mz * s,
    z = m.mx * s + m.mz * c;
  return { x0: p.x - x, x1: p.x + x, y0: 0, y1: 0.95, z0: p.z - z, z1: p.z + z, que: "carro" };
}
const NDC = new Vector3();
export function rayoDe(cam: PerspectiveCamera, x: number, y: number, ancho: number, alto: number): Ray {
  const o = new Vector3().setFromMatrixPosition(cam.matrixWorld);
  return new Ray(
    o,
    NDC.set((x / ancho) * 2 - 1, 1 - (y / alto) * 2, 0.5)
      .unproject(cam)
      .sub(o)
      .normalize()
      .clone(),
  );
}
function choca(r: Ray, b: Bloque): number {
  let n = -Infinity,
    f = Infinity;
  for (const [k, lo, hi] of [
    ["x", b.x0, b.x1],
    ["y", b.y0, b.y1],
    ["z", b.z0, b.z1],
  ] as const) {
    const i = 1 / r.direction[k],
      s = (lo - r.origin[k]) * i,
      t = (hi - r.origin[k]) * i;
    n = Math.max(n, Math.min(s, t));
    f = Math.min(f, Math.max(s, t));
  }
  return f > Math.max(n, 0) ? Math.max(n, 0) : Infinity;
}

/** Qué hay bajo un punto de la pantalla. El dedo es menos fino que el ratón: se le da un margen. */
export function apuntar(
  r: Ray,
  sel: Selector,
  unidades: readonly Unidad[],
  tactil: boolean,
  gente: { quien: IdPersona; t: number } | null = null,
  carro: Aparcado | null = null,
): Bajo {
  const a = sel.lanza(r, tactil ? 0.012 : 0, 18);
  let t = Infinity,
    b: Bloque | null = null;
  for (const q of carro ? [...BLOQUES, bloqueDe(carro)] : BLOQUES) {
    const d = choca(r, q);
    if (d < t) {
      t = d;
      b = q;
    }
  }
  const piso = r.direction.y < -0.02 ? -r.origin.y / r.direction.y : Infinity;
  if (gente && gente.t < Math.min(t, piso, a?.t ?? Infinity)) return { que: "persona", quien: gente.quien };
  // una caja está dentro de su estante: gana si el rayo la toca antes de llegar a la pared del mueble
  if (a && (a.exacto ? a.t < t + 0.56 : a.t < t + 0.2))
    return a.id >= EQUIPOS
      ? { que: "equipo", equipo: plano.equipos[a.id - EQUIPOS]! }
      : { que: "unidad", unidad: unidades[a.id]! };
  if (b && t < piso) {
    if (b.modulo) return { que: "estante", modulo: b.modulo, x: r.origin.x + r.direction.x * t };
    if (b.nota) return { que: "nota", nota: b.nota };
    return b.que === "caja" || b.que === "carro" || b.que === "mesa" || b.que === "pila"
      ? { que: b.que }
      : { que: "nada" };
  }
  if (piso > 26) return { que: "nada" };
  const p = { x: r.origin.x + r.direction.x * piso, z: r.origin.z + r.direction.z * piso };
  return p.x > S.x0 && p.x < S.x1 && p.z > S.z0 && p.z < S.z1 ? { que: "piso", p } : { que: "nada" };
}
