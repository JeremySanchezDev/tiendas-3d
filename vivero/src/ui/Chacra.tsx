import { type CSSProperties, type ReactNode, type RefObject, useEffect, useRef } from "react";
import { soles, total, unidades } from "@motor/dinero";
import { desliza } from "@motor/ui/desliza";
import { alaEscena, useVuelta } from "@motor/ui/foco";
import { PIEZAS, tierra } from "../datos/chacra";
import { producto } from "../datos/productos";
import { type Cultivo, CULTIVOS, type Etapa } from "../huerto/parcela";
import { cerrarNota, elMundo, irACaja, irAPieza, otraPieza, useTienda, verDeZona, volverDeChacra } from "../tienda";
import { TECLAS } from "../acciones";
import { Tecla } from "./Accion";
import { Canasta, Cerrar, Flecha, Gota, Gotas, Persona, Semillas } from "./iconos";

/** Color de lo que se cosecha: distingue los sobres de semilla de un vistazo. */
const COLOR: Record<Cultivo, string> = {
  papa: "#a8527a",
  maiz: "#4a2150",
  quinua: "#d1495b",
  aji: "#f2a20c",
  camote: "#c4643a",
  olluco: "#e8b820",
  yuca: "#8a5a34",
  pina: "#d99a16",
};
const ACCION: Partial<Record<Etapa, [string, () => ReactNode]>> = {
  hoyo: ["Sembrar aquí", Semillas],
  semilla: ["Regar lo sembrado", Gota],
  sed: ["Regar", Gota],
  madura: ["Cosechar", Canasta],
};

/** El fundido al pasar detrás del mostrador y al volver. A las zonas se va caminando, sin él. */
export function Velo() {
  const v = useTienda((s) => s.viaje),
    quieto = useTienda((s) => s.ajustes.quieto),
    en: Record<"caja" | "salon", [string, string]> = {
      caja: ["Pasas detrás del mostrador", "Ahora atiendes tú"],
      salon: ["De vuelta como cliente", "La caja queda con el cajero"],
    },
    [lugar, dice] = en[v ?? "salon"];
  return (
    <div className="velo" data-cubre={!!v} data-quieto={quieto} role="status">
      {v && (
        <p>
          {lugar}
          <span>{dice}</span>
        </p>
      )}
    </div>
  );
}
/** Lo que un panel tapa abajo o al costado se compensa corriendo la imagen. En una pantalla ancha no estorba. */
function useHueco(ref: RefObject<HTMLElement | null>, abierta: boolean): void {
  useEffect(() => {
    const e = ref.current;
    if (!abierta || !e) return;
    const mide = (): void => {
      const fin = e.offsetLeft + e.offsetWidth;
      if (fin < innerWidth * 0.4) elMundo()?.taparChacra(0, 0);
      else if (fin < innerWidth * 0.62) elMundo()?.taparChacra(fin, 0);
      else elMundo()?.taparChacra(0, e.offsetHeight);
    };
    const o = new ResizeObserver(mide);
    o.observe(e);
    addEventListener("resize", mide);
    return () => {
      o.disconnect();
      removeEventListener("resize", mide);
      elMundo()?.taparChacra(0, 0);
    };
  }, [ref, abierta]);
}
/** Mientras se trabaja la chacra: en qué tierra se está, qué se siembra, el agua, y un botón sobre cada mata que pide algo. */
export function Chacra() {
  const c = useTienda((s) => s.chacra),
    a = useTienda((s) => s.aviso),
    carro = useTienda((s) => s.carro),
    pieza = useTienda((s) => s.pieza),
    n = unidades(carro),
    ref = useRef<HTMLElement>(null),
    abierta = !!c && !pieza;
  useVuelta(!!c);
  useHueco(ref, abierta);
  if (!c) return null;
  const sembrar = (q: Cultivo | null): void => {
    elMundo()?.sembrarEnChacra(q);
    alaEscena();
  };
  return (
    <>
      {/* solo dónde se está: las otras dos zonas siguen cerradas */}
      <p className="tierras">
        <b>{tierra(c.tierra).nombre}</b>
        <span>{tierra(c.tierra).lugar}</span>
      </p>
      {!pieza &&
        c.pide.map((m) => {
          const q = ACCION[m.etapa];
          if (!q) return null;
          const [texto, Icono] = q;
          return (
            <button
              key={m.id}
              type="button"
              className="mata"
              data-etapa={m.etapa}
              ref={(e) => {
                elMundo()?.etiquetaChacra(m.id, e);
                return () => elMundo()?.etiquetaChacra(m.id, null);
              }}
              onClick={() => elMundo()?.atenderEnChacra(m.id)}
              aria-label={m.cultivo ? `${texto}: ${CULTIVOS[m.cultivo].nombre.toLowerCase()}` : texto}
            >
              <Icono />
            </button>
          );
        })}
      {!pieza && (
        <section ref={ref} className="bandeja chacra" aria-label="Chacra">
          {(c.pieza || c.venta || c.accion) && (
            <div className="hacer">
              <button
                type="button"
                className="principal"
                onClick={() => {
                  if (c.pieza) irAPieza(c.pieza);
                  else if (c.venta) return verDeZona(c.tierra);
                  else elMundo()?.actuarEnChacra();
                  alaEscena();
                }}
              >
                {c.pieza ? `Conocer ${PIEZAS[c.pieza].corto}` : c.venta ? `Llevar plantas de la ${tierra(c.tierra).nombre}` : c.accion}
                <Tecla k="E" />
              </button>
            </div>
          )}
          <div className="bandeja-dice">
            <p role="status">
              {a ? (
                <>
                  <b>{/[.!?]$/.test(a.texto) ? a.texto : `${a.texto}.`}</b> {a.detalle}
                </>
              ) : (
                c.pista
              )}
            </p>
          </div>
          <div className="sobres" role="group" aria-label="Qué hacer al tocar la tierra">
            <button type="button" className="andar" aria-pressed={!c.semilla} onClick={() => sembrar(null)}>
              <Persona />
              <span>Solo caminar</span>
              <Tecla k="0" />
            </button>
            {tierra(c.tierra).cultivos.map((q, i) => (
              <button
                key={q}
                type="button"
                aria-pressed={c.semilla === q}
                style={{ "--semilla": COLOR[q] } as CSSProperties}
                onClick={() => sembrar(q)}
              >
                <i aria-hidden="true" />
                <span>
                  <span className="oculto">Sembrar </span>
                  {CULTIVOS[q].nombre}
                </span>
                <Tecla k={String(i + 1)} />
              </button>
            ))}
          </div>
          <div className="utiles">
            <button type="button" disabled={c.riega} onClick={() => elMundo()?.abrirAgua()}>
              <Gotas />
              <span>{c.riega ? "Regando" : "Regar todo"}</span>
              <Tecla k="R" />
            </button>
            <button type="button" onClick={() => void volverDeChacra()}>
              <Flecha />
              <span>Volver</span>
              <span className="oculto"> al vivero</span>
              <Tecla k={TECLAS.salir} />
            </button>
            <button type="button" className="pagar" disabled={!n} onClick={irACaja}>
              <span>Pagar</span>
              <Tecla k={TECLAS.aviso} />
              {n > 0 && <b>{soles(total(carro, (id) => producto(id).precio))}</b>}
            </button>
          </div>
        </section>
      )}
    </>
  );
}
/** Lo que se cuenta de una pieza de la chacra. */
export function NotaChacra() {
  const id = useTienda((s) => s.pieza),
    ref = useRef<HTMLElement>(null);
  useVuelta(!!id);
  useHueco(ref, !!id);
  if (!id) return null;
  const p = PIEZAS[id],
    otra = otraPieza(id);
  return (
    <section ref={ref} className="nota" data-teclado="camina" role="status" aria-labelledby="pieza-titulo">
      <div ref={desliza} className="nota-texto desliza vertical">
        <h2 id="pieza-titulo">{p.titulo}</h2>
        {p.parrafos.map((t) => (
          <p key={t}>{t}</p>
        ))}
      </div>
      <div className="nota-pie">
        <span>{p.lugar}</span>
        {otra && (
          <button type="button" className="enlace" onClick={() => irAPieza(otra)}>
            Ver {PIEZAS[otra].corto}
          </button>
        )}
      </div>
      <button type="button" className="redondo" onClick={cerrarNota} aria-label="Cerrar">
        <Cerrar />
      </button>
    </section>
  );
}
