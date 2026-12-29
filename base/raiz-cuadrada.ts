import { ARTICULOS } from "../vivero/src/articulos";
import { costoEnvio } from "../vivero/src/datos/pedido";
import { servicio } from "./servicio";

export default servicio(ARTICULOS, (suma) => costoEnvio(suma, "envio"));
