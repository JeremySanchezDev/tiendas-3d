import "./ventas.css";
import type { FC, ReactNode } from "react";
import type { Seccion } from "../caja";
import { porAtender, porReponer } from "../resumen";
import { Cobrar } from "./Cobrar";
import { DeTienda, Icono, type Tienda, useDatos, useTiendaDe } from "./comun";
import { Pedidos } from "./Pedidos";
import { Productos } from "./Productos";
import { Ventas } from "./Ventas";

const PARTES: Record<Seccion, { nombre: string; Vista: FC }> = {
  cobrar: { nombre: "Cobrar", Vista: Cobrar },
  pedidos: { nombre: "Pedidos", Vista: Pedidos },
  productos: { nombre: "Productos", Vista: Productos },
  ventas: { nombre: "Ventas", Vista: Ventas },
};
function Partes() {
  const { caja } = useTiendaDe(),
    d = useDatos(),
    seccion = caja.use((s) => s.seccion),
    avisa: Partial<Record<Seccion, [number, string]>> = {
      pedidos: [porAtender(d).length, "por atender"],
      productos: [porReponer(d, caja.libro.catalogo).length, "por reponer"],
    };
  return (
    <nav className="v-partes" aria-label="Sistema de ventas">
      {(Object.keys(PARTES) as Seccion[]).map((s) => {
        const a = avisa[s];
        return (
          <button key={s} type="button" aria-current={seccion === s ? "page" : undefined} onClick={() => caja.ir(s)}>
            {Icono[s]}
            <span>{PARTES[s].nombre}</span>
            {a && a[0] > 0 && (
              <b>
                {a[0]}
                <span className="oculto"> {a[1]}</span>
              </b>
            )}
          </button>
        );
      })}
    </nav>
  );
}
function Cuerpo({ dentro }: { dentro: boolean }) {
  const { caja } = useTiendaDe(),
    s = caja.use((x) => x.seccion),
    { nombre, Vista } = PARTES[s];
  return (
    <div className="v-cuerpo" key={s} data-seccion={s}>
      <h1 className={dentro ? "oculto" : undefined}>{nombre}</h1>
      <Vista />
    </div>
  );
}
/** El sistema de ventas: se usa solo, a pantalla completa, o dentro de la tienda 3D. Se acomoda al ancho que le den. */
export function Sistema({
  tienda,
  marca,
  extra,
  dentro = false,
}: {
  tienda: Tienda;
  marca: ReactNode;
  /** lo que va junto a la marca: volver a la tienda, cerrar */ extra?: ReactNode;
  dentro?: boolean;
}) {
  return (
    <DeTienda value={tienda}>
      <div className="sistema" data-dentro={dentro}>
        <div className="v-marco">
          <header className="v-cabeza">
            {marca}
            {extra}
          </header>
          <Partes />
          <Cuerpo dentro={dentro} />
        </div>
      </div>
    </DeTienda>
  );
}
