import { crearCaja } from "@motor/ventas/caja";
import { LibroLocal } from "@motor/ventas/guardado";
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
/** El libro de ventas de Tornillo Suelto: suyo, aparte del de cualquier otra tienda. */
export const libro = new LibroLocal("tornillo-suelto:libro", ARTICULOS);
/** Lo que se cobra en el mostrador. */
export const caja = crearCaja(libro, "tornillo-suelto");
/** El armado se ve como lo que es: una computadora entera. */
export const retrato = (id: string): string => `retratos/${id === SERVICIO ? "gabinete-m" : id}.webp`;
