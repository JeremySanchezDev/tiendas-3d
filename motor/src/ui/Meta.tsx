import type { CSSProperties } from "react";
import "./meta.css";

/** Un tramo del camino: qué se aprende, cuánto se lleva y a dónde ir para seguir. */
export interface Tramo {
  id: string;
  nombre: string;
  /** en qué consiste, en una frase */ detalle: string;
  va: number;
  de: number;
  boton: string;
  /** lo que dice el botón si aún no empieza */ empieza?: string;
  hacer(): void;
}
export const cumplido = (t: Pick<Tramo, "va" | "de">): boolean => t.va >= t.de;
export const cumplidos = (L: readonly Pick<Tramo, "va" | "de">[]): number => L.filter(cumplido).length;

const Visto = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
    <path d="M5 12.500l4.500 4.500L19 7.500" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

/** Siempre a la vista mientras se pasea: a qué se vino, cuánto falta del tramo en curso y un botón que lleva a lo que sigue. */
export function Meta({ tramos, alVer }: { tramos: readonly Tramo[]; alVer: () => void }) {
  const t = tramos.find((x) => !cumplido(x)),
    n = cumplidos(tramos);
  return (
    <div className="meta">
      <button type="button" className="meta-ver" onClick={alVer} aria-label={t ? undefined : "Tu meta, cumplida"}>
        <span className="meta-cuenta" aria-hidden="true">
          {tramos.map((x) => (
            <i key={x.id} style={{ "--va": Math.min(1, x.va / x.de) } as CSSProperties} />
          ))}
        </span>
        {t ? (
          <span>
            <b>{t.nombre}</b>{" "}
            {t.de > 1 && (
              <small>
                {t.va} de {t.de}
              </small>
            )}
            <span className="oculto">
              , parte {n + 1} de {tramos.length} de tu meta
            </span>
          </span>
        ) : (
          <b>Meta cumplida</b>
        )}
      </button>
      {t && (
        <button type="button" className="meta-ir" onClick={t.hacer}>
          {t.va ? t.boton : (t.empieza ?? t.boton)}
        </button>
      )}
    </div>
  );
}

/** El camino entero, con lo que ya se hizo y un botón para lo que sigue. */
export function Camino({ tramos, logro }: { tramos: readonly Tramo[]; logro: string }) {
  const sigue = tramos.find((x) => !cumplido(x));
  return (
    <>
      <ol className="camino">
        {tramos.map((t, i) => {
          const ya = cumplido(t);
          return (
            <li key={t.id} data-ya={ya} data-ahora={t === sigue}>
              <span className="camino-n" aria-hidden="true">
                {ya ? <Visto /> : i + 1}
              </span>
              <div>
                <h2>{t.nombre}</h2>
                <p>{t.detalle}</p>
                {t.de > 1 && (
                  <p className="camino-va">
                    <progress max={t.de} value={Math.min(t.va, t.de)} aria-label={t.nombre} />
                    <span>
                      {Math.min(t.va, t.de)} de {t.de}
                    </span>
                  </p>
                )}
                {ya && t.de === 1 && <p className="camino-va">Hecho</p>}
              </div>
              <button type="button" className={t === sigue ? "principal" : "secundario"} onClick={t.hacer}>
                {t.boton}
              </button>
            </li>
          );
        })}
      </ol>
      {!sigue && (
        <p className="camino-logro" role="status">
          {logro}
        </p>
      )}
    </>
  );
}

/** En la portada, mientras carga: a qué se viene. */
export function Aprenderas({ que, tramos }: { que: string; tramos: readonly Pick<Tramo, "id" | "nombre">[] }) {
  return (
    <div className="aprenderas">
      <h2>{que}</h2>
      <ol>
        {tramos.map((t) => (
          <li key={t.id}>{t.nombre}</li>
        ))}
      </ol>
    </div>
  );
}
