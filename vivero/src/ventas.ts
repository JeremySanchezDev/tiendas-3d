import { crearCaja } from "@motor/ventas/caja";
import { abrirLibro } from "@motor/ventas/abrir";
import { ARTICULOS } from "./articulos";

export { ARTICULOS };
/** El libro de ventas de Raíz Cuadrada: suyo, aparte del de cualquier otra tienda. La llave conserva el nombre anterior de la tienda para no perder lo ya guardado. */
export const libro = abrirLibro("raiz-cuadrada", "tierra-suelta:libro", ARTICULOS);
/** Lo que se cobra en el mostrador. */
export const caja = crearCaja(libro, "raiz-cuadrada");
