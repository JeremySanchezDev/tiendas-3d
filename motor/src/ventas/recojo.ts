import type { Libro } from "./guardado";
import { aDomicilio, type Venta } from "./libro";

/** Lo escaneó con la app y lo lleva consigo: no hay que prepararlo ni avisarle, solo comprobarlo en la caja. */
export const TRAE = "Lo trae consigo";
/** Los pedidos que llegan de un celular y se recogen aquí, en la tienda 3D. */
const enEspera =
  (estado: Venta["estado"]) =>
  (V: readonly Venta[]): Venta | undefined =>
    V.findLast((v) => v.canal === "web" && v.estado === estado && !v.ejemplo && v.nota !== TRAE && !aDomicilio(v));
/** El que ya está listo en el mostrador. */
export const porRecoger = enEspera("lista");
/** Lo que le entregan a quien visita: primero el que él mismo pidió con su celular. */
export const paraLlevar = (V: readonly Venta[], mio: string | null): Venta | undefined =>
  (mio && V.find((v) => v.numero === mio && v.estado === "lista")) || porRecoger(V);
/** Lo hizo un celular unido a esta tienda, que no manda el nombre de nadie. */
const deCelular = (v: Venta): boolean => v.cliente === "Pedido web";
/** Lo que se tarda en prepararlo si nadie más lo hace antes. */
export const PREPARA = 20_000;

export type RondaPedidos = (() => void) & { parar(): void };

/** Quien atiende prepara lo que llega y avisa cuando está listo. Devuelve la ronda, para darla también al dejar de atender. */
export function prepararPedidos(
  libro: Libro,
  al: {
    /** quien visita está en la caja: los ve y los prepara ahí */ atiende(): boolean;
    llegar(): void;
    estar(v: Venta): void;
  },
): RondaPedidos {
  const llegaron = new Set(libro.ver().ventas.map((v) => v.numero)),
    contados = new Set(
      libro
        .ver()
        .ventas.filter((v) => v.estado === "lista")
        .map((v) => v.numero),
    ),
    relojes = new Set<ReturnType<typeof setTimeout>>(),
    ronda = (): void => {
      if (al.atiende()) return;
      const V = libro.ver().ventas,
        nuevos = V.filter(
          (v) =>
            v.canal === "web" &&
            v.estado === "por-preparar" &&
            !v.ejemplo &&
            v.nota !== TRAE &&
            !aDomicilio(v) &&
            deCelular(v) &&
            !llegaron.has(v.numero),
        ),
        listo = porRecoger(V);
      for (const v of V) llegaron.add(v.numero);
      if (nuevos.length) {
        al.llegar();
        for (const { numero } of nuevos) {
          const reloj = setTimeout(() => {
            relojes.delete(reloj);
            if (!al.atiende()) void libro.hacer({ t: "avanzar", numero, de: "por-preparar" });
          }, PREPARA);
          relojes.add(reloj);
        }
      } else if (listo && !contados.has(listo.numero)) {
        contados.add(listo.numero);
        al.estar(listo);
      }
    };
  const dejar = libro.oir(ronda);
  return Object.assign(ronda, {
    parar(): void {
      dejar();
      for (const reloj of relojes) clearTimeout(reloj);
      relojes.clear();
    },
  });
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
