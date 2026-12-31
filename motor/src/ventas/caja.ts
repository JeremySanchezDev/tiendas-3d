import { type IdTienda, type Lectura, leerCodigo, leerPedido } from "../codigo";
import { create, type StoreApi, type UseBoundStore } from "zustand";
import { cuantos, type Linea, poner, total } from "../dinero";
import { impide, type Pago } from "../pagos";
import type { Libro } from "./guardado";
import { hay, numeroLibre, type Venta } from "./libro";

export type Seccion = "cobrar" | "pedidos" | "productos" | "ventas";
/** Lo que se está cobrando en el mostrador. Lo comparten las pantallas del sistema y la tienda 3D, donde los productos se pasan con la mano. */
export interface EstadoCaja {
  seccion: Seccion;
  lineas: Linea[];
  /** «recibir» es efectivo: en el mostrador se recibe en la mano */ pago: Pago | "";
  recibido: string;
  cliente: string;
  /** la venta recién hecha, hasta pasar al siguiente */ hecha: Venta | null;
  falta: string;
  /** con poco ancho se ve una cosa a la vez */ ve: "productos" | "cuenta";
  /** el último producto que se pasó, para señalarlo */ paso: { id: string; n: number } | null;
  /** el pedido hecho con la app que se está comprobando, y lo que ya se vio de él */ revisa: { numero: string; vistos: Linea[] } | null;
  /** cuántas veces tocó cobrar: al cambiar, la vista baja hasta las formas de pago */ toca: number;
}
/** Lo que quien está delante del mostrador acepta. Devuelven qué falta, o nada. */
export interface Reglas {
  admite?(id: string): string;
  revisa?(): string;
  alCobrar?(v: Venta): void;
}
export interface Caja {
  tienda: IdTienda;
  reglas: Reglas;
  use: UseBoundStore<StoreApi<EstadoCaja>>;
  libro: Libro;
  ir(s: Seccion): void;
  ver(v: EstadoCaja["ve"]): void;
  /** Ya se pasó todo: muestra cómo paga. */
  tocaCobrar(): void;
  /** Pasa una unidad por el lector. Devuelve si había. */
  pasar(id: string): boolean;
  /** Lo que dice un código escaneado; null si no es un código. */
  codigo(texto: string): Lectura | null;
  /** Pasa lo que diga el código. Devuelve si era un código. */
  escanear(texto: string): boolean;
  /** Lee el código de un pedido y lo abre para comprobarlo. Devuelve si está en el sistema. */
  abrir(numero: string): boolean;
  /** Marca una unidad de lo que trae. Devuelve si faltaba. */
  comprobar(id: string): boolean;
  poner(id: string, n: number): void;
  pon(x: Partial<Pick<EstadoCaja, "pago" | "recibido" | "cliente">>): void;
  suma(): number;
  cobrar(): Promise<Venta | null>;
  limpiar(): void;
}
/** Lee «50», «50.5» o «50,50». null: no es un importe. */
export function importe(t: string): number | null {
  const s = t.trim().replace(",", ".");
  return /^\d{1,6}(\.\d{0,2})?$/.test(s) ? Number(s) : null;
}
/** Billetes y monedas con que alguien pagaría ese total: justo, y los billetes que alcanzan. */
export function conQue(t: number): number[] {
  const c = Math.round(t * 100),
    L = [c, Math.ceil(c / 1000) * 1000, ...[2000, 5000, 10000, 20000].filter((b) => b > c)];
  return [...new Set(L)].slice(0, 4).map((x) => x / 100);
}
const NUEVA = { lineas: [], pago: "", recibido: "", cliente: "", hecha: null, falta: "", paso: null, revisa: null } as const;
export function crearCaja(libro: Libro, tienda: IdTienda): Caja {
  const use = create<EstadoCaja>()(() => ({ seccion: "cobrar", ve: "productos", toca: 0, ...NUEVA, lineas: [] })),
    ve = use.getState,
    pon = use.setState,
    suma = (): number => total(ve().lineas, (id) => libro.catalogo.get(id)?.precio ?? 0);
  let cobrando = false,
    pasos = 0;
  const caja: Caja = {
    tienda,
    use,
    libro,
    reglas: {},
    suma,
    ir: (seccion) => pon({ seccion, falta: "" }),
    ver: (v) => pon({ ve: v }),
    tocaCobrar: () => pon((s) => ({ ve: "cuenta", toca: s.toca + 1 })),
    abrir(numero) {
      const v = libro.ver().ventas.find((x) => x.numero === numero),
        falta = !v
          ? `El pedido ${numero} no está en este equipo.`
          : v.estado === "entregada"
            ? `El pedido ${numero} ya se entregó.`
            : v.estado === "anulada"
              ? `El pedido ${numero} está anulado.`
              : "";
      pon({ seccion: "pedidos", falta, revisa: falta ? null : { numero, vistos: [] } });
      return !falta;
    },
    comprobar(id) {
      const { revisa: r } = ve(),
        pide = libro.ver().ventas.find((x) => x.numero === r?.numero)?.renglones ?? [],
        nombre = libro.catalogo.get(id)?.nombre ?? "Eso",
        van = cuantos(r?.vistos ?? [], id);
      if (!r) return false;
      const no = caja.reglas.admite?.(id) || (van < cuantos(pide, id) ? "" : van ? `${nombre} ya está completo.` : `${nombre} no está en el pedido.`);
      if (no) {
        pon({ falta: no });
        return false;
      }
      pon({ falta: "", revisa: { ...r, vistos: poner(r.vistos, id, van + 1, cuantos(pide, id)) }, paso: { id, n: ++pasos } });
      return true;
    },
    pasar(id) {
      /* con un pedido abierto, tocar un producto lo comprueba: ya está pagado o se cobra al entregarlo */
      if (ve().revisa && (ve().seccion === "pedidos" || caja.reglas.admite)) return caja.comprobar(id);
      if (ve().hecha) caja.limpiar();
      const n = cuantos(ve().lineas, id) + 1,
        a = libro.catalogo.get(id);
      if (!a) return false;
      if (n > hay(libro.ver(), id)) {
        pon({ falta: hay(libro.ver(), id) ? `No quedan más de ${a.nombre}.` : `${a.nombre} se agotó.` });
        return false;
      }
      const no = caja.reglas.admite?.(id);
      if (no) {
        pon({ falta: no });
        return false;
      }
      caja.poner(id, n);
      pon({ paso: { id, n: ++pasos } });
      return true;
    },
    codigo: (texto) => leerCodigo(texto, tienda, libro.catalogo.keys()),
    escanear(texto) {
      const pedido = leerPedido(texto, tienda);
      if (pedido) {
        caja.abrir(pedido);
        return true;
      }
      const x = caja.codigo(texto);
      if (!x) return false;
      if ("id" in x) caja.pasar(x.id);
      else pon({ falta: x.falta });
      return true;
    },
    poner(id, n) {
      pon({ lineas: poner(ve().lineas, id, n, hay(libro.ver(), id)), falta: "" });
      const { pago } = ve();
      if (pago && impide(pago, suma())) pon({ pago: "" });
    },
    pon: (x) => pon({ ...x, falta: "" }),
    async cobrar() {
      const { lineas, pago, recibido, cliente } = ve(),
        t = suma(),
        con = importe(recibido);
      if (cobrando) return null;
      const falta = !lineas.length
        ? "Agrega al menos un producto."
        : !pago
          ? "Elige cómo paga."
          : pago === "recibir" && con === null
            ? "Escribe con cuánto paga."
            : (caja.reglas.revisa?.() ?? "");
      if (falta || !pago) {
        pon({ falta });
        return null;
      }
      cobrando = true;
      try {
        const r = await libro.hacer({
          t: "vender",
          pedido: {
            numero: numeroLibre(libro.ver(), "mostrador", Date.now()),
            canal: "mostrador",
            cliente,
            renglones: lineas,
            pago,
            ...(pago === "recibir" ? { recibido: con ?? t } : {}),
          },
        });
        if (!r.bien) {
          pon({ falta: r.falta });
          return null;
        }
        pon({ hecha: r.venta!, falta: "" });
        caja.reglas.alCobrar?.(r.venta!);
        return r.venta!;
      } finally {
        cobrando = false;
      }
    },
    limpiar: () => pon({ ...NUEVA, lineas: [] }),
  };
  return caja;
}
