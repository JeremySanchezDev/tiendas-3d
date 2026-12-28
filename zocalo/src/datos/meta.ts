import type { Tramo } from "@motor/ui/Meta";
import { type Categoria, CATEGORIAS } from "./productos";

/** A qué se viene: conocer las piezas, aprender a armar y armar la propia. */
export const TITULO = "Aprende a armar tu PC";
export interface Logros {
  /** tipos de pieza que ya se vieron de cerca */ vistas: Categoria[];
  /** terminó la clase */ clase: boolean;
  /** armó y encendió una con sus piezas */ propia: boolean;
}
export const SIN_LOGROS: Logros = { vistas: [], clase: false, propia: false };
export const LAS_OCHO = Object.keys(CATEGORIAS) as Categoria[];
/** Lo guardado en otra visita. Lo que no se entienda se deja fuera. */
export function revivirLogros(j: unknown): Logros {
  const q = (j && typeof j === "object" ? j : {}) as Partial<Record<keyof Logros, unknown>>,
    v = Array.isArray(q.vistas) ? q.vistas : [];
  return { vistas: LAS_OCHO.filter((c) => v.includes(c)), clase: q.clase === true, propia: q.propia === true };
}
export const tramos = (l: Logros): Omit<Tramo, "hacer">[] => [
  {
    id: "conocer",
    nombre: "Conoce las ocho piezas",
    detalle: "Toma una de cada tipo y mira qué hace y en qué fijarte al elegirla.",
    va: l.vistas.length,
    de: LAS_OCHO.length,
    boton: "Ver la siguiente",
    empieza: "Empezar",
  },
  {
    id: "clase",
    nombre: "Arma una paso a paso",
    detalle: "Una clase en la mesa: dónde va cada pieza, en qué orden y qué errores evitar.",
    va: l.clase ? 1 : 0,
    de: 1,
    boton: "Ir a la clase",
  },
  {
    id: "propia",
    nombre: "Enciende la tuya",
    detalle: "Elige tus piezas, revisa que encajen y ármala hasta que prenda.",
    va: l.propia ? 1 : 0,
    de: 1,
    boton: "Elegir mis piezas",
  },
];
export const LOGRO =
  "Lo lograste: conoces las piezas, sabes en qué orden van y armaste una que enciende. Ya puedes hacerlo con una de verdad.";
