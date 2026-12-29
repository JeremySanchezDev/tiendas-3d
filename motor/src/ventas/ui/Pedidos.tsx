import { useState } from "react";
import { soles } from "../../dinero";
import type { Pago } from "../../pagos";
import type { Venta } from "../libro";
import { porAtender } from "../resumen";
import { Confirma, EN_CAJA, Foto, hace, useAhora, useDatos, useTiendaDe } from "./comun";

function Pedido({ v, ahora }: { v: Venta; ahora: number }) {
  const { caja } = useTiendaDe(),
    [pago, setPago] = useState<Pago>("recibir"),
    [falta, setFalta] = useState(""),
    hacer = async (o: Parameters<typeof caja.libro.hacer>[0]): Promise<void> => {
      const r = await caja.libro.hacer(o);
      setFalta(r.bien ? "" : r.falta);
    },
    lista = v.estado === "lista",
    cobra = lista && !v.cobrada;
  return (
    <li className="v-pedido">
      <header>
        <h3>{v.cliente}</h3>
        <span>
          {v.numero}, {hace(v.cuando, ahora)}
        </span>
      </header>
      <ul>
        {v.renglones.map((r) => (
          <li key={r.id}>
            <Foto id={r.id} />
            <span>
              <b>{r.n}</b> × {caja.libro.catalogo.get(r.id)?.nombre}
            </span>
          </li>
        ))}
      </ul>
      <p>
        {v.destino
          ? `Envío a ${v.destino.direccion}, ${v.destino.distrito}${v.destino.referencia ? ` (${v.destino.referencia})` : ""}`
          : v.domicilio
            ? "Envío a domicilio. La dirección la tiene quien lo pidió: que te la mande por WhatsApp."
            : "Lo recoge en la tienda"}
        {v.nota && (
          <>
            <br />
            Nota: {v.nota}
          </>
        )}
      </p>
      <p className="v-debe" data-debe={!v.cobrada}>
        <b>{soles(v.total)}</b> {v.cobrada ? `pagado con ${v.detalle}` : "por cobrar al entregar"}
      </p>
      {cobra && (
        <label className="v-elige">
          Paga con{" "}
          <select value={pago} onChange={(e) => setPago(e.target.value as Pago)}>
            {EN_CAJA.map(([p, n]) => (
              <option key={p} value={p}>
                {n}
              </option>
            ))}
          </select>
        </label>
      )}
      {falta && (
        <p className="error" role="alert">
          {falta}
        </p>
      )}
      <footer>
        <button
          type="button"
          className="principal"
          onClick={() => void hacer({ t: "avanzar", numero: v.numero, de: v.estado, ...(cobra ? { pago } : {}) })}
        >
          {!lista ? "Ya está listo" : cobra ? "Cobrar y entregar" : "Entregar"}
        </button>
        <Confirma
          texto="Anular"
          pregunta="Vuelve al stock."
          hacer={() => void hacer({ t: "anular", numero: v.numero })}
        />
      </footer>
    </li>
  );
}
/** Lo que pidieron los clientes desde la tienda: primero se prepara, después se entrega. */
export function Pedidos() {
  const L = porAtender(useDatos()),
    ahora = useAhora();
  return (
    <div className="v-pedidos">
      {(
        [
          ["por-preparar", "Por preparar", "Nada por preparar. Los pedidos de la tienda llegan aquí solos."],
          ["lista", "Listos para entregar", "Nada esperando entrega."],
        ] as const
      ).map(([e, titulo, nada]) => {
        const M = L.filter((v) => v.estado === e);
        return (
          <section key={e} aria-labelledby={`v-${e}`}>
            <h2 id={`v-${e}`}>
              {titulo} <span>{M.length}</span>
            </h2>
            {M.length ? (
              <ul>
                {M.map((v) => (
                  <Pedido key={v.numero} v={v} ahora={ahora} />
                ))}
              </ul>
            ) : (
              <p className="v-nada">{nada}</p>
            )}
          </section>
        );
      })}
    </div>
  );
}
