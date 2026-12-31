import { total } from "../dinero";
import { type Pago, PAGOS } from "../pagos";

/**
 * El libro de ventas de una tienda: qué hay, qué se vendió y qué falta entregar. Aquí solo hay reglas, sin pantalla ni guardado: las mismas valen
 * en el navegador y en un servidor.
 */
export interface Articulo {
  id: string;
  nombre: string;
  precio: number;
  grupo: string;
  /** otras palabras con que se lo busca */ busca?: string;
  /** se cobra pero no sale de ningún estante: no tiene stock */ servicio?: true;
  /** llegó después de abrir: con cuántos entra en un libro que todavía no lo conoce */ nuevo?: number;
}
/** mostrador: la cobró quien atiende. web: la pidió un cliente desde la tienda. */
export type Canal = "mostrador" | "web";
export type Estado = "por-preparar" | "lista" | "entregada" | "anulada";
export interface Renglon {
  id: string;
  n: number;
  /** el del día de la venta: si después cambia, la venta no */ precio: number;
}
export interface Direccion {
  distrito: string;
  direccion: string;
  referencia: string;
}
export interface Venta {
  numero: string;
  cuando: number;
  canal: Canal;
  cliente: string;
  renglones: Renglon[];
  envio: number;
  total: number;
  pago: Pago;
  /** «Yape, en 3 pagos» */ detalle: string;
  cobrada: boolean;
  /** con cuánto pagó en efectivo */ recibido?: number;
  destino?: Direccion;
  /** hay que llevarlo. En otro equipo se sabe esto, pero no la dirección */ domicilio?: true;
  nota?: string;
  estado: Estado;
  /** inventada para que el sistema no se vea vacío */ ejemplo?: true;
}
export type Motivo = "venta" | "anulacion" | "compra" | "cosecha" | "merma";
export interface Movimiento {
  cuando: number;
  id: string;
  /** entra (+) o sale (−) */ n: number;
  motivo: Motivo;
  venta?: string;
}
export interface Datos {
  v: 1;
  stock: Record<string, number>;
  ventas: Venta[];
  movimientos: Movimiento[];
}
/** Lo que manda quien vende o compra. El precio y el total no se piden: los pone el libro. */
export interface Pedido {
  numero: string;
  canal: Canal;
  cliente: string;
  renglones: readonly { id: string; n: number }[];
  envio?: number;
  pago: Pago;
  detalle?: string;
  recibido?: number;
  destino?: Direccion;
  domicilio?: boolean;
  nota?: string;
}
export type Orden =
  | { t: "vender"; pedido: Pedido }
  /** el siguiente paso: preparar, dejar listo, entregar */
  | {
      t: "avanzar";
      numero: string;
      pago?: Pago;
      /** cómo lo veía quien lo tocó: si otro equipo ya lo cambió, no avanza dos veces */ de?: Estado;
    }
  | { t: "anular"; numero: string }
  | { t: "mover"; id: string; n: number; motivo: "compra" | "cosecha" | "merma" };
export type Respuesta = { bien: true; venta?: Venta } | { bien: false; falta: string };

/** Con esto o menos conviene reponer. */
export const POCO = 4;
/** Lo más antiguo se va: el navegador guarda poco. */
const VENTAS = 400,
  MOVIMIENTOS = 600,
  MAXIMO = 999;
/** El stock de lo que llegó después, para un libro que todavía no lo anota. */
export const recienLlegados = (C: ReadonlyMap<string, Articulo>): Record<string, number> => Object.fromEntries([...C].flatMap(([id, a]) => (a.nuevo ? [[id, a.nuevo]] : [])));
/** El stock con que empieza cada producto. Un servicio siempre se puede vender. */
export const stockDe = (a: Articulo, n: number): number => (a.servicio ? MAXIMO : n);
export const hay = (d: Datos, id: string): number => d.stock[id] ?? 0;
export const SIGUE: Record<Estado, Estado | null> = {
  "por-preparar": "lista",
  lista: "entregada",
  entregada: null,
  anulada: null,
};
export const aDomicilio = (v: Venta): boolean => !!(v.domicilio || v.destino);
export const VACIO: Datos = { v: 1, stock: {}, ventas: [], movimientos: [] };

/** Lo que devolver en efectivo. Suma en céntimos. */
export const vuelto = (recibido: number, total: number): number =>
  Math.max(0, Math.round(recibido * 100) - Math.round(total * 100)) / 100;

type Cantidades = readonly { id: string; n: number }[];
const mismos = (a: Cantidades, b: Cantidades): boolean =>
  a.length === b.length && a.every((x) => b.some((y) => y.id === x.id && y.n === x.n));
const LETRAS = "ACDEFHJKLMNPRTUVWXY";
/** Número corto y legible que nadie usa: M o R, día, mes y tres letras sin ambiguas. */
export function numeroLibre(d: Datos, canal: Canal, cuando: number, azar: () => number = Math.random): string {
  const f = new Date(cuando),
    dos = (n: number): string => String(n).padStart(2, "0"),
    ya = new Set(d.ventas.map((v) => v.numero));
  let n: string;
  do {
    const l = Array.from({ length: 3 }, () => LETRAS[Math.min(LETRAS.length - 1, Math.floor(azar() * LETRAS.length))]);
    n = `${canal === "web" ? "R" : "M"}${dos(f.getDate())}${dos(f.getMonth() + 1)}-${l.join("")}`;
  } while (ya.has(n));
  return n;
}
const no = (falta: string): { d: null; r: Respuesta } => ({ d: null, r: { bien: false, falta } });
const entero = (n: number): boolean => Number.isInteger(n) && n > 0;

/** Cumple una orden sobre los datos y devuelve los nuevos, o por qué no se puede. No cambia los que recibe. */
export function cumplir(
  d: Datos,
  o: Orden,
  catalogo: ReadonlyMap<string, Articulo>,
  cuando: number,
): { d: Datos | null; r: Respuesta } {
  const stock = { ...d.stock },
    M: Movimiento[] = [],
    mover = (id: string, n: number, motivo: Motivo, venta?: string): void => {
      if (catalogo.get(id)?.servicio) return;
      stock[id] = (stock[id] ?? 0) + n;
      M.push({ cuando, id, n, motivo, ...(venta ? { venta } : {}) });
    },
    deja = (ventas: Venta[], venta?: Venta): { d: Datos; r: Respuesta } => ({
      d: {
        v: 1,
        stock,
        ventas: ventas.slice(0, VENTAS),
        movimientos: M.length ? [...M.reverse(), ...d.movimientos].slice(0, MOVIMIENTOS) : d.movimientos,
      },
      r: { bien: true, ...(venta ? { venta } : {}) },
    });
  if (o.t === "vender") {
    const p = o.pedido,
      ya = d.ventas.find((v) => v.numero === p.numero);
    if (ya)
      return mismos(ya.renglones, p.renglones)
        ? { d, r: { bien: true, venta: ya } } // la misma orden dos veces, como al reintentar sin red
        : no("Ese número ya es de otra venta. Vuelve a intentarlo.");
    if (!p.renglones.length) return no("Agrega al menos un producto.");
    const R: Renglon[] = [];
    for (const { id, n } of p.renglones) {
      const a = catalogo.get(id);
      if (!a || !entero(n) || R.some((r) => r.id === id)) return no("Hay un producto que no se reconoce.");
      if (hay(d, id) < n) return no(hay(d, id) ? `De ${a.nombre} solo quedan ${hay(d, id)}.` : `${a.nombre} se agotó.`);
      R.push({ id, n, precio: a.precio });
    }
    if (p.envio !== undefined && !Number.isFinite(p.envio)) return no("El envío no es válido.");
    const envio = Math.max(0, p.envio ?? 0),
      suma = total([...R, { id: "", n: 1 }], (id) => (id ? catalogo.get(id)!.precio : envio)),
      enTienda = p.canal === "mostrador";
    if (
      p.recibido !== undefined &&
      (!Number.isFinite(p.recibido) || Math.round(p.recibido * 100) < Math.round(suma * 100))
    )
      return no("El efectivo no alcanza para el total.");
    for (const r of R) mover(r.id, -r.n, "venta", p.numero);
    const v: Venta = {
      numero: p.numero,
      cuando,
      canal: p.canal,
      cliente: p.cliente.trim() || "Cliente",
      renglones: R,
      envio,
      total: suma,
      pago: p.pago,
      detalle: p.detalle ?? (enTienda && p.pago === "recibir" ? "Efectivo" : PAGOS[p.pago].nombre),
      cobrada: enTienda || p.pago !== "recibir",
      ...(p.recibido !== undefined ? { recibido: p.recibido } : {}),
      ...(p.destino ? { destino: p.destino } : {}),
      ...(p.destino || p.domicilio ? { domicilio: true as const } : {}),
      ...(p.nota ? { nota: p.nota } : {}),
      estado: enTienda ? "entregada" : "por-preparar",
    };
    return deja([v, ...d.ventas], v);
  }
  if (o.t === "mover") {
    if (!catalogo.has(o.id) || !Number.isInteger(o.n) || !o.n) return no("Escribe una cantidad entera.");
    if (catalogo.get(o.id)!.servicio) return no("Es un servicio: no lleva stock.");
    const queda = hay(d, o.id) + o.n;
    if (queda < 0) return no(`Solo hay ${hay(d, o.id)}.`);
    if (queda > MAXIMO) return no(`Lo más que se lleva en cuenta es ${MAXIMO}.`);
    mover(o.id, o.n, o.motivo);
    return deja(d.ventas);
  }
  const v = d.ventas.find((x) => x.numero === o.numero);
  if (!v) return no("Esa venta ya no está.");
  let w: Venta;
  if (o.t === "anular") {
    if (v.estado === "anulada") return no("Esa venta ya estaba anulada.");
    for (const r of v.renglones) {
      const devuelve = Math.min(r.n, MAXIMO - hay(d, r.id));
      if (devuelve > 0) mover(r.id, devuelve, "anulacion", v.numero);
    }
    w = { ...v, estado: "anulada" };
  } else {
    const estado = SIGUE[v.estado];
    if (!estado) return no("Esa venta ya está terminada.");
    if (o.de && o.de !== v.estado) return no("Ese pedido ya cambió en otro equipo.");
    w = { ...v, estado };
    if (estado === "entregada" && !v.cobrada) {
      w.cobrada = true;
      if (o.pago) {
        w.pago = o.pago;
        w.detalle = o.pago === "recibir" ? "Efectivo" : PAGOS[o.pago].nombre;
      }
    }
  }
  return deja(
    d.ventas.map((x) => (x === v ? w : x)),
    w,
  );
}

const ESTADOS = Object.keys(SIGUE);
/** Lee lo guardado descartando lo que no se entienda. null: no hay nada que sirva. */
export function leer(t: string | null, catalogo: ReadonlyMap<string, Articulo>): Datos | null {
  try {
    const j = JSON.parse(t ?? "null") as Datos | null;
    if (j?.v !== 1 || typeof j.stock !== "object" || !Array.isArray(j.ventas)) return null;
    const stock: Record<string, number> = {};
    for (const [id, a] of catalogo) stock[id] = stockDe(a, Math.max(0, Math.floor(Number(j.stock[id] ?? a.nuevo)) || 0));
    return {
      v: 1,
      stock,
      ventas: j.ventas.filter(
        (v) =>
          typeof v?.numero === "string" &&
          Number.isFinite(v.cuando) &&
          Number.isFinite(v.total) &&
          ESTADOS.includes(v.estado) &&
          v.pago in PAGOS &&
          Array.isArray(v.renglones) &&
          v.renglones.every((r) => catalogo.has(r.id) && entero(r.n)),
      ),
      movimientos: Array.isArray(j.movimientos) ? j.movimientos.filter((m) => m && catalogo.has(m.id)) : [],
    };
  } catch {
    return null;
  }
}
