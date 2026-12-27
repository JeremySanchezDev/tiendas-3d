import { useEffect, useState } from "react";
import { type Linea, soles, total, unidades } from "@motor/dinero";
import { Dialogo } from "@motor/ui/Dialogo";
import { consumo, faltan, revisar, una } from "../datos/compat";
import { producto } from "../datos/productos";
import {
  abrirAsesoria,
  abrirPanel,
  cambiar,
  cerrarPanel,
  irACaja,
  irAMesa,
  loQueLleva,
  reponer,
  useTienda,
  verOpciones,
} from "../tienda";
import { Alerta, Armar, Bien, Papelera, Tipo } from "./iconos";
import { Cantidad, CORTO, Retrato, useEquipo, VARIAS } from "./piezas";

/** Cómo va la computadora que saldría de este carrito. Solo opina si parece que se está armando una. */
function Revision() {
  const E = useEquipo(),
    C = revisar(E),
    malos = C.filter((c) => c.nivel === "error"),
    F = faltan(E),
    sola = E.length < 2 || E.every((p) => p.categoria === E[0]!.categoria),
    fuente = una(E, "fuente");
  if (sola) return null;
  if (malos.length)
    return (
      <section className="revision" aria-label="Compatibilidad">
        <ul className="choques">
          {malos.map((c) => {
            const cual = producto(c.piezas[0]!).categoria;
            return (
              <li key={c.regla} data-nivel="error">
                <Alerta />
                <p>
                  <b>{c.texto}</b> <span>{c.arreglo}</span>
                  <button type="button" className="enlace" onClick={() => verOpciones(cual)}>
                    Ver {VARIAS[cual]} que encajan
                  </button>
                </p>
              </li>
            );
          })}
        </ul>
      </section>
    );
  return (
    <section className="revision" aria-label="Compatibilidad">
      <p className="encaje-titulo">
        <Bien />
        {F.length ? "Todo encaja hasta ahora" : "Computadora completa: todo encaja"}
      </p>
      {F.length > 0 && (
        <div className="faltan">
          <p>Para que encienda falta:</p>
          {F.map((c) => (
            <button key={c} type="button" onClick={() => verOpciones(c)}>
              <Tipo de={c} />
              {CORTO[c]}
            </button>
          ))}
        </div>
      )}
      {C.length > 0 && (
        <ul className="choques">
          {C.map((c) => (
            <li key={c.regla} data-nivel="aviso">
              <Alerta />
              <p>
                {c.texto} <span>{c.arreglo}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
      {!F.length && !C.length && fuente && (
        <p className="menor">
          Puede pedir hasta {consumo(E)} W y la fuente da {fuente.vatios}.
        </p>
      )}
    </section>
  );
}

export function PanelCarrito() {
  const abierto = useTienda((s) => s.panel === "carrito"),
    carro = useTienda(loQueLleva),
    plana = useTienda((s) => s.fase === "plana"),
    mesa = useTienda((s) => !!s.mesa),
    [quitada, setQuitada] = useState<{ id: string; antes: Linea[] } | null>(null),
    suma = total(carro, (id) => producto(id).precio);
  useEffect(() => {
    if (!abierto) setQuitada(null);
  }, [abierto]);
  const quitar = (id: string): void => {
    setQuitada({ id, antes: carro });
    cambiar(id, 0);
  };
  return (
    <Dialogo
      abierto={abierto}
      alCerrar={cerrarPanel}
      titulo="Tu carrito"
      clase="lateral"
      pie={
        carro.length > 0 && (
          <div className="cierre">
            <p className="total">
              <span>Total, {unidades(carro) === 1 ? "1 pieza" : `${unidades(carro)} piezas`}</span>
              <strong>{soles(suma)}</strong>
            </p>
            <button type="button" className="principal" onClick={irACaja}>
              {plana ? "Hacer el pedido" : "Ir a la caja"}
            </button>
            {!plana && (
              <button type="button" className="secundario" onClick={mesa ? cerrarPanel : irAMesa}>
                <Armar />
                {mesa ? "Volver a la mesa" : "Armarla en la mesa"}
              </button>
            )}
          </div>
        )
      }
    >
      {quitada && (
        <p className="quitada" role="status">
          Quitaste {producto(quitada.id).nombre}.{" "}
          <button
            type="button"
            className="enlace"
            onClick={() => {
              reponer(quitada.antes);
              setQuitada(null);
            }}
          >
            Deshacer
          </button>
        </p>
      )}
      {carro.length === 0 ? (
        <div className="nada">
          <p>Todavía no llevas nada.</p>
          <p className="menor">
            {plana ? "Agrega piezas del catálogo" : "Toca una pieza en los estantes"} o deja que te sugiramos una
            computadora completa.
          </p>
          <button type="button" className="principal" onClick={() => abrirAsesoria("nueva")}>
            Ayúdame a elegir
          </button>
          <button type="button" className="secundario" onClick={() => (plana ? cerrarPanel() : abrirPanel("catalogo"))}>
            Ver el catálogo
          </button>
        </div>
      ) : (
        <>
          <Revision />
          <ul className="lineas">
            {carro.map(({ id, n }) => {
              const p = producto(id);
              return (
                <li key={id}>
                  <span className="foto">
                    <Retrato id={id} ancho={200} />
                  </span>
                  <div className="linea-texto">
                    <b>{p.nombre}</b>
                    <small>
                      {CORTO[p.categoria]}
                      {n > 1 && `, ${soles(p.precio)} cada uno`}
                    </small>
                  </div>
                  <strong className="linea-importe">{soles(p.precio * n)}</strong>
                  <Cantidad
                    n={n}
                    cambia={(k) => {
                      setQuitada(null);
                      cambiar(id, k);
                    }}
                    de={p.nombre}
                  />
                  <button type="button" className="quitar" onClick={() => quitar(id)} aria-label={`Quitar ${p.nombre}`}>
                    <Papelera />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Dialogo>
  );
}
