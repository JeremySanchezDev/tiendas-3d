import { total, unidades } from "@motor/dinero";
import { tierra } from "./datos/chacra";
import type { IdNota } from "./datos/notas";
import { esPersona, type IdPersona, PERSONAS } from "./datos/personas";
import { existe, producto } from "./datos/productos";
import type { Estado } from "./tienda";

/**
 * Qué hace cada mano en este momento. La regla es una sola en todo el vivero:
 * el clic mira, toma y devuelve productos; la E usa lo demás (hablar, pagar, entrar, conocer, tomar la carretilla).
 * La pantalla dibuja esto mismo que el teclado ejecuta: lo que se lee es lo que pasa.
 */
export type Orden =
  | { que: "ver" | "devolver"; id: string }
  | { que: "hablar"; con: IdPersona }
  | { que: "nota"; nota: IdNota }
  | { que: "recoger"; numero: string }
  | { que: "codigo" }
  | { que: "elegir" | "carro" | "pagar" | "ir-a-caja" | "atender" | "abrir-caja" | "muestra" | "pista" };
export interface Accion {
  orden: Orden;
  /** empieza con un verbo */ texto: string;
  /** lo que conviene saber antes de hacerlo */ dato?: string;
  importe?: number;
}
export interface Acciones {
  clic: Accion | null;
  usa: Accion | null;
}
/** Un pedido listo para llevarse. */
export interface PorRecoger {
  numero: string;
  cobrada: boolean;
  total: number;
}
type Mirada = Pick<
  Estado,
  | "fase" | "panel" | "ficha" | "nota" | "pieza" | "charla" | "huerto" | "chacra" | "mostrador" | "viaje"
  | "celular" | "revisa" | "miPedido"
  | "raton" | "senalada" | "carro" | "enCaja" | "yendoACaja" | "puerta" | "busca" | "junto" | "cerca" | "invita" | "lleva"
>;

/** Las teclas de la barra: aquí se leen y aquí se escuchan. */
export const TECLAS = {
  catalogo: "T",
  vender: "B",
  cuaderno: "N",
  vista: "V",
  carretilla: "C",
  agacharse: "Z",
  celular: "Q",
  sonido: "M",
  ajustes: "O",
  pedido: "P",
  /** el botón del aviso; en la chacra, donde no hay avisos, pagar */ aviso: "F",
  salir: "X",
} as const;

export const CONOCER: Record<IdNota, string> = {
  caballito: "Conocer el caballito de totora",
  kene: "Conocer el kené de la selva",
  clarin: "Conocer el clarín",
};
const NADA: Acciones = { clic: null, usa: null };
const hablar = (con: IdPersona): Accion => ({ orden: { que: "hablar", con }, texto: `Hablar con ${PERSONAS[con].con}` });
const conocer = (nota: IdNota): Accion => ({ orden: { que: "nota", nota }, texto: CONOCER[nota] });

export function acciones(s: Mirada, listo: PorRecoger | null = null): Acciones {
  if (s.fase !== "lista" || s.panel || s.ficha || s.nota || s.pieza || s.charla || s.huerto || s.chacra || s.mostrador || s.viaje || s.celular || s.revisa)
    return NADA;
  /* con el cursor suelto, lo que se señala ya se toca: la E queda para lo que se tiene cerca */
  const bajo = s.raton === "preso" ? s.senalada : null,
    n = unidades(s.carro),
    suma = n ? total(s.carro, (id) => producto(id).precio) : 0,
    pagar: Accion = { orden: { que: "pagar" }, texto: "Pagar", importe: suma },
    enCaja = (): Accion =>
      listo && listo.numero === s.miPedido
        ? {
            orden: { que: "codigo" },
            texto: "Mostrar mi código",
            dato: listo.cobrada ? "Ya está pagado con la app" : "Aquí mismo lo pagas",
            ...(listo.cobrada ? {} : { importe: listo.total }),
          }
        : listo
        ? {
            orden: { que: "recoger", numero: listo.numero },
            texto: `${listo.cobrada ? "Recoger" : "Pagar y recoger"} el ${listo.numero}`,
            ...(listo.cobrada ? {} : { importe: listo.total }),
          }
        : n
          ? pagar
          : { orden: { que: "atender" }, texto: "Atender la caja", dato: "Tu carretilla está vacía" },
    quien = bajo ? esPersona(bajo) : null,
    /** algo que ya va en la carretilla. Lo que ya se pidió con la app no se devuelve suelto: se cancela el pedido */ llevada =
      bajo?.startsWith("llevada:") && !(s.miPedido && !s.carro.some((l) => l.id === bajo.slice(8))) ? producto(bajo.slice(8)) : null;
  let usa: Accion | null = null;
  if (bajo === "caja" || (quien === "cajero" && s.enCaja && (n || listo)))
    usa = s.enCaja ? enCaja() : n ? pagar : { orden: { que: "ir-a-caja" }, texto: "Ir a la caja" };
  else if (bajo === "carro" || (llevada && !s.lleva)) usa = { orden: { que: "carro" }, texto: "Tomar la carretilla" };
  else if (quien) usa = hablar(quien);
  else if (bajo?.startsWith("nota:")) usa = conocer(bajo.slice(5) as IdNota);
  else if (s.puerta)
    usa = { orden: { que: "elegir" }, texto: "Ver qué llevar", dato: `La ${tierra(s.puerta).nombre} está cerrada` };
  else if (s.yendoACaja) usa = { orden: { que: "abrir-caja" }, texto: "Abrirla ya" };
  else if (s.enCaja) usa = enCaja();
  else if (s.busca) usa = { orden: { que: "muestra" }, texto: "Muéstramela" };
  else if (s.junto) usa = hablar(s.junto);
  else if (s.cerca) usa = conocer(s.cerca);
  else if (s.invita) usa = { orden: { que: "pista" }, texto: "Dame una pista" };
  if (llevada) return { clic: { orden: { que: "devolver", id: llevada.id }, texto: `Devolver ${llevada.nombre} a su mesa` }, usa };
  const p = bajo && existe(bajo) ? producto(bajo) : null;
  return { clic: p && { orden: { que: "ver", id: p.id }, texto: `Ver ${p.nombre}`, importe: p.precio }, usa };
}
/** Las que ya van en una frase abajo al centro: la E se dibuja ahí y no junto al punto. */
export const ES_FRASE: ReadonlySet<Orden["que"]> = new Set(["abrir-caja", "muestra", "pista"]);
