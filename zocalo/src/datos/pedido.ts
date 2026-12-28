import { type Linea, soles, total, unidades } from "@motor/dinero";
import { type ComoPaga, describe, SIN_PAGO, validarPago } from "@motor/pagos";
import { type Armada, sueltas } from "./armadas";
import { producto } from "./productos";
export type Entrega = "recojo" | "envio";
export interface Datos extends ComoPaga {
  nombre: string;
  entrega: Entrega;
  /** que la entreguen armada y probada */ armada: boolean;
  distrito: string;
  direccion: string;
  referencia: string;
  nota: string;
}
export const SIN_DATOS: Datos = {
  ...SIN_PAGO,
  nombre: "",
  entrega: "recojo",
  armada: false,
  distrito: "",
  direccion: "",
  referencia: "",
  nota: "",
};
export const ENVIO = 20,
  GRATIS_DESDE = 1500,
  ARMADO = 90;
export const costoEnvio = (sub: number, e: Entrega): number => (e === "recojo" || sub >= GRATIS_DESDE ? 0 : ENVIO);
export interface Cuenta {
  sub: number;
  envio: number;
  armado: number;
  total: number;
}
export function cuenta(L: readonly Linea[], e: Entrega, armada = false): Cuenta {
  const sub = total(L, (id) => producto(id).precio),
    envio = L.length ? costoEnvio(sub, e) : 0,
    armado = L.length && armada ? ARMADO : 0;
  return { sub, envio, armado, total: sub + envio + armado };
}
/** Lo que suman las piezas de una computadora armada. */
export const precioDe = (a: Armada): number =>
  total(
    a.ids.map((id) => ({ id, n: 1 })),
    (id) => producto(id).precio,
  );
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
  return `Z${d(f.getDate())}${d(f.getMonth() + 1)}-${Array.from({ length: 3 }, () => A[Math.min(A.length - 1, Math.floor(azar() * A.length))]).join("")}`;
}
export function mensaje(n: string, L: readonly Linea[], crudo: Datos, A: readonly Armada[] = []): string {
  const d = limpiar(crudo),
    c = cuenta(L, d.entrega, d.armada),
    T = [
      `*Pedido ${n}, Tornillo Suelto*`,
      `A nombre de ${d.nombre}`,
      "",
      ...A.flatMap((a) => [`PC ya armada: ${soles(precioDe(a))}`, ...a.ids.map((id) => `   ${producto(id).nombre}`)]),
      ...sueltas(L, A).map((l) => {
        const p = producto(l.id);
        return `${l.n} × ${p.nombre}: ${soles(p.precio * l.n)}`;
      }),
      "",
    ];
  if (c.envio || c.armado || d.entrega === "envio") T.push(`Subtotal: ${soles(c.sub)}`);
  if (c.armado) T.push(`Armado y prueba: ${soles(c.armado)}`);
  if (d.entrega === "envio") T.push(`Envío: ${c.envio ? soles(c.envio) : "gratis"}`);
  T.push(
    `*Total: ${soles(c.total)}*`,
    "",
    d.entrega === "envio"
      ? `Envío a ${d.direccion}, ${d.distrito}${d.referencia ? ` (${d.referencia})` : ""}`
      : "Lo recojo en la tienda",
    `Pago: ${describe(d, c.total)}${d.pago === "recibir" ? "" : " (de práctica, sin cobro)"}`,
  );
  if (d.nota) T.push(`Nota: ${d.nota}`);
  return T.join("\n");
}
/** Sin número: cada persona elige a quién mandarlo. */
export const enlaceWhatsApp = (t: string): string => `https://wa.me/?text=${encodeURIComponent(t)}`;
export { unidades };
