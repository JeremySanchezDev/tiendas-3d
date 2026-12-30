import { Box3, type Matrix4, Vector3 } from "three";
import type { Tope } from "@motor/lejos";
import { ALTO_PUERTA, CABALLITO, medidas, mesaDe, plano, PORTADA, ZONAS } from "../datos/plano";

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
    if (q.dz !== undefined) L.push(caja(m.x, m.z + q.dz, m.ancho - 0.12, q.ancho - 0.06, m.alto + medidas.plantas[q.producto]!.alto * 0.92));
    else L.push(caja(m.x + q.dx, m.z, q.ancho - 0.1, m.fondo - 0.16, m.alto + medidas.plantas[q.producto]!.alto * 0.92));
  }
  L.push(
    caja(p.caja.x, p.caja.z, p.caja.ancho, p.caja.fondo, p.caja.alto + 0.5),
    caja(p.trasplante.x, p.trasplante.z, p.trasplante.ancho, p.trasplante.fondo, p.trasplante.alto + 0.45),
  );
  const j = p.jardin;
  L.push({ x0: j.x0, x1: j.x1, y0: 0, y1: j.alto + 0.5, z0: j.z0, z1: p.sala.z1 });
  for (const { x0, x1, z0, z1 } of PORTADA.esquinas) L.push({ x0, x1, y0: 0, y1: 1.1, z0, z1 });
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
/** Las tres paredes que dan a las zonas, abiertas en su puerta: la cámara pasa por donde pasa la persona. */
export function paredes(): Tope[] {
  const S = plano.sala,
    G = 0.1;
  return ZONAS.flatMap(({ puerta: { x, z, ancho } }) => {
    const deX = x === S.x1,
      /* a lo largo de la pared, y a lo ancho */ caja = (a: number, b: number, y0: number): Tope =>
        deX ? { x0: x - G, x1: x + G, y0, y1: 9, z0: a, z1: b } : { x0: a, x1: b, y0, y1: 9, z0: z - G, z1: z + G },
      c = deX ? z : x,
      [lo, hi] = deX ? [S.z0 - 6, S.z1 + 6] : [S.x0, S.x1 + 6];
    return [caja(lo, c - ancho / 2, 0), caja(c + ancho / 2, hi, 0), caja(c - ancho / 2, c + ancho / 2, ALTO_PUERTA)];
  });
}
/** El mismo tope, en otras medidas. Entre el vivero y sus zonas solo hay cuartos de vuelta: sigue siendo una caja recta. */
export function mudar(t: Tope, m: Matrix4): Tope {
  const { min: a, max: b } = new Box3(new Vector3(t.x0, t.y0, t.z0), new Vector3(t.x1, t.y1, t.z1)).applyMatrix4(m);
  return { x0: a.x, x1: b.x, y0: a.y, y1: b.y, z0: a.z, z1: b.z };
}
/** Hasta dónde puede ir la cámara: bajo la viga, y por las puertas hasta la entrada de cada zona. */
export const aire: Tope = {
  x0: plano.sala.x0,
  x1: plano.sala.x1 + 5.2,
  y0: 0.2,
  y1: plano.sala.alero - 0.05,
  z0: plano.sala.z0 - 5.2,
  z1: plano.sala.z1 + 5.2,
};
