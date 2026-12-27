import type { Tope } from "@motor/lejos";
import { medidas, muebles, plano } from "../datos/plano";
const S = plano.sala;
/** Lo que puede quedar entre la persona y la cámara que la sigue: estantes, isla con sus equipos, mesa, mostrador y la pila. */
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
    L = muebles.map((m) => caja(m.x, m.z, m.ancho, m.fondo, m.alto + 0.02));
  for (const e of p.equipos) {
    const [an, al, fo] = medidas.equipos[e.id];
    L.push(caja(p.isla.x + 0.05, p.isla.z + e.dz, fo, an, p.isla.alto + al));
  }
  const q = medidas.pantalla,
    c = p.caja,
    t = p.tarima;
  L.push(
    caja(q.c[0] + 0.02, q.c[2], 0.14, 0.58, q.c[1] + 0.18, p.mesa.alto),
    caja(c.x + 0.42, c.z + 0.08, 0.4, 0.2, c.alto + 0.4, c.alto),
    caja(t.x, t.z, t.lado, t.lado, 0.68),
  );
  return L;
}
/** Hasta dónde puede ir la cámara: dentro de la sala y bajo las vigas. */
export const aire: Tope = { x0: S.x0, x1: S.x1, y0: 0.2, y1: S.alto - 0.22, z0: S.z0, z1: S.z1 };
