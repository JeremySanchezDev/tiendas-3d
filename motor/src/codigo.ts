/** El código QR de cada producto. Es un enlace a ese producto: lo abre la cámara de cualquier celular, y el sistema de ventas saca de él qué se está pasando. */
export const TIENDAS = { "raiz-cuadrada": "Raíz Cuadrada", "al-cubo": "Al Cubo" } as const;
export type IdTienda = keyof typeof TIENDAS;
/** Cómo se llamaba antes cada una: las etiquetas ya impresas con ese nombre siguen sirviendo. */
const ANTES: Record<IdTienda, string> = { "raiz-cuadrada": "tierra-suelta", "al-cubo": "tornillo-suelto" };
/** Donde están publicadas. Va fijo: un código impreso tiene que servir aunque la tienda se abra desde otro sitio. */
export const WEB = "https://jeremysanchezdev.github.io/tiendas-3d/";
/** El nombre del producto dentro del enlace. */
const CLAVE = "p";
export const enlaceDe = (tienda: IdTienda, id: string): string => `${WEB}${tienda}/?${CLAVE}=${id}`;
/** El sistema de ventas con una caja ya abierta. La clave va tras #: el navegador no la envía a ningún servidor ni la deja en registros. */
export const enlaceCaja = (tienda: IdTienda, clave: string): string => `${WEB}${tienda}/ventas/#caja=${clave}`;
/** Para quien compra con la app: la tienda, con la clave que deja pedir pero no abre la caja. */
export const enlaceTienda = (tienda: IdTienda, clave: string): string => `${WEB}${tienda}/#tienda=${clave}`;
/** El código que muestra quien viene a recoger: abre su pedido en el sistema de ventas. */
export const enlacePedido = (tienda: IdTienda, numero: string): string => `${WEB}${tienda}/ventas/#pedido=${numero}`;
export const pedidoDe = (ancla: string): string | null => /^#pedido=(R\d{4}-[A-Z]{3})$/.exec(ancla)?.[1] ?? null;
export const cajaDe = (ancla: string): string | null => /^#caja=([\w-]{32,64})$/.exec(ancla)?.[1] ?? null;

/** Lo que dice un código: un producto de aquí, o por qué no sirve. */
export type Lectura = { id: string } | { falta: string };
/** Solo letras y números. Un lector que escribe como teclado cambia los signos si el equipo está en español («/» sale «-», «:» sale «Ñ»), pero nunca las letras. */
const pelado = (t: string): string => t.toLowerCase().replace(/[^a-z0-9]/g, "");
/** Lee lo que entrega una cámara o un lector. null: no es un código, es una búsqueda cualquiera. */
export function leerCodigo(texto: string, tienda: IdTienda, ids: Iterable<string>): Lectura | null {
  const t = pelado(texto);
  if (!/^https?/.test(t)) return null;
  const de = (q: IdTienda): string[] => [q, ANTES[q]].map((n) => pelado(n) + CLAVE),
    otra = (Object.keys(TIENDAS) as IdTienda[]).find((q) => q !== tienda && de(q).some((d) => t.includes(d)));
  if (otra) return { falta: `Ese código es de ${TIENDAS[otra]}, no de ${TIENDAS[tienda]}.` };
  for (const id of ids) if (de(tienda).some((d) => t.endsWith(d + pelado(id)))) return { id };
  return { falta: `Ese código no es de un producto de ${TIENDAS[tienda]}.` };
}
/** El producto con el que se abrió la página al escanear su código. "": venía uno, pero no existe. null: no venía ninguno. */
export function escaneado(busqueda: string, existe: (id: string) => boolean): string | null {
  const id = new URLSearchParams(busqueda).get(CLAVE);
  return id === null ? null : existe(id) ? id : "";
}
