import { type Linea, soles, total, unidades } from "@motor/dinero";
import { type ComoPaga, describe, SIN_PAGO, validarPago } from "@motor/pagos";
import { producto } from "./productos";
export type Entrega = "recojo" | "envio";
export interface Datos extends ComoPaga {
  nombre: string;
  entrega: Entrega;
  distrito: string;
  direccion: string;
  referencia: string;
  nota: string;
}
export const SIN_DATOS: Datos = {
  ...SIN_PAGO,
  nombre: "",
  entrega: "recojo",
  distrito: "",
  direccion: "",
  referencia: "",
  nota: "",
};
export const ENVIO = 12,
  GRATIS_DESDE = 120;
export const costoEnvio = (sub: number, e: Entrega): number => (e === "recojo" || sub >= GRATIS_DESDE ? 0 : ENVIO);
export interface Cuenta {
  sub: number;
  envio: number;
  total: number;
}
export function cuenta(L: readonly Linea[], e: Entrega): Cuenta {
  const sub = total(L, (id) => producto(id).precio),
    envio = L.length ? costoEnvio(sub, e) : 0;
  return { sub, envio, total: sub + envio };
}
export type Errores = Partial<Record<keyof Datos, string>>;
const limpio = (t: string): string => t.replace(/\s+/g, " ").trim();
export function limpiar(d: Datos): Datos {
  return {
    ...d,
    nombre: limpio(d.nombre),
    distrito: limpio(d.distrito),
    direccion: limpio(d.direccion),
    referencia: limpio(d.referencia),
    nota: limpio(d.nota),
  };
}
/** El total decide si alcanza con Yape o Plin. */
export function validar(crudo: Datos, total = 0): Errores {
  const d = limpiar(crudo),
    e: Errores = {};
  if (d.nombre.length < 2) e.nombre = "Escribe tu nombre para saber de quién es el pedido.";
  if (d.entrega === "envio") {
    if (d.distrito.length < 2) e.distrito = "Escribe el distrito de entrega.";
    if (d.direccion.length < 5) e.direccion = "Escribe la calle y el número.";
  }
  return { ...e, ...validarPago(d, total) };
}
/** Número corto y legible: día, mes y tres letras sin ambiguas. */
export function numeroPedido(f: Date, azar: () => number = Math.random): string {
  const A = "ACDEFHJKLMNPRTUVWXY",
    d = (n: number): string => String(n).padStart(2, "0");
  return `R${d(f.getDate())}${d(f.getMonth() + 1)}-${Array.from({ length: 3 }, () => A[Math.min(A.length - 1, Math.floor(azar() * A.length))]).join("")}`;
}
export function mensaje(n: string, L: readonly Linea[], crudo: Datos): string {
  const d = limpiar(crudo),
    c = cuenta(L, d.entrega),
    T = [
      `*Pedido ${n}, Tierra Suelta*`,
      `A nombre de ${d.nombre}`,
      "",
      ...L.map((l) => {
        const p = producto(l.id);
        return `${l.n} × ${p.nombre}: ${soles(p.precio * l.n)}`;
      }),
      "",
    ];
  if (d.entrega === "envio") T.push(`Subtotal: ${soles(c.sub)}`, `Envío: ${c.envio ? soles(c.envio) : "gratis"}`);
  T.push(
    `*Total: ${soles(c.total)}*`,
    "",
    d.entrega === "envio"
      ? `Envío a ${d.direccion}, ${d.distrito}${d.referencia ? ` (${d.referencia})` : ""}`
      : "Lo recojo en el vivero",
    `Pago: ${describe(d, c.total)}${d.pago === "recibir" ? "" : " (de práctica, sin cobro)"}`,
  );
  if (d.nota) T.push(`Nota: ${d.nota}`);
  return T.join("\n");
}
/** Sin número: cada persona elige a quién mandarlo. */
export const enlaceWhatsApp = (t: string): string => `https://wa.me/?text=${encodeURIComponent(t)}`;
export { unidades };
