import { type ReactNode, useDeferredValue, useMemo, useState } from "react";
import { soles } from "@motor/dinero";
import { Dialogo } from "@motor/ui/Dialogo";
import { costo, sugerir, type Uso, USOS } from "../datos/compat";
import { cerrarPanel, type Modo, useTienda } from "../tienda";
import { Piezas, Rinde } from "./Ficha";
import { Mejorar } from "./MiPc";
import { LlevarTodo } from "./piezas";

/** Del equipo completo más barato al más caro que se puede armar aquí. */
const DESDE = 2600,
  HASTA = 11000;
function Nueva({ uso, setUso, arriba }: { uso: Uso | null; setUso(u: Uso): void; arriba: ReactNode }) {
  const [tope, setTope] = useState(5000),
    quieto = useDeferredValue(tope),
    L = useMemo(() => (uso ? sugerir(uso, quieto) : null), [uso, quieto]);
  return (
    <div className="guia">
      <form className="guia-preguntas" onSubmit={(e) => e.preventDefault()}>
        {arriba}
        <fieldset className="opciones grandes usos">
          <legend>¿Para qué la usarás más?</legend>
          {(Object.keys(USOS) as Uso[]).map((u) => (
            <label key={u}>
              <input type="radio" name="uso" checked={uso === u} onChange={() => setUso(u)} />
              <span>
                {USOS[u].nombre}
                <small>{USOS[u].detalle}</small>
              </span>
            </label>
          ))}
        </fieldset>
        <div className="tope">
          <label htmlFor="tope">¿Hasta cuánto quieres gastar?</label>
          <output htmlFor="tope">{soles(tope)}</output>
          <input
            id="tope"
            type="range"
            min={DESDE}
            max={HASTA}
            step={100}
            value={tope}
            onChange={(e) => setTope(+e.target.value)}
            aria-valuetext={soles(tope)}
          />
          <p className="menor" aria-hidden="true">
            <span>{soles(DESDE)}</span>
            <span>{soles(HASTA)}</span>
          </p>
        </div>
        <p className="menor">Sin monitor, teclado ni mouse. Todas las piezas encajan entre sí.</p>
      </form>
      <div className="guia-respuesta" aria-live="polite">
        {!uso && (
          <p className="guia-espera">Elige un uso y te armamos la mejor computadora que alcance con ese monto.</p>
        )}
        {uso && !L && (
          <p className="guia-espera">Con {soles(tope)} no alcanza para una completa. Sube un poco el monto.</p>
        )}
        {L && (
          <>
            <div className="guia-titulo">
              <h2>{USOS[uso!].nombre}</h2>
              <strong>{soles(costo(L))}</strong>
            </div>
            <Rinde L={L} />
            <Piezas L={L} />
            <LlevarTodo ids={L.map((p) => p.id)} />
          </>
        )}
      </div>
    </div>
  );
}
const MODOS: [Modo, string][] = [
  ["mejorar", "Mejorar la mía"],
  ["nueva", "Armar una nueva"],
];
export function PanelGuia() {
  const abierto = useTienda((s) => s.panel === "guia"),
    modo = useTienda((s) => s.modo),
    [uso, setUso] = useState<Uso | null>(null);
  const arriba = (
    <fieldset className="opciones dos modos">
      <legend className="oculto">Qué quieres hacer</legend>
      {MODOS.map(([m, t]) => (
        <label key={m}>
          <input
            type="radio"
            name={`modo-${modo}`}
            checked={modo === m}
            onChange={() => useTienda.setState({ modo: m })}
          />
          <span>{t}</span>
        </label>
      ))}
    </fieldset>
  );
  return (
    <Dialogo abierto={abierto} alCerrar={cerrarPanel} titulo="Asesoría" clase="media asesoria">
      {modo === "mejorar" ? (
        <Mejorar uso={uso ?? "juegos"} setUso={setUso} arriba={arriba} />
      ) : (
        <Nueva uso={uso} setUso={setUso} arriba={arriba} />
      )}
    </Dialogo>
  );
}
