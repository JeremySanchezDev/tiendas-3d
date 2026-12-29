import { CARAS, TRES } from "../marca";

/** La marca: el nombre lleva su exponente. */
export const Marca = () => (
  <span className="marca">
    <svg className="cubo" viewBox="4 12 46 51" aria-hidden="true">
      <path className="cara-a" d={CARAS.arriba} />
      <path className="cara-i" d={CARAS.izquierda} />
      <path className="cara-d" d={CARAS.derecha} />
    </svg>
    <b>Al Cubo</b>
    <svg className="tres" viewBox="52 2 11 18.500" aria-hidden="true">
      <path d={TRES} />
    </svg>
  </span>
);
/** Mientras abre la tienda: cada cara llega por su eje, como piezas que encajan, y con el cubo completo aparece el exponente. */
export function CuboQueSeArma({ avance }: { avance: number }) {
  const llega = (desde: number): number => Math.max(0, Math.min(1, (avance - desde) / 0.26)),
    cara = (clase: string, d: string, desde: number, dx: number, dy: number) => {
      const k = llega(desde);
      return (
        <>
          <path className="hueco" d={d} />
          <path
            className={clase}
            d={d}
            style={{ transform: `translate(${dx * (1 - k)}px, ${dy * (1 - k)}px)`, opacity: k }}
          />
        </>
      );
    };
  return (
    <svg className="cubo-arma" viewBox="-6 -6 76 76" aria-hidden="true">
      {cara("cara-i", CARAS.izquierda, 0.04, -13, 7.5)}
      {cara("cara-d", CARAS.derecha, 0.34, 13, 7.5)}
      {cara("cara-a", CARAS.arriba, 0.64, 0, -15)}
      <path className="tres" d={TRES} style={{ scale: String(llega(0.74) * 1.25) }} />
    </svg>
  );
}
