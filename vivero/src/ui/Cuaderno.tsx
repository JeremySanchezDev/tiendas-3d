import {
  conocida,
  cuantasPartes,
  nombreDe,
  REGIONES,
  retratoDe,
  type Saber,
  SABERES,
  seConoce,
} from "../datos/conocer";
import type { Cultivo } from "../huerto/parcela";
import { abrirPanel, cerrarPanel, conocer, darPista, irASembrar, useTienda } from "../tienda";
import { Dialogo } from "@motor/ui/Dialogo";
import { Retrato } from "./piezas";

/** Una planta de maceta: se abre en el vivero, por la pestaña donde se aprende de ella. */
function Lamina({ s }: { s: Saber }) {
  const vistas = useTienda((e) => cuantasPartes(e.cuaderno, s.id)),
    n = s.partes.length,
    ya = vistas === n;
  return (
    <li>
      <button type="button" className="hallazgo" data-ya={ya} onClick={() => conocer(s.id)}>
        <span className="foto">
          <Retrato id={retratoDe(s.id)} ancho={240} />
        </span>
        <b>{nombreDe(s.id)}</b>
        <small>{ya ? s.origen : vistas ? `Viste ${vistas} de ${n}` : "Por conocer"}</small>
      </button>
    </li>
  );
}
/** Los cultivos se conocen con las manos en la tierra: lo suyo se lee después de cosecharlos. */
function Cosecha({ s, plana }: { s: Saber; plana: boolean }) {
  const ya = useTienda((e) => conocida(e.cuaderno, s.id)) || plana,
    q = s.partes[0]!;
  return (
    <li className="cosecha" data-ya={ya}>
      <span className="foto">
        <Retrato id={retratoDe(s.id)} ancho={240} />
      </span>
      <div>
        <h3>{nombreDe(s.id)}</h3>
        {ya ? (
          <>
            <h4>{q.titulo}</h4>
            <p>{q.texto}</p>
            <p className="fuente">
              Fuente:{" "}
              <a href={q.fuente.url} target="_blank" rel="noreferrer">
                {q.fuente.nombre}
                <span className="oculto"> (se abre en otra pestaña)</span>
              </a>
            </p>
          </>
        ) : (
          <>
            <small>Por cosechar</small>
            <button
              type="button"
              className="enlace"
              onClick={() => void irASembrar(s.id as Cultivo)}
              aria-label={`Ir a la chacra a cosechar ${nombreDe(s.id).toLowerCase()}`}
            >
              Ir a la chacra
            </button>
          </>
        )}
      </div>
    </li>
  );
}

/** El cuaderno de campo: las plantas del vivero por el lugar de donde vienen, y cuáles se conocen ya. */
export function PanelCuaderno() {
  const abierto = useTienda((s) => s.panel === "cuaderno"),
    plana = useTienda((s) => s.fase === "plana"),
    cuaderno = useTienda((s) => s.cuaderno),
    L = SABERES.filter((s) => !plana || seConoce(s.id)),
    n = L.filter((s) => conocida(cuaderno, s.id)).length,
    quedan = SABERES.some((s) => seConoce(s.id) && !conocida(cuaderno, s.id));
  return (
    <Dialogo abierto={abierto} alCerrar={cerrarPanel} titulo="Cuaderno de campo" clase="amplia cuaderno">
      <div className="cuaderno-cuenta">
        <p>
          <b>{n === L.length ? "Las conoces todas" : `Conoces ${n} de ${L.length} plantas`}</b>
          <span>
            {n === L.length
              ? "No queda ninguna por descubrir."
              : n
                ? "Abre las que faltan y recorre sus partes."
                : "Abre una planta y recorre sus partes: quedará anotada aquí."}
          </span>
        </p>
        <progress max={L.length} value={n} aria-label="Plantas que conoces" />
        {!plana && quedan && (
          <button type="button" className="secundario" onClick={darPista}>
            Buscar con una pista
          </button>
        )}
        {!plana && (
          <button type="button" className="enlace" onClick={() => abrirPanel("meta")}>
            Ver mi meta
          </button>
        )}
      </div>
      {REGIONES.map((r) => {
        const G = SABERES.filter((s) => s.region === r.id);
        return (
          <section key={r.id} aria-labelledby={`region-${r.id}`}>
            <h2 id={`region-${r.id}`}>{r.nombre}</h2>
            {r.id === "huerto" ? (
              <ul className="cosechas">
                {G.map((s) => (
                  <Cosecha key={s.id} s={s} plana={plana} />
                ))}
              </ul>
            ) : (
              <ul className="hallazgos">
                {G.map((s) => (
                  <Lamina key={s.id} s={s} />
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </Dialogo>
  );
}
