import { useState } from "react";
import { soles } from "@motor/dinero";
import { LUCES, type Luz, type Respuestas, sugerir } from "../datos/productos";
import { cerrarPanel, useTienda, verDeCerca } from "../tienda";
import { Dialogo } from "@motor/ui/Dialogo";
import { SignoLuz } from "./iconos";
import { franja, Retrato } from "./piezas";

const MEMORIA: [Respuestas["memoria"], string][] = [
  ["siempre", "Casi todos los días"],
  ["semana", "Una vez por semana"],
  ["nunca", "Se me olvida"],
];
export function PanelGuia() {
  const abierto = useTienda((s) => s.panel === "guia"),
    [luz, setLuz] = useState<Luz | null>(null),
    [mascotas, setMascotas] = useState<boolean | null>(null),
    [memoria, setMemoria] = useState<Respuestas["memoria"] | null>(null),
    faltan = [luz, mascotas, memoria].filter((x) => x === null).length,
    L = luz && mascotas !== null && memoria ? sugerir({ luz, mascotas, memoria }) : null;
  return (
    <Dialogo abierto={abierto} alCerrar={cerrarPanel} titulo="Ayúdame a elegir" clase="media">
      <div className="guia">
        <form className="guia-preguntas" onSubmit={(e) => e.preventDefault()}>
          <fieldset className="opciones grandes">
            <legend>¿Cuánta luz entra donde la pondrás?</legend>
            {(Object.keys(LUCES) as Luz[]).map((l) => (
              <label key={l}>
                <input type="radio" name="g-luz" checked={luz === l} onChange={() => setLuz(l)} />
                <span>
                  <SignoLuz luz={l} />
                  {l === "sombra" ? "Poca luz" : LUCES[l].nombre}
                </span>
              </label>
            ))}
          </fieldset>
          <fieldset className="opciones grandes">
            <legend>¿Hay perros o gatos en casa?</legend>
            {(
              [
                [true, "Sí"],
                [false, "No"],
              ] as const
            ).map(([v, t]) => (
              <label key={t}>
                <input type="radio" name="g-mascotas" checked={mascotas === v} onChange={() => setMascotas(v)} />
                <span>{t}</span>
              </label>
            ))}
          </fieldset>
          <fieldset className="opciones grandes">
            <legend>¿Cada cuánto te acuerdas de regar?</legend>
            {MEMORIA.map(([v, t]) => (
              <label key={v}>
                <input type="radio" name="g-memoria" checked={memoria === v} onChange={() => setMemoria(v)} />
                <span>{t}</span>
              </label>
            ))}
          </fieldset>
        </form>
        <div className="guia-respuesta" aria-live="polite">
          {!L && (
            <p className="guia-espera">
              {faltan === 3
                ? "Responde y te mostramos las plantas que mejor encajan contigo."
                : faltan === 1
                  ? "Falta una respuesta."
                  : "Faltan dos respuestas."}
            </p>
          )}
          {L && L.length === 0 && (
            <p className="guia-espera">
              Con poca luz, mascotas y riegos olvidados no tenemos una planta que podamos recomendarte con tranquilidad.
              Prueba acercarla a una ventana.
            </p>
          )}
          {L && L.length > 0 && (
            <>
              <h2>{L.length === 1 ? "Esta va contigo" : "Estas van contigo"}</h2>
              <ol className="sugeridas">
                {L.map(({ p, porque }) => (
                  <li key={p.id} style={franja(p)}>
                    <button type="button" onClick={() => verDeCerca(p.id)}>
                      <span className="foto">
                        <Retrato id={p.id} />
                      </span>
                      <span>
                        <b>{p.nombre}</b>
                        <em>{soles(p.precio)}</em>
                        <small>{porque}</small>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      </div>
    </Dialogo>
  );
}
