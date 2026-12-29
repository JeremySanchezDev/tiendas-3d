import type { Libro } from "./guardado";
import { aDomicilio, type Venta } from "./libro";

/** Los pedidos que llegan de un celular y se recogen aquí, en la tienda 3D. */
const enEspera =
  (estado: Venta["estado"]) =>
  (V: readonly Venta[]): Venta | undefined =>
    V.findLast((v) => v.canal === "web" && v.estado === estado && !v.ejemplo && !aDomicilio(v));
/** El que ya está listo en el mostrador. */
export const porRecoger = enEspera("lista");
/** Lo hizo un celular unido a esta tienda, que no manda el nombre de nadie. */
const deCelular = (v: Venta): boolean => v.cliente === "Pedido web";
/** Lo que se tarda en prepararlo si nadie más lo hace antes. */
export const PREPARA = 20_000;

/** Quien atiende prepara lo que llega y avisa cuando está listo. Devuelve la ronda, para darla también al dejar de atender. */
export function prepararPedidos(
  libro: Libro,
  al: {
    /** quien visita está en la caja: los ve y los prepara ahí */ atiende(): boolean;
    llegar(): void;
    estar(v: Venta): void;
  },
): () => void {
  const llegaron = new Set(libro.ver().ventas.map((v) => v.numero)),
    contados = new Set(
      libro
        .ver()
        .ventas.filter((v) => v.estado === "lista")
        .map((v) => v.numero),
    ),
    ronda = (): void => {
      const V = libro.ver().ventas,
        nuevo = enEspera("por-preparar")(V.filter((v) => deCelular(v) && !llegaron.has(v.numero))),
        listo = porRecoger(V);
      for (const v of V) llegaron.add(v.numero);
      if (al.atiende()) return;
      if (nuevo) {
        const { numero } = nuevo;
        al.llegar();
        setTimeout(() => {
          if (!al.atiende()) void libro.hacer({ t: "avanzar", numero, de: "por-preparar" });
        }, PREPARA);
      } else if (listo && !contados.has(listo.numero)) {
        contados.add(listo.numero);
        al.estar(listo);
      }
    };
  libro.oir(ronda);
  return ronda;
}
/** Se entrega. Lo que faltaba pagar se paga ahí mismo. */
export const entregar = (libro: Libro, v: Venta): ReturnType<Libro["hacer"]> =>
  libro.hacer({ t: "avanzar", numero: v.numero, de: "lista", ...(v.cobrada ? {} : { pago: "recibir" }) });
/** Quien escaneó con la cámara el código para clientes llegó a la web: ese código se lee desde la app. */
export function vinoPorLaApp(): boolean {
  if (!location.hash.startsWith("#tienda=")) return false;
  history.replaceState(null, "", location.pathname + location.search);
  return true;
}
