import { cuantos, type Linea } from "@motor/dinero";
import { esDe, existe, producto } from "./productos";

/** Una computadora que se armó en la mesa y ya va entera en el carrito. Sus piezas siguen contando en el pedido. */
export interface Armada {
  readonly k: number;
  readonly ids: readonly string[];
}
const cuenta = (ids: readonly string[], id: string): number => ids.reduce((n, x) => n + (x === id ? 1 : 0), 0);
/** Cuántas unidades de ese producto van dentro de computadoras armadas. */
export const dentroDe = (A: readonly Armada[], id: string): number => A.reduce((n, a) => n + cuenta(a.ids, id), 0);
/** Lo que va en su caja: el pedido sin lo que ya está armado. */
export const sueltas = (L: readonly Linea[], A: readonly Armada[]): Linea[] =>
  A.length ? L.map((l) => ({ id: l.id, n: l.n - dentroDe(A, l.id) })).filter((l) => l.n > 0) : [...L];
/** Las que siguen enteras: si del pedido se quitó una de sus piezas, esa ya no lo está. */
export const vigentes = (L: readonly Linea[], A: readonly Armada[]): Armada[] =>
  A.reduce<Armada[]>((S, a) => {
    const T = [...S, a];
    return a.ids.every((id) => cuantos(L, id) >= dentroDe(T, id)) ? T : S;
  }, []);
export const gabineteDe = (a: Armada): string | undefined => a.ids.find((id) => esDe(producto(id), "gabinete"));
export function leerArmadas(t: string | null, L: readonly Linea[]): Armada[] {
  try {
    const j: unknown = JSON.parse(t ?? "[]");
    if (!Array.isArray(j)) return [];
    return vigentes(
      L,
      j.flatMap((x: Partial<Armada> | null, k) =>
        Array.isArray(x?.ids) && x.ids.length && x.ids.every((id) => typeof id === "string" && existe(id))
          ? [{ k: k + 1, ids: x.ids as string[] }]
          : [],
      ),
    );
  } catch {
    return [];
  }
}
