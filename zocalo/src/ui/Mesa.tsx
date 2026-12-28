import { useEffect, useRef, useState } from "react";
import { soles } from "@motor/dinero";
import { desliza, traer } from "@motor/ui/desliza";
import { useVuelta } from "@motor/ui/foco";
import { consumo, costo, faltan, una } from "../datos/compat";
import { type Categoria, ORDEN, producto } from "../datos/productos";
import type { EstadoMesa } from "../escena/mesa";
import { type Consejo, resultado } from "../mesa/armado";
import { elegir, elMundo, enMesa, irAClase, llevarArmada, salirDeMesa, useTienda, verOpciones } from "../tienda";
import { Elegir } from "./Elegir";
import { Rinde } from "./Ficha";
import { Alerta, Armar, Bien, Carrito, Cerrar, Encender, Mas, Tipo } from "./iconos";
import { CORTO, Retrato, VARIAS } from "./piezas";

/** Lo que se maneja mientras se arma: qué toca hacer ahora, las piezas y encender. */
export function Mesa() {
  const m = useTienda((s) => s.mesa),
    ref = useRef<HTMLElement>(null),
    esta = !!m,
    fase = m?.fase,
    turno = m && (m.aviso ?? m.consejo).clave,
    quieto = useTienda((s) => s.ajustes.quieto),
    tipo = useTienda((s) => s.eligiendo),
    eligiendo = fase === "armando" ? tipo : null,
    [yo, setYo] = useState(false);
  useVuelta(esta);
  useEffect(() => {
    if (!esta) setYo(false);
  }, [esta]);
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
        // al costado (al elegir, o en un celular echado) o abajo
        r.left > W * 0.3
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
  }, [esta, fase, !eligiendo]);
  if (!m) return null;
  if (eligiendo) return <Elegir ref={ref} de={eligiendo} consejo={m.consejo} />;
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
    // ya eligió todo y no ha empezado: se le pregunta cómo quiere armarla
    pregunta =
      m.fase === "armando" &&
      !yo &&
      !m.solo &&
      !m.lista &&
      L.length > 0 &&
      !F.length &&
      m.consejo.tono === "pista" &&
      !m.piezas.some((p) => p.puesta),
    toca = m.fase === "armando" && !pregunta ? dice.clave : undefined;
  const fichas = ORDEN.flatMap((c): { c: Categoria; p: EstadoMesa["piezas"][number] | null; k: string }[] => {
    const P = m.piezas.filter((p) => producto(p.id).categoria === c);
    return P.length ? P.map((p) => ({ c, p, k: p.clave })) : [{ c, p: null, k: c }];
  });
  return (
    <section ref={ref} className="mesa" data-fase={m.fase} data-pregunta={pregunta} aria-label="Mesa de armado">
      <div className="mesa-dice" data-tono={dice.tono}>
        {dice.tono === "error" ? <Alerta /> : dice.tono === "bien" ? <Bien /> : null}
        <p role="status">
          {pregunta ? "Ya tienes todas las piezas y encajan." : dice.texto}
          {pregunta ? <span> ¿Cómo quieres armarla?</span> : dice.arreglo && <span> {dice.arreglo}</span>}
        </p>
        {dice.ver && !pregunta && m.fase !== "cerrando" && (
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
      {m.fase === "armando" && !pregunta && (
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
          {pregunta && (
            <button type="button" className="enlace" onClick={() => elegir("cpu")}>
              Cambiar piezas
            </button>
          )}
          {fuente && !pregunta && consumo(L) > 0 && m.fase !== "encendida" && (
            <span>
              hasta {consumo(L)} W de {fuente.vatios}
            </span>
          )}
        </p>
        {!m.piezas.length && (
          <>
            <button type="button" className="secundario" onClick={() => irAClase()}>
              Aprender a armar
            </button>
            <button type="button" className="principal" onClick={() => elegir("cpu")}>
              Elegir mis piezas
            </button>
          </>
        )}
        {pregunta && (
          <>
            <button type="button" className="secundario" onClick={() => irAClase()}>
              Enséñame primero
            </button>
            <button type="button" className="secundario" onClick={() => enMesa({ t: "solo" })}>
              Que se arme sola
            </button>
            <button type="button" className="principal" onClick={() => setYo(true)}>
              <Armar />
              La armo yo
            </button>
          </>
        )}
        {m.fase === "armando" &&
          !pregunta &&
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
              <button type="button" className="principal" onClick={llevarArmada}>
                <Carrito />
                Llevarla al carrito
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}
