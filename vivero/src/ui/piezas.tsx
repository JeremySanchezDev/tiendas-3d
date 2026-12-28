import type { CSSProperties } from "react";
import { FRANJA } from "../datos/colores";
import type { Producto } from "../datos/productos";
import { TOPE } from "../tienda";
import { Mas, Menos } from "./iconos";

/** Color de la franja de la etiqueta: dice de un vistazo cuánta luz pide la planta. */
export const franja = (p: Producto): CSSProperties =>
  ({
    "--franja": p.luz ? FRANJA[p.luz] : p.zona === "huerto" || p.zona === "chacra" ? FRANJA.huerto : FRANJA.taller,
  }) as CSSProperties;

export function Retrato({ id, ancho = 336 }: { id: string; ancho?: number }) {
  return (
    <img
      className="retrato"
      src={`./retratos/${id}.webp`}
      width={ancho}
      height={Math.round((ancho * 432) / 384)}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
    />
  );
}

export function Cantidad({
  n,
  cambia,
  minimo = 1,
  de,
}: {
  n: number;
  cambia(n: number): void;
  minimo?: number;
  de: string;
}) {
  return (
    <div className="cantidad" role="group" aria-label={`Cantidad de ${de}`}>
      <button type="button" onClick={() => cambia(n - 1)} disabled={n <= minimo} aria-label="Uno menos">
        <Menos />
      </button>
      <output aria-live="polite">{n}</output>
      <button type="button" onClick={() => cambia(n + 1)} disabled={n >= TOPE} aria-label="Uno más">
        <Mas />
      </button>
    </div>
  );
}
