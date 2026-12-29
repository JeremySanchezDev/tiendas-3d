import type { Articulo } from "@motor/ventas/libro";
import { ARMADO } from "./datos/pedido";
import { CATEGORIAS, ORDEN, PRODUCTOS, resumen } from "./datos/productos";

/** El armado se cobra como un producto más, pero no sale de ningún estante. */
export const SERVICIO = "armado";
export const ARTICULOS: Articulo[] = [
  ...ORDEN.flatMap((c) =>
    PRODUCTOS.filter((p) => p.categoria === c).map((p) => ({
      id: p.id,
      nombre: p.nombre,
      precio: p.precio,
      grupo: CATEGORIAS[c].nombre,
      busca: `${p.busca} ${resumen(p)}`,
    })),
  ),
  {
    id: SERVICIO,
    nombre: "Armado y prueba",
    precio: ARMADO,
    grupo: "Servicios",
    busca: "armar ensamblar instalar mano de obra",
    servicio: true,
  },
];
