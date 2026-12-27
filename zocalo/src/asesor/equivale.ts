import { type Procesador } from "./procesadores";
import { puntosDe } from "./graficas";
import type { Leida } from "./pc";
import { veces } from "./consejo";
import type { Producto } from "../datos/productos";
/** Las marcas de la tienda son inventadas; las medidas, no. Cada pieza está hecha con las cifras de una de verdad, para que lo aprendido aquí sirva en cualquier tienda. */
export const PARECE: Record<string, string> = {
  "puma-3": "Intel Core i3-13100F",
  "kuntur-5": "AMD Ryzen 5 8600G",
  "puma-7": "Intel Core i7-13700K",
  "kuntur-9": "AMD Ryzen 9 9900X",
  "inti-50": "NVIDIA GeForce RTX 3050 de 6 GB",
  "inti-60": "NVIDIA GeForce RTX 5060",
  "inti-70": "NVIDIA GeForce RTX 4070 SUPER",
  "inti-90": "NVIDIA GeForce RTX 4080",
  "pacha-b76m": "Placas con chipset Intel B760 y DDR4",
  "pacha-b65m": "Placas con chipset AMD B650",
  "pacha-b76i": "Placas Mini-ITX con chipset Intel B760",
  "pacha-x67": "Placas con chipset AMD X670",
};
/** Una pieza de la tienda frente a la PC que ya tiene. null si no hay nada útil que decir. */
export function enTuPc(p: Producto, l: Leida): { bien: boolean; texto: string } | null {
  const c: Procesador | null = l.cpu,
    g = l.gpu;
  if (l.fija) return null;
  if (p.categoria === "gpu") {
    if (!g) return null;
    if (g.integrada && g.nota < 2)
      return {
        bien: true,
        texto: `Un salto grande: la tuya viene en ${g.nombre === "Intel GMA" ? "la placa" : "el procesador"}.`,
      };
    const x = puntosDe(p.rinde[0]) / g.puntos;
    return x >= 1.12
      ? { bien: true, texto: `Rinde ${veces(x)}.` }
      : { bien: false, texto: x > 0.9 ? "Rinde casi igual que la tuya: no la notarías." : "Rinde menos que la tuya." };
  }
  if (p.categoria === "cpu" && c?.zocalo)
    return p.zocalo === c.zocalo
      ? !p.video && (!g || g.integrada)
        ? { bien: false, texto: "Entra en tu placa, pero no trae gráficos: sin una tarjeta te quedas sin imagen." }
        : p.rinde[0] + p.rinde[1] > c.juegos + c.trabajo + 0.8
          ? { bien: true, texto: "Entra en tu placa si su BIOS está al día, y es más rápido que el tuyo." }
          : { bien: false, texto: "Entra en tu placa, pero el tuyo ya rinde parecido o más." }
      : { bien: false, texto: `Tu placa es ${c.zocalo}: tendrías que cambiarla también.` };
  if (p.categoria === "ram" && l.pc.sodimm)
    return { bien: false, texto: "Tu PC usa memoria de laptop: esta no entra." };
  if (p.categoria === "ram" && l.ddr)
    return p.ddr === l.ddr
      ? { bien: true, texto: `Es ${p.ddr}, como la tuya.` }
      : { bien: false, texto: `Tu PC usa ${l.ddr}: esta no entra.` };
  if (p.categoria === "placa" && c?.zocalo)
    return p.zocalo === c.zocalo
      ? { bien: true, texto: `Recibe tu ${c.nombre}.` }
      : { bien: false, texto: `No recibe tu ${c.nombre}, que es ${c.zocalo}.` };
  return null;
}
