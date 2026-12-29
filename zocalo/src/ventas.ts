import { crearCaja } from "@motor/ventas/caja";
import { abrirLibro } from "@motor/ventas/abrir";
import { ARTICULOS, SERVICIO } from "./articulos";

export { ARTICULOS, SERVICIO };
/** La app del celular, para vender y para comprar. */
export const APP = "https://github.com/JeremySanchezDev/al-cubo-app/releases/latest/download/al-cubo.apk";
/** El libro de ventas de Al Cubo: suyo, aparte del de cualquier otra tienda. La llave conserva el nombre anterior de la tienda para no perder lo ya guardado. */
export const libro = abrirLibro("al-cubo", "tornillo-suelto:libro", ARTICULOS);
/** Lo que se cobra en el mostrador. */
export const caja = crearCaja(libro, "al-cubo");
/** El armado se ve como lo que es: una computadora entera. */
export const retrato = (id: string): string => `retratos/${id === SERVICIO ? "gabinete-m" : id}.webp`;
