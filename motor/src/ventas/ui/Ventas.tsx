import { useState } from "react";
import { soles } from "../../dinero";
import { PAGOS } from "../../pagos";
import { inicioDelDia } from "../ejemplo";
import { resumir } from "../resumen";
import { Recibo } from "./Cobrar";
import { Confirma, dia, ESTADO, hora, Icono, useAhora, useDatos, useTiendaDe } from "./comun";

const LETRA = new Intl.DateTimeFormat("es-PE", { weekday: "narrow" });
/** Barras acostadas con su nombre y su importe a la vista. */
function Ranking({ titulo, L }: { titulo: string; L: { id: string; nombre: string; n: string; total: number }[] }) {
  const tope = Math.max(1, ...L.map((x) => x.total));
  return (
    <section className="v-ranking">
      <h3>{titulo}</h3>
      <ol>
        {L.map((x) => (
          <li key={x.id}>
            <span>
              {x.nombre} <small>{x.n}</small>
            </span>
            <b>{soles(x.total)}</b>
            <i style={{ width: `${(x.total / tope) * 100}%` }} aria-hidden="true" />
          </li>
        ))}
      </ol>
    </section>
  );
}
export function Ventas() {
  const { caja } = useTiendaDe(),
    d = useDatos(),
    ahora = useAhora(),
    [dias, setDias] = useState(7),
    [uno, setUno] = useState<number | null>(null),
    [mira, setMira] = useState<string | null>(null),
    [falta, setFalta] = useState(""),
    r = resumir(d, dias, ahora),
    tope = Math.max(1, ...r.dias.map((x) => x.total)),
    alto = r.dias.reduce((a, b) => (b.total > a.total ? b : a)),
    L = d.ventas.filter((v) => (uno === null ? v.cuando >= r.dias[0]!.desde : inicioDelDia(v.cuando) === uno)),
    ejemplo = d.ventas.some((v) => v.ejemplo),
    nombre = (id: string): string => caja.libro.catalogo.get(id)?.nombre ?? id;
  return (
    <div className="v-ventas">
      <div className="v-filtros en-fila">
        <div className="v-grupos" role="group" aria-label="Periodo">
          {[7, 14].map((n) => (
            <button key={n} type="button" aria-pressed={dias === n} onClick={() => (setDias(n), setUno(null))}>
              Últimos {n} días
            </button>
          ))}
        </div>
      </div>
      <div className="v-cifras">
        <p>
          Cobrado
          <strong>{soles(r.total)}</strong>
        </p>
        <p>
          Ventas
          <strong>{r.n}</strong>
        </p>
        <p>
          Promedio por venta
          <strong>{soles(r.promedio)}</strong>
        </p>
        <p>
          Pedidas en la web
          <strong>{r.web}</strong>
        </p>
      </div>
      <section className="v-dias" aria-labelledby="v-dias">
        <h3 id="v-dias">Cobrado por día</h3>
        <div role="group" aria-label="Toca un día para ver sus ventas">
          {r.dias.map((x, i) => (
            <button
              key={x.desde}
              type="button"
              aria-pressed={uno === x.desde}
              aria-label={`${dia(x.desde)}: ${soles(x.total)}, ${x.n} ${x.n === 1 ? "venta" : "ventas"}`}
              onClick={() => setUno(uno === x.desde ? null : x.desde)}
            >
              <span className="v-barra">
                {x === alto && x.total > 0 && <small>{soles(x.total)}</small>}
                <i style={{ height: `${(x.total / tope) * 100}%` }} />
              </span>
              <span className="v-pie">{i === r.dias.length - 1 ? "Hoy" : LETRA.format(x.desde)}</span>
              <span className="v-dato" aria-hidden="true">
                <b>{soles(x.total)}</b>
                {dia(x.desde)}, {x.n} {x.n === 1 ? "venta" : "ventas"}
              </span>
            </button>
          ))}
        </div>
      </section>
      {r.n > 0 && (
        <div className="v-dos">
          <Ranking
            titulo="Lo que más se vendió"
            L={r.productos.slice(0, 5).map((p) => ({ id: p.id, nombre: nombre(p.id), n: `${p.n} u.`, total: p.total }))}
          />
          <Ranking
            titulo="Cómo pagaron"
            L={r.pagos.map((p) => ({
              id: p.pago,
              nombre: p.pago === "recibir" ? "Efectivo" : PAGOS[p.pago].nombre,
              n: `${p.n} ${p.n === 1 ? "venta" : "ventas"}`,
              total: p.total,
            }))}
          />
        </div>
      )}
      <section aria-labelledby="v-historial">
        <h3 id="v-historial">
          {uno === null ? "Todas las ventas del periodo" : `Ventas del ${dia(uno).toLowerCase()}`}
          {uno !== null && (
            <button type="button" className="enlace" onClick={() => setUno(null)}>
              Ver todas
            </button>
          )}
        </h3>
        {falta && (
          <p className="error" role="alert">
            {falta}
          </p>
        )}
        {L.length ? (
          <table className="v-tabla v-historial">
            <caption className="oculto">Ventas, de la más reciente a la más antigua</caption>
            <thead>
              <tr>
                <th scope="col">Venta</th>
                <th scope="col">Cliente</th>
                <th scope="col">Pago</th>
                <th scope="col">Estado</th>
                <th scope="col" className="cifra">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {L.slice(0, 60).map((v) => [
                <tr key={v.numero} data-anulada={v.estado === "anulada"}>
                  <th scope="row">
                    <button
                      type="button"
                      className="enlace"
                      aria-expanded={mira === v.numero}
                      onClick={() => setMira(mira === v.numero ? null : v.numero)}
                    >
                      {v.numero}
                    </button>
                    <small>
                      {dia(v.cuando)}, {hora(v.cuando)}
                    </small>
                  </th>
                  <td>{v.cliente}</td>
                  <td>{v.detalle}</td>
                  <td>{ESTADO[v.estado]}</td>
                  <td className="cifra">{soles(v.total)}</td>
                </tr>,
                mira === v.numero && (
                  <tr key={`${v.numero}-d`} data-abierto>
                    <td colSpan={5}>
                      <Recibo v={v} />
                      {v.estado !== "anulada" && (
                        <Confirma
                          texto="Anular la venta"
                          pregunta="Los productos vuelven al stock."
                          hacer={() =>
                            void caja.libro
                              .hacer({ t: "anular", numero: v.numero })
                              .then((x) => setFalta(x.bien ? "" : x.falta))
                          }
                        />
                      )}
                    </td>
                  </tr>
                ),
              ])}
            </tbody>
          </table>
        ) : (
          <p className="v-nada">Sin ventas en estos días. Cobra la primera en «Cobrar».</p>
        )}
      </section>
      <p className="v-ejemplo">
        {Icono.alerta}
        <span>
          {ejemplo
            ? "Las primeras ventas son de ejemplo, para que veas cómo trabaja. Los clientes de la tienda 3D suman las suyas. "
            : "Aquí están tus ventas y lo que compran los clientes de la tienda 3D. "}
          {caja.libro.nube
            ? "Se guarda en la base de datos de la tienda, sin nombres ni direcciones de quien pide, y no se cobra nada."
            : "Todo se guarda en este navegador y no se cobra nada."}
        </span>
        {ejemplo ? (
          <Confirma
            texto="Empezar en blanco"
            pregunta="Se borran todas las ventas."
            hacer={() => void caja.libro.empezar("blanco")}
          />
        ) : (
          <Confirma
            texto="Volver al ejemplo"
            pregunta="Se reemplazan tus ventas y tu stock."
            hacer={() => void caja.libro.empezar("ejemplo")}
          />
        )}
      </p>
    </div>
  );
}
