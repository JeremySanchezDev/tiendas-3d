import { useEffect, useState } from "react";
import { type Linea, soles, total } from "@motor/dinero";
import { GRATIS_DESDE, ENVIO } from "../datos/pedido";
import { producto } from "../datos/productos";
import { abrirPanel, cambiar, cerrarPanel, irACaja, loQueLleva, reponer, TOPE, useTienda } from "../tienda";
import { Dialogo } from "@motor/ui/Dialogo";
import { Papelera } from "./iconos";
import { Cantidad, franja, Quedan, Retrato, useHay } from "./piezas";

function Cuantas({ id, ...x }: { id: string; n: number; cambia(n: number): void; de: string }) {
  return <Cantidad {...x} maximo={Math.min(TOPE, useHay(id))} />;
}
export function PanelCarretilla() {
  const abierto = useTienda((s) => s.panel === "carretilla"),
    carro = useTienda(loQueLleva),
    plana = useTienda((s) => s.fase === "plana"),
    [quitada, setQuitada] = useState<{ id: string; antes: Linea[] } | null>(null),
    suma = total(carro, (id) => producto(id).precio),
    falta = GRATIS_DESDE - suma;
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
      titulo="Tu carretilla"
      clase="lateral"
      pie={
        carro.length > 0 && (
          <div className="cierre">
            <p className="total">
              <span>Total</span>
              <strong>{soles(suma)}</strong>
            </p>
            <p className="menor">
              {falta > 0
                ? `Recojo gratis en el vivero. Envío: ${soles(ENVIO)}, o gratis si agregas ${soles(falta)} más.`
                : "El envío te sale gratis."}
            </p>
            <button type="button" className="principal" onClick={irACaja}>
              {plana ? "Hacer el pedido" : "Ir a la caja"}
            </button>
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
            {plana ? "Agrega plantas desde el catálogo." : "Toca una planta en las mesas o búscala en el catálogo."}
          </p>
          <button type="button" className="principal" onClick={() => (plana ? cerrarPanel() : abrirPanel("catalogo"))}>
            Ver el catálogo
          </button>
        </div>
      ) : (
        <ul className="lineas">
          {carro.map(({ id, n }) => {
            const p = producto(id);
            return (
              <li key={id} style={franja(p)}>
                <span className="foto">
                  <Retrato id={id} />
                </span>
                <div className="linea-texto">
                  <b>{p.nombre}</b>
                  <small>
                    {soles(p.precio)} cada {p.luz ? "una" : "unidad"}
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
      )}
    </Dialogo>
  );
}
