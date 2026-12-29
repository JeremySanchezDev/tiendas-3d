import { useEffect, useState } from "react";
import { type Linea, soles, total, unidades } from "@motor/dinero";
import { type Armada, dentroDe, gabineteDe, sueltas } from "../datos/armadas";
import { precioDe } from "../datos/pedido";
import { Dialogo } from "@motor/ui/Dialogo";
import { consumo, faltan, revisar, una } from "../datos/compat";
import { producto } from "../datos/productos";
import {
  abrirArmada,
  abrirAsesoria,
  abrirPanel,
  cambiar,
  cerrarPanel,
  irACaja,
  irAMesa,
  loQueLleva,
  quitarArmada,
  reponer,
  TOPE,
  useTienda,
  verOpciones,
} from "../tienda";
import { Alerta, Armar, Bien, Papelera, Tipo } from "./iconos";
import { Cantidad, CORTO, Quedan, Retrato, useEquipo, useHay, VARIAS } from "./piezas";

/** Hasta dónde se puede subir: lo que hay en la tienda, sin contar lo que ya va armado. */
function Cuantas({ id, ...x }: { id: string; n: number; cambia(n: number): void; de: string }) {
  const armadas = useTienda((s) => dentroDe(s.armadas, id));
  return <Cantidad {...x} maximo={Math.min(TOPE, useHay(id)) - armadas} />;
}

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
    armadas = useTienda((s) => s.armadas),
    cajas = sueltas(carro, armadas),
    plana = useTienda((s) => s.fase === "plana"),
    mesa = useTienda((s) => !!s.mesa),
    [quitada, setQuitada] = useState<{ que: string; carro: Linea[]; armadas: Armada[] } | null>(null),
    suma = total(carro, (id) => producto(id).precio);
  useEffect(() => {
    if (!abierto) setQuitada(null);
  }, [abierto]);
  const quitar = (id: string): void => {
    setQuitada({ que: producto(id).nombre, carro, armadas });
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
                {mesa ? "Volver a la mesa" : cajas.length ? "Armarla en la mesa" : "Armar otra"}
              </button>
            )}
          </div>
        )
      }
    >
      {quitada && (
        <p className="quitada" role="status">
          Quitaste {quitada.que}.{" "}
          <button
            type="button"
            className="enlace"
            onClick={() => {
              reponer(quitada.carro, quitada.armadas);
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
          {armadas.map((a) => (
            <article key={a.k} className="armada">
              <span className="foto">
                <Retrato id={gabineteDe(a) ?? a.ids[0]!} ancho={200} />
              </span>
              <div>
                <h3>Tu PC armada</h3>
                <p className="menor">
                  <Bien /> La armaste tú y encendió
                </p>
              </div>
              <strong>{soles(precioDe(a))}</strong>
              <details>
                <summary>Ver sus {a.ids.length} piezas</summary>
                <ul>
                  {a.ids.map((id, i) => (
                    <li key={i}>
                      <span>{producto(id).nombre}</span>
                      <span>{soles(producto(id).precio)}</span>
                    </li>
                  ))}
                </ul>
              </details>
              <div className="armada-pie">
                {!plana && (
                  <button type="button" className="secundario" onClick={() => abrirArmada(a.k)}>
                    Cambiarle algo
                  </button>
                )}
                <button
                  type="button"
                  className="quitar"
                  aria-label="Quitar tu PC armada"
                  onClick={() => {
                    setQuitada({ que: "tu PC armada", carro, armadas });
                    quitarArmada(a.k);
                  }}
                >
                  <Papelera />
                </button>
              </div>
            </article>
          ))}
          <Revision />
          <ul className="lineas">
            {cajas.map(({ id, n }) => {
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
                    <Quedan id={id} />
                  </div>
                  <strong className="linea-importe">{soles(p.precio * n)}</strong>
                  <Cuantas
                    id={id}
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
