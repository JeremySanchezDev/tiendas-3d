import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { enlaceDe } from "../../codigo";
import { soles } from "../../dinero";
import { DibujoQr } from "../../ui/Codigo";
import type { Articulo } from "../libro";
import { Icono, useTiendaDe } from "./comun";

function Etiqueta({ a }: { a: Articulo }) {
  const { caja, nombre } = useTiendaDe();
  return (
    <>
      <DibujoQr texto={enlaceDe(caja.tienda, a.id)} />
      <span>
        <b>{a.nombre}</b>
        <strong>{soles(a.precio)}</strong>
        <small>{nombre}</small>
      </span>
    </>
  );
}
/** Las etiquetas con el QR de cada producto, listas para imprimir y pegar. */
export function Etiquetas({ alVolver }: { alVolver(): void }) {
  const { caja } = useTiendaDe(),
    todos = useMemo(() => [...caja.libro.catalogo.values()].filter((a) => !a.servicio), [caja]),
    grupos = useMemo(() => [...new Set(todos.map((a) => a.grupo))], [todos]),
    [grupo, setGrupo] = useState(""),
    [fuera, setFuera] = useState<ReadonlySet<string>>(new Set()),
    titulo = useRef<HTMLHeadingElement>(null),
    L = todos.filter((a) => !grupo || a.grupo === grupo),
    van = L.filter((a) => !fuera.has(a.id));
  useEffect(() => titulo.current?.focus({ preventScroll: true }), []);
  const alterna = (id: string): void =>
    setFuera((f) => {
      const g = new Set(f);
      if (!g.delete(id)) g.add(id);
      return g;
    });
  return (
    <div className="v-etiquetas">
      <div className="v-etiquetas-cabeza">
        <button type="button" className="enlace v-volver" onClick={alVolver}>
          {Icono.atras}
          Volver a productos
        </button>
        <h2 ref={titulo} tabIndex={-1}>
          Etiquetas con QR
        </h2>
        <p className="menor">Al escanear una se abre su producto. Toca las que no quieras imprimir.</p>
        <button type="button" className="principal" disabled={!van.length} onClick={() => print()}>
          {Icono.imprimir}
          Imprimir {van.length === 1 ? "1 etiqueta" : `${van.length} etiquetas`}
        </button>
      </div>
      <div className="v-grupos" role="group" aria-label="Filtrar por grupo">
        {["", ...grupos].map((g) => (
          <button key={g} type="button" aria-pressed={grupo === g} onClick={() => setGrupo(g)}>
            {g || "Todo"}
          </button>
        ))}
      </div>
      <ul>
        {L.map((a) => (
          <li key={a.id}>
            <button type="button" className="v-etiqueta" aria-pressed={!fuera.has(a.id)} onClick={() => alterna(a.id)}>
              <Etiqueta a={a} />
            </button>
          </li>
        ))}
      </ul>
      {createPortal(
        <div className="v-hoja" aria-hidden="true">
          {van.map((a) => (
            <div key={a.id} className="v-etiqueta">
              <Etiqueta a={a} />
            </div>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}
