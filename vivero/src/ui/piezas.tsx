import type { CSSProperties } from "react";
import { FRANJA } from "../datos/colores";
import type { Producto } from "../datos/productos";
import { useLibro } from "@motor/ventas/guardado";
import { hay, POCO } from "@motor/ventas/libro";
import { TOPE } from "../tienda";
import { libro } from "../ventas";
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

/** Cuántos hay en la tienda ahora mismo. */
export const useHay = (id: string): number => hay(useLibro(libro), id);
/** Solo se dice cuando ya quedan pocos. */
export function Quedan({ id }: { id: string }) {
  const n = useHay(id);
  return n > POCO ? null : <span className="quedan">{n ? (n === 1 ? "Queda 1" : `Quedan ${n}`) : "Agotado"}</span>;
}

export function Cantidad({
  n,
  cambia,
  minimo = 1,
  maximo = TOPE,
  de,
}: {
  n: number;
  cambia(n: number): void;
  minimo?: number;
  maximo?: number;
  de: string;
}) {
  return (
    <div className="cantidad" role="group" aria-label={`Cantidad de ${de}`}>
      <button type="button" onClick={() => cambia(n - 1)} disabled={n <= minimo} aria-label="Uno menos">
        <Menos />
      </button>
      <output aria-live="polite">{n}</output>
      <button type="button" onClick={() => cambia(n + 1)} disabled={n >= maximo} aria-label="Uno más">
        <Mas />
      </button>
    </div>
  );
}
