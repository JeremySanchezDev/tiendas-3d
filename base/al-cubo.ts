import { ARTICULOS } from "../zocalo/src/articulos";
import { costoEnvio } from "../zocalo/src/datos/pedido";
import { servicio } from "./servicio";

export default servicio(ARTICULOS, (suma) => costoEnvio(suma, "envio"));
