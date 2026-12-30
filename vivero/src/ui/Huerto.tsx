import type { CSSProperties, ReactNode } from "react";
import { alaEscena, useVuelta } from "@motor/ui/foco";
import { type Cultivo, CULTIVOS, type Etapa, type Herramienta, LISTA } from "../huerto/parcela";
import { elMundo, salirDelHuerto, sembrarCon, usarHerramienta, useTienda } from "../tienda";
import { Canasta, Cerrar, Flecha, Gota, Palita, Regadera, Semillas } from "./iconos";

/** Color de lo que se cosecha: distingue los sobres de semilla de un vistazo. */
export const COLOR: Record<Cultivo, string> = {
  papa: "#a8527a",
  maiz: "#4a2150",
  quinua: "#d1495b",
  aji: "#f2a20c",
  camote: "#c4643a",
  olluco: "#e8b820",
  yuca: "#8a5a34",
  pina: "#d99a16",
};
const HERRAMIENTAS: [Exclude<Herramienta, "canasta">, string, () => ReactNode][] = [
  ["palita", "Palita", Palita],
  ["semillas", "Semillas", Semillas],
  ["regadera", "Regadera", Regadera],
];
export const ACCION: Partial<Record<Etapa, [string, () => ReactNode]>> = {
  hoyo: ["Sembrar aquí", Semillas],
  semilla: ["Regar lo sembrado", Gota],
  sed: ["Regar", Gota],
  madura: ["Cosechar", Canasta],
};
/** Mientras se trabaja el bancal: qué toca hacer, las herramientas y un botón sobre cada mata que pide algo. */
export function Huerto() {
  const h = useTienda((s) => s.huerto),
    a = useTienda((s) => s.aviso);
  useVuelta(!!h);
  if (!h) return null;
  const nombre = (c: Cultivo | null): string => (c ? CULTIVOS[c].nombre.toLowerCase() : "");
  return (
    <>
      {h.matas.map((m) => {
        const a = ACCION[m.etapa];
        if (!a) return null;
        const [texto, Icono] = a;
        return (
          <button
            key={m.id}
            type="button"
            className="mata"
            data-etapa={m.etapa}
            ref={(e) => {
              elMundo()?.etiquetaMata(m.id, e);
              return () => elMundo()?.etiquetaMata(m.id, null);
            }}
            onClick={() => elMundo()?.atenderMata(m.id)}
            aria-label={m.cultivo && m.etapa !== "semilla" ? `${texto}: ${nombre(m.cultivo)}` : texto}
          >
            <Icono />
          </button>
        );
      })}
      <button
        type="button"
        className="correr"
        onClick={() => elMundo()?.correrHuerto(-0.65)}
        aria-label="Ver más a la izquierda"
      >
        <Flecha />
      </button>
      <button
        type="button"
        className="correr derecha"
        onClick={() => elMundo()?.correrHuerto(0.65)}
        aria-label="Ver más a la derecha"
      >
        <Flecha />
      </button>
      <section className="bandeja" aria-label="Huerto">
        <div className="bandeja-dice">
          <p role="status">
            {a ? (
              <>
                <b>{/[.!?]$/.test(a.texto) ? a.texto : `${a.texto}.`}</b> {a.detalle}
              </>
            ) : (
              h.pista
            )}
          </p>
          <button
            type="button"
            className="redondo"
            onClick={salirDelHuerto}
            aria-label="Salir del huerto"
            title="Salir del huerto"
          >
            <Cerrar />
          </button>
        </div>
        {h.herramienta === "semillas" && (
          <div className="sobres" role="group" aria-label="Qué sembrar">
            {LISTA.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={h.semilla === c}
                style={{ "--semilla": COLOR[c] } as CSSProperties}
                onClick={() => {
                  sembrarCon(c);
                  alaEscena();
                }}
              >
                <i aria-hidden="true" />
                <span>
                  {CULTIVOS[c].nombre}
                  <small lang="qu">{CULTIVOS[c].quechua}</small>
                </span>
              </button>
            ))}
          </div>
        )}
        <div className="utiles" role="group" aria-label="Herramientas">
          {HERRAMIENTAS.map(([id, texto, Icono]) => (
            <button
              key={id}
              type="button"
              aria-pressed={h.herramienta === id}
              onClick={() => {
                usarHerramienta(id);
                alaEscena();
              }}
            >
              <Icono />
              <span>{texto}</span>
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
