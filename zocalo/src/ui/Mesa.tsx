import { useEffect, useRef } from "react";
import { soles } from "@motor/dinero";
import { desliza, traer } from "@motor/ui/desliza";
import { useVuelta } from "@motor/ui/foco";
import { consumo, costo, faltan, una } from "../datos/compat";
import { type Categoria, ORDEN, producto } from "../datos/productos";
import type { EstadoMesa } from "../escena/mesa";
import { type Consejo, resultado } from "../mesa/armado";
import { elMundo, enMesa, irACaja, irAClase, salirDeMesa, useTienda, verOpciones } from "../tienda";
import { Rinde } from "./Ficha";
import { Alerta, Bien, Cerrar, Encender, Mas, Tipo } from "./iconos";
import { CORTO, Retrato, VARIAS } from "./piezas";

/** Celular echado: la mesa a la izquierda y todo lo demás en una columna. */
const ECHADO = "(max-height: 520px) and (orientation: landscape)";
/** Lo que se maneja mientras se arma: qué toca hacer ahora, las piezas y encender. */
export function Mesa() {
  const m = useTienda((s) => s.mesa),
    ref = useRef<HTMLElement>(null),
    esta = !!m,
    fase = m?.fase,
    turno = m && (m.aviso ?? m.consejo).clave,
    quieto = useTienda((s) => s.ajustes.quieto);
  useVuelta(esta);
  // en el celular no caben todas las fichas: se ve siempre la que toca
  useEffect(() => {
    if (turno) traer(ref.current?.querySelector<HTMLElement>(".fichas") ?? null, "[data-toca=true]", !quieto);
  }, [turno, fase, quieto]);
  // la cámara encaja la mesa en lo que queda libre
  useEffect(() => {
    const e = ref.current;
    if (!e || !esta) return;
    const mide = (): void => {
      const W = innerWidth,
        H = innerHeight,
        arriba = document.querySelector(".barra")?.getBoundingClientRect().bottom ?? 0,
        r = e.getBoundingClientRect();
      elMundo()?.libre(
        matchMedia(ECHADO).matches
          ? { x: 0, y: arriba, ancho: Math.max(120, r.left - 6), alto: Math.max(120, H - arriba - 6) }
          : { x: 0, y: arriba + 4, ancho: W, alto: Math.max(120, r.top - arriba - 10) },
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
  }, [esta, fase]);
  if (!m) return null;
  const L = m.piezas.map((p) => producto(p.id)),
    F = faltan(L),
    r = resultado(L),
    fuente = una(L, "fuente"),
    prende = m.fase === "encendida",
    apagada = m.fase === "apagada";
  const dice: Consejo =
      m.fase === "cerrando"
        ? { tono: "pista", texto: "Cerrando el gabinete." }
        : prende || apagada
          ? r.choque
            ? {
                tono: "error",
                texto: r.choque.texto,
                arreglo: r.choque.arreglo,
                ver: producto(r.choque.piezas[0]!).categoria,
              }
            : { tono: "bien", texto: "Enciende a la primera.", arreglo: "Arrástrala para verla por todos lados." }
          : (m.aviso ?? m.consejo),
    toca = m.fase === "armando" ? dice.clave : undefined;
  const fichas = ORDEN.flatMap((c): { c: Categoria; p: EstadoMesa["piezas"][number] | null; k: string }[] => {
    const P = m.piezas.filter((p) => producto(p.id).categoria === c);
    return P.length ? P.map((p) => ({ c, p, k: p.clave })) : [{ c, p: null, k: c }];
  });
  return (
    <section ref={ref} className="mesa" data-fase={m.fase} aria-label="Mesa de armado">
      <div className="mesa-dice" data-tono={dice.tono}>
        {dice.tono === "error" ? <Alerta /> : dice.tono === "bien" ? <Bien /> : null}
        <p role="status">
          {dice.texto}
          {dice.arreglo && <span> {dice.arreglo}</span>}
        </p>
        {dice.ver && m.fase !== "cerrando" && (
          <button type="button" className="enlace" onClick={() => verOpciones(dice.ver!)}>
            Ver {VARIAS[dice.ver]}
          </button>
        )}
        <button
          type="button"
          className="redondo"
          onClick={salirDeMesa}
          aria-label="Salir de la mesa"
          title="Salir de la mesa"
        >
          <Cerrar />
        </button>
      </div>
      {m.fase === "armando" && (
        <ul ref={desliza} className="fichas desliza" aria-label="Piezas">
          {fichas.map(({ c, p, k }) => (
            <li key={k}>
              {p ? (
                <button
                  type="button"
                  className="pieza"
                  data-puesta={p.puesta || (c === "gabinete" && m.lista)}
                  data-toca={toca === p.clave}
                  data-choca={toca === p.clave && dice.tono === "error"}
                  aria-label={`${CORTO[c]}: ${producto(p.id).nombre}${c === "gabinete" ? ". Ver otros" : p.puesta ? ", en su sitio. Sacar" : ". Poner"}`}
                  title={producto(p.id).nombre}
                  onClick={() => (c === "gabinete" ? verOpciones(c) : enMesa({ t: "tocar", clave: p.clave }))}
                >
                  <Retrato id={p.id} ancho={96} />
                  <span>{CORTO[c]}</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="pieza vacia"
                  data-falta={F.includes(c)}
                  onClick={() => verOpciones(c)}
                  aria-label={`${CORTO[c]}${F.includes(c) ? "" : ", opcional"}: elegir`}
                >
                  <i>
                    <Tipo de={c} />
                    <Mas />
                  </i>
                  <span>{CORTO[c]}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {prende && r.bien && <Rinde L={L} />}
      <div className="mesa-pie">
        <p>
          {L.length > 0 && <b>{soles(costo(L))}</b>}
          {fuente && consumo(L) > 0 && m.fase !== "encendida" && (
            <span>
              hasta {consumo(L)} W de {fuente.vatios}
            </span>
          )}
        </p>
        {!m.piezas.length && (
          <button type="button" className="principal" onClick={() => irAClase()}>
            Aprender a armar
          </button>
        )}
        {m.fase === "armando" &&
          (m.lista ? (
            <button type="button" className="principal" onClick={() => enMesa({ t: "encender" })}>
              <Encender />
              Encender
            </button>
          ) : (
            (m.solo || (m.consejo.tono === "pista" && m.consejo.clave && !m.consejo.ver)) && (
              <button type="button" className="secundario" aria-pressed={m.solo} onClick={() => enMesa({ t: "solo" })}>
                {m.solo ? "Detener" : "Que se arme sola"}
              </button>
            )
          ))}
        {(prende || apagada) && (
          <>
            <button
              type="button"
              className={r.bien ? "secundario" : "principal"}
              onClick={() => enMesa({ t: "abrir" })}
            >
              {r.bien ? "Cambiar piezas" : "Abrirla y cambiar"}
            </button>
            {r.bien && (
              <button type="button" className="principal" onClick={irACaja}>
                Ir a la caja
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}
