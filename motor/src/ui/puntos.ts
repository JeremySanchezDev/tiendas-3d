import type { MouseEvent } from "react";

/** En una pantalla chica, el dedo puede caer donde se juntan dos puntos: vale el que tiene el centro más cerca. Los puntos son botones hermanos con `data-p`. */
export function masCerca(e: MouseEvent<HTMLElement>, id: string): string {
  if (!e.detail) return id; // con el teclado no hay duda
  let d = Infinity;
  for (const b of e.currentTarget.parentElement!.children as HTMLCollectionOf<HTMLElement>) {
    const r = b.getBoundingClientRect(),
      k = Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2);
    if (k < d) {
      d = k;
      id = b.dataset.p!;
    }
  }
  return id;
}
