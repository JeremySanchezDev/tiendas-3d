import { useEffect, useRef } from "react";
import { Dialogo } from "@motor/ui/Dialogo";
import { desliza } from "@motor/ui/desliza";
import { useVuelta } from "@motor/ui/foco";
import { masCerca } from "@motor/ui/puntos";
import { aciertos, dice, fin, FUENTES, hecho, NO_ENCIENDE, pasoDe, PASOS, tareaDe } from "../mesa/clase";
import {
  abrirAsesoria,
  abrirPanel,
  armarLaMia,
  cerrarPanel,
  elMundo,
  irAClase,
  ponerlaPorMi,
  responderClase,
  salirDeClase,
  seguirClase,
  useTienda,
  volverClase,
} from "../tienda";
import { Alerta, Bien, Cerrar } from "./iconos";

/** Cuánto va del camino: un contacto por paso, los hechos en grafito. */
const Avance = ({ paso, lleno }: { paso: number; lleno: boolean }) => (
  <div className="clase-avance" aria-hidden="true">
    {PASOS.map((p, i) => (
      <i key={p.id} data-hecho={i < paso || (i === paso && lleno)} data-ahora={i === paso && !lleno} />
    ))}
  </div>
);

/** La clase: qué se está haciendo, qué toca ahora y por qué. Se responde tocando la escena. */
export function Clase() {
  const a = useTienda((s) => s.clase),
    lleva = useTienda((s) => s.carro.length > 0),
    ref = useRef<HTMLElement>(null),
    titulo = useRef<HTMLHeadingElement>(null),
    sigue = useRef<HTMLButtonElement>(null),
    puntos = useRef<HTMLDivElement>(null);
  const p = pasoDe(a),
    t = tareaDe(a),
    d = dice(a),
    listo = hecho(a),
    acabo = fin(a),
    [bien, total] = aciertos(a),
    todas = Object.keys(a.notas).length === total; // si se saltó pasos, el puntaje no diría nada
  useVuelta(true);
  // la cámara encaja la lección en lo que la tarjeta deja libre
  useEffect(() => {
    const e = ref.current;
    if (!e) return;
    const mide = (): void => {
      const W = innerWidth,
        H = innerHeight,
        arriba = document.querySelector(".barra")?.getBoundingClientRect().bottom ?? 0,
        borde = e.offsetLeft + e.offsetWidth;
      elMundo()?.libre(
        H > W
          ? { x: 0, y: arriba + 4, ancho: W, alto: Math.max(120, e.offsetTop - arriba - 12) }
          : { x: borde + 8, y: arriba + 2, ancho: Math.max(120, W - borde - 16), alto: Math.max(120, H - arriba - 10) },
      );
    };
    const o = new ResizeObserver(mide);
    o.observe(e);
    addEventListener("resize", mide);
    mide();
    return () => {
      o.disconnect();
      removeEventListener("resize", mide);
    };
  }, []);
  useEffect(() => {
    const m = elMundo();
    if (!m) return;
    m.puntos = puntos.current;
    return () => {
      m.puntos = null;
    };
  }, []);
  useEffect(() => {
    titulo.current?.focus({ preventScroll: true });
  }, [a.paso]);
  // al responder desaparece lo que se acaba de tocar: el foco pasa a lo que sigue
  useEffect(() => {
    if (listo) sigue.current?.focus({ preventScroll: true });
    else if (!document.activeElement || document.activeElement === document.body)
      titulo.current?.focus({ preventScroll: true });
  }, [a, listo]);
  return (
    <>
      <section
        ref={ref}
        className="nota charla clase"
        data-teclado
        data-de="tienda"
        data-tarea={t?.t ?? (acabo ? "fin" : "listo")}
        aria-labelledby="clase-titulo"
      >
        <header>
          <h2 id="clase-titulo" ref={titulo} tabIndex={-1}>
            {p?.titulo ?? "Ya sabes armar una PC"}
          </h2>
          {p && (
            <span>
              {a.paso + 1} de {PASOS.length}
            </span>
          )}
        </header>
        <Avance key={`${a.paso}${listo}`} paso={a.paso} lleno={listo} />
        {/* lo que hay que hacer queda fuera de lo que se desliza: en una pantalla baja es lo último que debe esconderse */}
        <div role="status" className="clase-dice">
          <div ref={desliza} className="nota-texto desliza vertical">
            {acabo ? (
              <>
                {todas && (
                  <p>
                    <b>
                      {bien === total
                        ? `Acertaste las ${total} a la primera.`
                        : `Acertaste ${bien} de ${total} a la primera.`}
                    </b>
                  </p>
                )}
                <p>
                  Con piezas de verdad es lo mismo, en el mismo orden. La guía escrita repite cada paso para que la
                  tengas a la vista.
                </p>
              </>
            ) : d.no ? (
              <p className="clase-no">
                <Alerta />
                {d.no}
              </p>
            ) : (
              <p className={d.bien ? "clase-bien" : undefined}>
                {d.bien && <Bien />}
                {d.texto}
              </p>
            )}
            {listo && (
              <p className="clase-ojo">
                <Alerta />
                {p!.ojo}
              </p>
            )}
          </div>
          {d.pide && <p className="clase-pide">{d.pide}</p>}
          {t?.t === "pon" && <p className="menor">Arrastra la pieza hasta la silueta amarilla, o tócala.</p>}
        </div>
        {t?.t === "elige" && (
          <div className="charla-hacer clase-opciones">
            {t.opciones.map((o) => (
              <button
                key={o.id}
                type="button"
                className="secundario"
                aria-disabled={a.mal.includes(o.id)}
                onClick={() => responderClase(o.id)}
              >
                {o.nombre}
              </button>
            ))}
          </div>
        )}
        <div className="clase-pie">
          {acabo ? (
            <>
              <button type="button" className="enlace" onClick={() => irAClase(0)}>
                Repetir
              </button>
              <button type="button" className="secundario" onClick={() => abrirPanel("clase")}>
                Ver la guía
              </button>
              <button
                type="button"
                className="principal"
                onClick={() => {
                  if (lleva) armarLaMia();
                  else {
                    salirDeClase();
                    abrirAsesoria("nueva");
                  }
                }}
              >
                {lleva ? "Armar la mía" : "Elegir mis piezas"}
              </button>
            </>
          ) : (
            <>
              {(a.paso > 0 || a.tarea > 0) && (
                <button type="button" className="enlace" onClick={volverClase}>
                  {a.tarea > 0 ? "Repetir paso" : "Anterior"}
                </button>
              )}
              {t?.t === "pon" && (
                <button type="button" className="secundario" onClick={ponerlaPorMi}>
                  Colocar la pieza
                </button>
              )}
              {listo && (
                <button ref={sigue} type="button" className="principal" onClick={seguirClase}>
                  {a.paso === PASOS.length - 1 ? "Terminar" : "Seguir"}
                </button>
              )}
            </>
          )}
        </div>
        <button
          type="button"
          className="redondo"
          onClick={salirDeClase}
          aria-label="Dejar la clase"
          title="Dejar la clase"
        >
          <Cerrar />
        </button>
      </section>
      <div
        ref={puntos}
        className="clase-puntos"
        data-teclado
        data-listos="false"
        role="group"
        aria-label="Lugares que puedes tocar"
      >
        {t?.t === "toca" &&
          t.puntos.map((o) => {
            const si = a.van.includes(o.id),
              no = a.mal.includes(o.id);
            return (
              <button
                key={`${a.paso}.${a.tarea}.${o.id}`}
                type="button"
                className="punto"
                data-p={o.id}
                data-estado={si ? "bien" : no ? "mal" : undefined}
                aria-disabled={si || no}
                aria-label={`${o.nombre}${si ? ", correcto" : no ? ", ahí no va" : ""}`}
                onClick={(e) => {
                  const id = masCerca(e, o.id);
                  if (!a.van.includes(id)) responderClase(id);
                }}
              >
                <i>{si ? <Bien /> : no ? <Cerrar /> : null}</i>
              </button>
            );
          })}
      </div>
    </>
  );
}

/** La misma clase por escrito, para tenerla a la vista con las piezas en la mano. */
export function PanelClase() {
  const abierto = useTienda((s) => s.panel === "clase"),
    conMundo = useTienda((s) => s.fase === "lista");
  return (
    <Dialogo abierto={abierto} alCerrar={cerrarPanel} titulo="Cómo armar una PC" clase="media guia-clase">
      <p>
        Sigue este orden y ve sin apuro.{conMundo && " Cada paso también se puede practicar en la mesa de la tienda."}
      </p>
      <ol className="guia-pasos">
        {PASOS.map((p, i) => (
          <li key={p.id}>
            <h2>{p.titulo}</h2>
            <ul>
              {p.guia.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
            <p className="clase-ojo">
              <Alerta />
              {p.ojo}
            </p>
            {conMundo && (
              <button
                type="button"
                className="enlace"
                onClick={() => irAClase(i)}
                aria-label={`Practicar en la mesa: ${p.titulo}`}
              >
                Practicar en la mesa
              </button>
            )}
          </li>
        ))}
      </ol>
      <section className="guia-falla" aria-labelledby="no-enciende">
        <h2 id="no-enciende">Si no enciende o no da imagen</h2>
        <p>Revisa esto, en este orden:</p>
        <ol>
          {NO_ENCIENDE.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ol>
      </section>
      <p className="menor">
        Según las guías de{" "}
        {FUENTES.map(([t, u], i) => (
          <span key={u}>
            {i === 0 ? "" : i === FUENTES.length - 1 ? " y " : ", "}
            <a href={u} target="_blank" rel="noreferrer">
              {t}
            </a>
          </span>
        ))}
        . Si el manual de una pieza dice otra cosa, manda el manual.
      </p>
    </Dialogo>
  );
}
