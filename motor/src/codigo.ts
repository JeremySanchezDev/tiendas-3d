/** El código QR de cada producto. Es un enlace a ese producto: lo abre la cámara de cualquier celular, y el sistema de ventas saca de él qué se está pasando. */
export const TIENDAS = { "tierra-suelta": "Tierra Suelta", "tornillo-suelto": "Tornillo Suelto" } as const;
export type IdTienda = keyof typeof TIENDAS;
/** Donde están publicadas. Va fijo: un código impreso tiene que servir aunque la tienda se abra desde otro sitio. */
export const WEB = "https://jeremysanchezdev.github.io/tiendas-3d/";
/** El nombre del producto dentro del enlace. */
const CLAVE = "p";
export const enlaceDe = (tienda: IdTienda, id: string): string => `${WEB}${tienda}/?${CLAVE}=${id}`;

/** Lo que dice un código: un producto de aquí, o por qué no sirve. */
export type Lectura = { id: string } | { falta: string };
/** Solo letras y números. Un lector que escribe como teclado cambia los signos si el equipo está en español («/» sale «-», «:» sale «Ñ»), pero nunca las letras. */
const pelado = (t: string): string => t.toLowerCase().replace(/[^a-z0-9]/g, "");
/** Lee lo que entrega una cámara o un lector. null: no es un código, es una búsqueda cualquiera. */
export function leerCodigo(texto: string, tienda: IdTienda, ids: Iterable<string>): Lectura | null {
  const t = pelado(texto);
  if (!/^https?/.test(t)) return null;
  const de = (q: IdTienda): string => pelado(q) + CLAVE,
    otra = (Object.keys(TIENDAS) as IdTienda[]).find((q) => q !== tienda && t.includes(de(q)));
  if (otra) return { falta: `Ese código es de ${TIENDAS[otra]}, no de ${TIENDAS[tienda]}.` };
  for (const id of ids) if (t.endsWith(de(tienda) + pelado(id))) return { id };
  return { falta: `Ese código no es de un producto de ${TIENDAS[tienda]}.` };
}
/** El producto con el que se abrió la página al escanear su código. "": venía uno, pero no existe. null: no venía ninguno. */
export function escaneado(busqueda: string, existe: (id: string) => boolean): string | null {
  const id = new URLSearchParams(busqueda).get(CLAVE);
  return id === null ? null : existe(id) ? id : "";
}
