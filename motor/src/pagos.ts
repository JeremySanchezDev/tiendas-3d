import { soles } from "./dinero";
/** Formas de pago del Perú, para las dos tiendas. Todo es de práctica: no se cobra ni se pide número de tarjeta, clave o código. */
export type Pago = "yape" | "plin" | "banco" | "tarjeta" | "recibir";
export const PAGOS: Record<Pago, { nombre: string; pista: string }> = {
  yape: { nombre: "Yape", pista: "Escaneas un código" },
  plin: { nombre: "Plin", pista: "Escaneas un código" },
  banco: { nombre: "Transferencia", pista: "Desde cualquier banco" },
  tarjeta: { nombre: "Tarjeta", pista: "Débito o crédito" },
  recibir: { nombre: "Al recibir", pista: "Efectivo, tarjeta, Yape o Plin" },
};
/** Yape y Plin dejan enviar S/ 500 por vez. Al día, hasta S/ 2,000; con Plin algunos bancos lo dejan en S/ 1,500. */
export const POR_ENVIO = 500,
  POR_DIA = 2000,
  PLIN_CORTO = 1500;
export const billetera = (p: Pago | ""): p is "yape" | "plin" => p === "yape" || p === "plin";
/** Los envíos en que se parte un total. Suma en céntimos para que cuadre siempre. */
export function envios(p: Pago | "", total: number): number[] {
  if (!billetera(p)) return [total];
  const L: number[] = [];
  for (let r = Math.round(total * 100); r > 0; r -= POR_ENVIO * 100) L.push(Math.min(r, POR_ENVIO * 100) / 100);
  return L.length ? L : [0];
}
/** Por qué no se puede pagar así, o null. */
export const impide = (p: Pago | "", total: number): string | null =>
  billetera(p) && total > POR_DIA ? `Pasa de ${soles(POR_DIA)}, el máximo al día` : null;
/** Lo que conviene saber antes de elegirlo, o null. */
export function avisoPago(p: Pago | "", total: number): string | null {
  if (!billetera(p) || total <= POR_ENVIO || impide(p, total)) return null;
  const n = envios(p, total).length;
  return `${PAGOS[p].nombre} deja enviar ${soles(POR_ENVIO)} por vez: serán ${n} pagos. ${p === "plin" && total > PLIN_CORTO ? `Según tu banco, el máximo al día es ${soles(PLIN_CORTO)} o ${soles(POR_DIA)}.` : "Revisa en la app que tu límite del día alcance."}`;
}
/** La tienda de ejemplo tiene cuenta en cuatro bancos; desde los demás se transfiere con el CCI. */
export const CON_CUENTA = ["BCP", "BBVA", "Interbank", "Scotiabank"],
  CON_CCI = [
    "Alfin Banco",
    "BanBif",
    "Banco de la Nación",
    "Bancom",
    "Banco GNB",
    "Banco Pichincha",
    "Citibank",
    "Falabella",
    "Mibanco",
    "Ripley",
    "Santander",
    "Otro banco, caja o financiera",
  ],
  TARJETAS = "Visa, Mastercard, American Express y Diners Club",
  CUOTAS = [1, 3, 6, 12, 18, 24];
export const conCuenta = (banco: string): boolean => CON_CUENTA.includes(banco);
export interface ComoPaga {
  pago: Pago | "";
  banco: string;
  /** 0: débito; 1: crédito sin cuotas */ cuotas: number;
}
export const SIN_PAGO: ComoPaga = { pago: "", banco: "", cuotas: 0 };
export function validarPago(c: ComoPaga, total: number): { pago?: string; banco?: string } {
  if (!c.pago) return { pago: "Elige cómo quieres pagar." };
  const no = impide(c.pago, total);
  if (no) return { pago: `${PAGOS[c.pago].nombre} no alcanza: ${no.toLowerCase()}. Elige otra forma.` };
  return c.pago === "banco" && !c.banco ? { banco: "Elige desde qué banco transfieres." } : {};
}
/** Para la boleta y el mensaje: «Yape, en 3 pagos». */
export function describe(c: ComoPaga, total: number): string {
  if (!c.pago) return "";
  if (billetera(c.pago)) {
    const n = envios(c.pago, total).length;
    return PAGOS[c.pago].nombre + (n > 1 ? `, en ${n} pagos` : "");
  }
  if (c.pago === "banco")
    return `Transferencia desde ${conCuenta(c.banco) || !c.banco.startsWith("Otro") ? c.banco : "otro banco"}`;
  if (c.pago === "tarjeta")
    return !c.cuotas
      ? "Tarjeta de débito"
      : c.cuotas === 1
        ? "Tarjeta de crédito, sin cuotas"
        : `Tarjeta de crédito, en ${c.cuotas} cuotas`;
  return "Al recibir";
}
/** Lo único que dice el código QR de la tienda. */
export const textoQr = (tienda: string): string =>
  `${tienda} es una tienda de demostración: este código no cobra nada.`;
