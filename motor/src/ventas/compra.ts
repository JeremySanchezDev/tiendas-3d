import { soles, total } from "../dinero";
import { impide, type Pago, PAGOS, POR_DIA } from "../pagos";
import { conQue } from "./caja";
import type { Libro } from "./guardado";
import { hay, numeroLibre, POCO } from "./libro";

export const COMO: Record<Pago, string> = {
  yape: "Te pago con Yape.",
  plin: "Te pago con Plin.",
  tarjeta: "¿Aceptas tarjeta?",
  banco: "Te hago una transferencia.",
  recibir: "",
};
/** Así se lee en el sistema lo que se pagó antes de llegar a la caja. */
export const desdeLaApp = (p: Pago): string => `${PAGOS[p].nombre}, desde la app`;
/** Con lo que de verdad se pagaría ese total: nadie saca de la cartera miles de soles. */
export const medio = (p: Pago, t: number): Pago =>
  impide(p, t) ? "tarjeta" : p === "recibir" && t > POR_DIA ? "banco" : p;
/** Cómo paga alguien ese total y, si es en efectivo, con cuánto. */
export function formaDePago(t: number, azar: () => number): { pago: Pago; da: number } {
  const p = azar(),
    pago = medio(p < 0.36 ? "recibir" : p < 0.68 ? "yape" : p < 0.84 ? "plin" : "tarjeta", t),
    B = conQue(t),
    L = B.length > 1 ? B.slice(1) : B;
  return { pago, da: pago === "recibir" ? L[Math.min(L.length - 1, Math.floor(azar() * L.length))]! : 0 };
}
/** Lo que se dice y se hace en la caja cuando alguien de la tienda compra por su cuenta. */
export interface Compra {
  son: string;
  paga: string;
  /** ya la pagó desde su celular: muestra su código y quien cobra solo comprueba */ app?: true;
  /** La anota en el libro. false: ya no quedaba. */ cobrar(): Promise<boolean>;
}
/** Los clientes de la tienda no se llevan lo último: eso queda para quien visita. */
export const alcanza = (libro: Libro, id: string): boolean => hay(libro.ver(), id) > POCO + 1;
/** Cuántos pagan desde la app, de los que no usan efectivo. */
const CON_APP = 0.6;
export function compraDe(libro: Libro, cliente: string, id: string, azar: () => number = Math.random): Compra {
  const renglones = [{ id, n: 1 }],
    t = total(renglones, (x) => libro.catalogo.get(x)?.precio ?? 0),
    { pago, da } = formaDePago(t, azar),
    app = pago !== "recibir" && azar() < CON_APP;
  return {
    ...(app ? { app: true as const } : {}),
    son: app ? `${libro.catalogo.get(id)?.nombre ?? "Todo"}, ${soles(t)}. Está pagado.` : `Son ${soles(t)}.`,
    paga: pago === "recibir" ? `Toma ${soles(da)}.` : COMO[pago],
    async cobrar() {
      const numero = numeroLibre(libro.ver(), "mostrador", Date.now()),
        pedido = { numero, canal: "mostrador", cliente, renglones, pago, ...(da ? { recibido: da } : {}), ...(app ? { detalle: desdeLaApp(pago) } : {}) } as const;
      return (await libro.hacer({ t: "vender", pedido })).bien;
    },
  };
}
