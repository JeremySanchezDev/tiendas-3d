import type { Tope } from "@motor/lejos";
import { CABALLITO, medidas, mesaDe, plano, siembra } from "../datos/plano";

/** Lo que puede quedar entre la persona y la cámara que la sigue: mesas con sus plantas, muebles, andenes, macetones y lo que cuelga. */
export function topes(): Tope[] {
  const caja = (x: number, z: number, ancho: number, fondo: number, y1: number, y0 = 0): Tope => ({
      x0: x - ancho / 2,
      x1: x + ancho / 2,
      y0,
      y1,
      z0: z - fondo / 2,
      z1: z + fondo / 2,
    }),
    p = plano,
    L: Tope[] = [];
  for (const m of p.mesas) L.push(caja(m.x, m.z, m.ancho, m.fondo, m.alto + 0.04));
  for (const q of p.puestos) {
    const m = mesaDe(q.mesa);
    L.push(caja(m.x + q.dx, m.z, q.ancho - 0.1, m.fondo - 0.16, m.alto + medidas.plantas[q.producto]!.alto * 0.92));
  }
  L.push(
    caja(p.caja.x, p.caja.z, p.caja.ancho, p.caja.fondo, p.caja.alto + 0.5),
    caja(p.trasplante.x, p.trasplante.z, p.trasplante.ancho, p.trasplante.fondo, p.trasplante.alto + 0.45),
  );
  const j = p.jardin;
  L.push({ x0: j.x0, x1: j.x1, y0: 0, y1: j.alto + 0.5, z0: j.z0, z1: p.sala.z1 });
  const k = p.canal;
  L.push({ x0: k.x0, x1: k.x1, y0: 0, y1: k.alto + 0.05, z0: k.z0, z1: k.z1 });
  const a = p.andenes,
    S = siembra();
  a.gradas.forEach((g, i) => {
    const n = a.gradas[i + 1]?.x ?? p.sala.x1,
      alto = Math.max(
        0,
        ...S.filter((q) => q.x > g.x && q.x < n).map((q) => medidas.plantas[q.planta]!.alto * q.escala),
      );
    L.push({ x0: g.x, x1: n, y0: 0, y1: g.alto + alto * 0.85, z0: -a.z, z1: a.z });
  });
  for (const m of p.macetones) {
    const d = p.decoracion.find((q) => Math.hypot(q.x - m.x, q.z - m.z) < 0.01),
      h = d ? medidas.plantas[d.planta]! : null;
    L.push(caja(m.x, m.z, m.radio * 2, m.radio * 2, m.radio * 1.5));
    if (d && h)
      L.push(
        caja(
          m.x,
          m.z,
          h.copa * d.escala * 0.9,
          h.copa * d.escala * 0.9,
          m.radio * 1.5 + h.alto * d.escala,
          m.radio * 1.5 + h.alto * d.escala * 0.3,
        ),
      );
  }
  L.push(caja(CABALLITO.x, CABALLITO.z, 0.74, 0.7, 3.1));
  for (const c of p.colgantes) {
    const h = medidas.plantas[c.planta]!;
    L.push(caja(c.x, c.z, h.copa * 1.6, h.copa * 1.6, 3.2, c.y - 0.35));
  }
  for (const c of p.carteles) {
    if (c.y < 1) continue;
    const ns = c.mira === "n" || c.mira === "s",
      w = (c.ancho ?? 1.16) + 0.04;
    L.push(caja(c.x, c.z, ns ? w : 0.1, ns ? 0.1 : w, c.ancho ? c.y + 0.2 : 3.2, c.y - 0.24));
  }
  return L;
}
/** Hasta dónde puede ir la cámara: por dentro del vidrio y bajo la viga. */
export const aire: Tope = {
  x0: plano.sala.x0,
  x1: plano.sala.x1,
  y0: 0.2,
  y1: plano.sala.alero - 0.05,
  z0: plano.sala.z0,
  z1: plano.sala.z1,
};
