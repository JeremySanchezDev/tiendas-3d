/** La cifra sola, con dos decimales solo cuando hacen falta: 65, 12.50, 1,249.90 */
export function cifra(n: number): string {
  const c = Math.abs(Math.round(n * 100)),
    d = c % 100;
  return String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+$)/g, ",") + (d ? "." + String(d).padStart(2, "0") : "");
}
/** S/ 65. El espacio no se parte: la cifra nunca queda sola en otra línea. */
export const soles = (n: number): string => `${Math.round(n * 100) < 0 ? "-" : ""}S/\u00a0${cifra(n)}`;
export interface Linea {
  id: string;
  n: number;
}
export const unidades = (L: readonly Linea[]): number => L.reduce((s, l) => s + l.n, 0);
/** Pone n unidades de un producto (0 lo quita). */
export function poner(L: readonly Linea[], id: string, n: number, tope = 20): Linea[] {
  const k = Math.max(0, Math.min(tope, Math.floor(n) || 0));
  if (!k) return L.filter((l) => l.id !== id);
  return L.some((l) => l.id === id) ? L.map((l) => (l.id === id ? { id, n: k } : l)) : [...L, { id, n: k }];
}
export const cuantos = (L: readonly Linea[], id: string): number => L.find((l) => l.id === id)?.n ?? 0;
/** Suma en céntimos para no arrastrar decimales. */
export const total = (L: readonly Linea[], precio: (id: string) => number): number =>
  L.reduce((s, l) => s + Math.round(precio(l.id) * 100) * l.n, 0) / 100;
/** Lee un carrito guardado descartando lo que no se entienda. */
export function leerCarro(t: string | null, existe: (id: string) => boolean): Linea[] {
  try {
    const j: unknown = JSON.parse(t ?? "[]");
    if (!Array.isArray(j)) return [];
    let L: Linea[] = [];
    for (const x of j)
      if (x && typeof x.id === "string" && Number.isFinite(x.n) && existe(x.id))
        L = poner(L, x.id, cuantos(L, x.id) + x.n);
    return L;
  } catch {
    return [];
  }
}
