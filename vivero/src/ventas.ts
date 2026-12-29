import type { Articulo } from "@motor/ventas/libro";
import { crearCaja } from "@motor/ventas/caja";
import { LibroLocal } from "@motor/ventas/guardado";
import { PRODUCTOS, ZONAS } from "./datos/productos";

export const ARTICULOS: Articulo[] = PRODUCTOS.map((p) => ({
  id: p.id,
  nombre: p.nombre,
  precio: p.precio,
  grupo: ZONAS[p.zona],
  busca: [p.cientifico, p.busca, p.quechua].filter(Boolean).join(" "),
}));
/** El libro de ventas de Tierra Suelta: suyo, aparte del de cualquier otra tienda. */
export const libro = new LibroLocal("tierra-suelta:libro", ARTICULOS);
/** Lo que se cobra en el mostrador. */
export const caja = crearCaja(libro, "tierra-suelta");
