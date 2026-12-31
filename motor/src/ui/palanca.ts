import type { Palanca } from "../entrada";

/** La palanca táctil sigue al dedo en cada movimiento directo sobre el DOM, sin pasar por React. */
export function moverPalanca(e: HTMLElement | null, p: Palanca | null): void {
  if (!e) return;
  e.dataset.abierta = String(!!p);
  if (!p) return;
  const x = p.x - p.x0,
    y = p.y - p.y0,
    r = Math.max(1, Math.hypot(x, y) / 44);
  e.style.transform = `translate(${p.x0}px, ${p.y0}px)`;
  (e.firstElementChild as HTMLElement).style.transform = `translate(${x / r}px, ${y / r}px)`;
}
