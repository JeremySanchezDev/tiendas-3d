import { type Procesador } from "./procesadores";
import { puntosDe } from "./graficas";
import type { Leida } from "./pc";
import { veces } from "./consejo";
import type { Producto } from "../datos/productos";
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
