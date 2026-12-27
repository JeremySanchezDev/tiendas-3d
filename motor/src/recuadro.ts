import type { Hueco } from "./vitrina";

/** Sitio que ocupa un recuadro en la pantalla, en píxeles. */
export interface Caja {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
/** Alto de la barra de arriba. */
const BARRA = 62;

/** Lo que ocupa, más o menos, una nota antes de abrirse: con esto se camina ya hacia el sitio bueno. */
export function previsto(W: number, H: number): Caja {
  const w = H <= 520 && W > H ? Math.min(400, W * 0.48) : Math.min(430, W - 24),
    h = Math.min(H > W ? H * 0.64 : H - 16, 22 + 1.07e5 / w);
  return { x0: 12, y0: H - 14 - h, x1: 12 + w, y1: H - 14 };
}
/** De lo que un recuadro no tapa, el lado más grande: el costado o la parte de arriba. */
export function descubierto(c: Caja, W: number, H: number): Hueco {
  const izq = (c.x0 + c.x1) / 2 < W / 2,
    lado = Math.max(0, (izq ? W - c.x1 : c.x0) - 8),
    arriba = Math.max(0, c.y0 - BARRA);
  return lado * (H - BARRA) >= arriba * W
    ? { x: izq ? W - lado : 0, y: 0, ancho: lado, alto: H }
    : { x: 0, y: BARRA, ancho: W, alto: arriba };
}
/** El hueco que deja un elemento de la página que flota sobre la tienda. */
export const huecoDe = (e: HTMLElement): Hueco =>
  descubierto(
    { x0: e.offsetLeft, y0: e.offsetTop, x1: e.offsetLeft + e.offsetWidth, y1: e.offsetTop + e.offsetHeight },
    innerWidth,
    innerHeight,
  );
/** Aparta lo justo los puntos de la pantalla que quedarían a menos de `min` píxeles: cada par se corre por el lado en que ya está más separado. */
export function apartar(P: readonly { x: number; y: number }[], min: number): void {
  for (let k = 0; k < 12; k++) {
    let hay = false;
    for (let i = 0; i < P.length; i++)
      for (let j = i + 1; j < P.length; j++) {
        const a = P[i]!,
          b = P[j]!,
          dx = b.x - a.x,
          dy = b.y - a.y,
          e = Math.abs(dx) > Math.abs(dy) ? "x" : "y",
          d = b[e] - a[e],
          f = (min - Math.abs(d)) / 2;
        if (f <= 0.05) continue;
        hay = true;
        const s = d < 0 ? -f : f;
        a[e] -= s;
        b[e] += s;
      }
    if (!hay) return;
  }
}
