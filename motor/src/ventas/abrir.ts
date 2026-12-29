import type { IdTienda } from "../codigo";
import { type Libro, LibroLocal } from "./guardado";
import type { Articulo } from "./libro";
import { LibroEnNube } from "./nube";

/** Dónde está el servicio de ventas. Lleva {tienda}, porque cada tienda tiene el suyo y su base; vacía, todo queda en el navegador. */
const PATRON: string = import.meta.env?.VITE_VENTAS ?? "";

export function abrirLibro(tienda: IdTienda, llave: string, articulos: readonly Articulo[]): Libro {
  return PATRON
    ? new LibroEnNube(PATRON.replace("{tienda}", tienda), llave, articulos)
    : new LibroLocal(llave, articulos);
}
