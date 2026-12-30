import type { Articulo } from "@motor/ventas/libro";
import { PRODUCTOS, sencilla, ZONAS } from "./datos/productos";

/** Lo que se vende en Raíz Cuadrada. */
export const ARTICULOS: Articulo[] = PRODUCTOS.map((p) => ({
  id: p.id,
  nombre: p.nombre,
  precio: p.precio,
  grupo: ZONAS[p.zona],
  ...(sencilla(p.id) ? { nuevo: 12 } : {}),
  busca: [p.cientifico, p.busca, p.quechua].filter(Boolean).join(" "),
}));
