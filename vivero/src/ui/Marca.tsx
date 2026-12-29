import type { CSSProperties } from "react";

/** Las dos hojas del brote. `abre` va de 0 a 1 en cada una mientras carga la tienda. */
function Hojas({ abre = [1, 1] }: { abre?: [number, number] }) {
  const nace = (k: number): CSSProperties => ({ transformOrigin: "23px 32px", transform: `scale(${k})` });
  return (
    <>
      <path style={nace(abre[0])} className="hoja-a" d="M23 31C22 17 13 9 0 9c0 14 8 22 23 22z" />
      <path style={nace(abre[1])} className="hoja-b" d="M23 26C23 11 31 2 46 1c0 15-8 25-23 25z" />
    </>
  );
}
/** La marca: el nombre va dentro de una raíz cuadrada. La raya es la tierra, el gancho es la raíz que baja y encima crece el brote. */
export const Marca = () => (
  <span className="marca">
    <svg className="gancho" viewBox="0 0 26 46" aria-hidden="true">
      <path d="M2 26 8 22.800 15.500 41.500 24.600 2H27" />
    </svg>
    <span className="bajo-raiz">
      <b>Raíz Cuadrada</b>
      <svg className="brote" viewBox="0 0 46 33" aria-hidden="true">
        <Hojas />
      </svg>
    </span>
  </span>
);
/** Mientras abre el vivero: la raíz se dibuja con lo que ya cargó, dice cuánto va y al final brota. */
export function RaizQueCrece({ avance }: { avance: number }) {
  const hoja = (desde: number): number => Math.max(0, Math.min(1, (avance - desde) / 0.16));
  return (
    <svg className="raiz-crece" viewBox="0 0 200 132" aria-hidden="true">
      <path className="trazo guia" d="M8 84 24 75 44 124 66 50H192" pathLength="1" />
      <path className="trazo" d="M8 84 24 75 44 124 66 50H192" pathLength="1" strokeDashoffset={1 - avance} />
      <path className="tallo" d="M140 50V34" pathLength="1" strokeDashoffset={1 - hoja(0.66)} />
      <g transform="translate(117 7)">
        <Hojas abre={[hoja(0.72), hoja(0.84)]} />
      </g>
      <text x="128" y="112" textAnchor="middle">
        {Math.round(avance * 100)}
      </text>
    </svg>
  );
}
