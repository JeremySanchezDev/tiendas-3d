import { soles } from "../../dinero";
import type { Turno } from "../turno";

/** Quién está en la caja, lo que dijo y qué toca hacer ahora. */
export function Cliente({ turno }: { turno: Turno<string> }) {
  const { visita, dice, fase } = turno.use();
  turno.caja.use(); // lo que toca cambia con cada producto que se pasa
  return (
    <section className="v-cliente" aria-label="Cliente en la caja" data-fase={fase}>
      <div role="status">
        {visita && dice && (
          <p className="v-dice">
            <b>{visita.nombre}:</b> {dice}
          </p>
        )}
        <p className="v-toca">{turno.toca()}</p>
      </div>
      {turno.porLeer && visita?.pedido && (
        <button type="button" className="principal" onClick={() => turno.leer()}>
          Leer su código
        </button>
      )}
    </section>
  );
}
/** Lo que va del turno, en la cabecera. */
export function MiTurno({ turno }: { turno: Turno<string> }) {
  const { atendidos: n, vendido } = turno.use();
  return (
    <p className="v-turno">
      <b>Tú atiendes</b>
      <span>{n ? `${n === 1 ? "1 cliente" : `${n} clientes`}, ${soles(vendido)}` : "Tu primera venta"}</span>
    </p>
  );
}
