import type { Pago } from "../pagos";
import { inicioDelDia } from "./ejemplo";
import { type Articulo, type Datos, hay, POCO, type Venta } from "./libro";

export interface Dia {
  desde: number;
  total: number;
  n: number;
}
export interface Resumen {
  total: number;
  n: number;
  promedio: number;
  dias: Dia[];
  productos: { id: string; n: number; total: number }[];
  pagos: { pago: Pago; n: number; total: number }[];
  web: number;
}
/** Suma en céntimos y devuelve soles. */
const suma = (L: readonly number[]): number => L.reduce((s, x) => s + Math.round(x * 100), 0) / 100;
/** Lo cobrado en los últimos días, contando hoy. Lo anulado y lo que falta cobrar no entra. */
export function resumir(d: Datos, dias: number, ahora: number): Resumen {
  const D: Dia[] = Array.from({ length: dias }, (_, i) => {
      const f = new Date(ahora);
      f.setHours(0, 0, 0, 0);
      f.setDate(f.getDate() - (dias - 1 - i));
      return { desde: f.getTime(), total: 0, n: 0 };
    }),
    V = d.ventas.filter((v) => v.cobrada && v.estado !== "anulada" && v.cuando >= D[0]!.desde),
    P = new Map<string, { n: number; total: number }>(),
    F = new Map<Pago, Venta[]>();
  for (const x of D) {
    const L = V.filter((v) => inicioDelDia(v.cuando) === x.desde);
    x.n = L.length;
    x.total = suma(L.map((v) => v.total));
  }
  for (const v of V) {
    F.set(v.pago, [...(F.get(v.pago) ?? []), v]);
    for (const r of v.renglones) {
      const p = P.get(r.id) ?? { n: 0, total: 0 };
      P.set(r.id, { n: p.n + r.n, total: suma([p.total, r.precio * r.n]) });
    }
  }
  const total = suma(V.map((v) => v.total));
  return {
    total,
    n: V.length,
    promedio: V.length ? Math.round((total * 100) / V.length) / 100 : 0,
    dias: D,
    productos: [...P].map(([id, x]) => ({ id, ...x })).sort((a, b) => b.total - a.total),
    pagos: [...F]
      .map(([pago, L]) => ({ pago, n: L.length, total: suma(L.map((v) => v.total)) }))
      .sort((a, b) => b.total - a.total),
    web: V.filter((v) => v.canal === "web").length,
  };
}
export const porAtender = (d: Datos): Venta[] =>
  d.ventas.filter((v) => v.estado === "por-preparar" || v.estado === "lista").sort((a, b) => a.cuando - b.cuando);
export const porReponer = (d: Datos, C: ReadonlyMap<string, Articulo>): Articulo[] =>
  [...C.values()].filter((a) => hay(d, a.id) <= POCO).sort((a, b) => hay(d, a.id) - hay(d, b.id));
const llano = (t: string): string => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** Busca por palabras sueltas, sin importar tildes. */
export function buscar(L: readonly Articulo[], t: string): Articulo[] {
  const W = llano(t).split(/\s+/).filter(Boolean);
  return L.filter((a) => {
    const x = llano(`${a.nombre} ${a.grupo} ${a.busca ?? ""} ${a.id}`);
    return W.every((w) => x.includes(w));
  });
}
