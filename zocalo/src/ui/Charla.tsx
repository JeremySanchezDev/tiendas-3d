import { type RefObject, useEffect, useRef } from "react";
import { soles, total, unidades } from "@motor/dinero";
import { huecoDe } from "@motor/recuadro";
import { desliza } from "@motor/ui/desliza";
import { useVuelta } from "@motor/ui/foco";
import { Lectura, Preguntar, usePreguntas } from "@motor/ui/Preguntar";
import { contada } from "../asesor/pc";
import { paraArmar, revisar } from "../datos/compat";
import { COMENTA, type IdPersona, type Lugar, PERSONAS } from "../datos/personas";
import { CATEGORIAS, type Categoria, producto } from "../datos/productos";
import {
  abrirAsesoria,
  abrirPanel,
  callarse,
  cerrarCharla,
  type Estado,
  elMundo,
  enCajas,
  irAClase,
  irAEquipo,
  irANota,
  useTienda,
  verOpciones,
} from "../tienda";
import { SABERES, VOCES } from "../datos/saberes";
import { Cerrar } from "./iconos";

interface Dicho {
  texto: string;
  hacer: [string, () => void][];
}
/** Lo que dice cada quien al hablarle, y lo que se puede hacer desde ahí. La primera acción es la que más conviene. */
function dicho(q: IdPersona, ante: Lugar | null, carro: Estado["carro"], conPc: boolean): Dicho {
  if (q === "asesora")
    return {
      texto: conPc
        ? "Ya conozco tu computadora. ¿Vemos qué le conviene o prefieres empezar una nueva?"
        : "Puedo revisar la computadora que ya tienes y decirte qué cambiar, o ayudarte a elegir una nueva.",
      hacer: [
        ["Revisar mi PC", () => abrirAsesoria("mejorar")],
        ["Elegir una nueva", () => abrirAsesoria("nueva")],
        ["Aprender a armar", () => irAClase()],
        ["Equipos listos", () => irAEquipo("estudio")],
      ],
    };
  if (q === "cajero") {
    const n = unidades(carro);
    if (!n)
      return {
        texto: "Tu carrito está vacío todavía. Cuando elijas, aceptamos Yape, Plin, tarjeta y transferencia.",
        hacer: [["Ver el catálogo", () => abrirPanel("catalogo")]],
      };
    const mal = revisar(paraArmar(enCajas())).find((c) => c.nivel === "error"),
      suma = soles(total(carro, (id) => producto(id).precio));
    if (mal)
      return {
        texto: `Antes de cobrarte: ${mal.texto} ${mal.arreglo}`,
        hacer: [
          ["Ver mi carrito", () => abrirPanel("carrito")],
          ["Pagar igual", () => abrirPanel("caja")],
        ],
      };
    return {
      texto: `Llevas ${n === 1 ? "una pieza" : `${n} piezas`} por ${suma}. Aceptamos Yape, Plin, tarjeta y transferencia.`,
      hacer: [
        ["Pagar", () => abrirPanel("caja")],
        ["Ver mi carrito", () => abrirPanel("carrito")],
      ],
    };
  }
  const L: Lugar = ante ?? "isla",
    hacer: Dicho["hacer"] =
      L in CATEGORIAS
        ? [[`Ver ${CATEGORIAS[L as Categoria].nombre.toLowerCase()}`, () => verOpciones(L as Categoria, false)]]
        : L === "isla"
          ? [["Ver equipos listos", () => irAEquipo(q === "cliente" ? "juego" : "estudio")]]
          : L === "mural" || L === "guia"
            ? [[L === "mural" ? "Leer sobre el mural" : "Leer el panel", () => irANota(L)]]
            : [];
  return { texto: COMENTA[q][L], hacer };
}

/** Conversación con alguien de la tienda: su credencial, lo que dice y qué se puede hacer. */
export function Charla() {
  const c = useTienda((s) => s.charla),
    carro = useTienda((s) => s.carro),
    conPc = useTienda((s) => contada(s.pc)),
    ref = useRef<HTMLElement>(null),
    titulo = useRef<HTMLHeadingElement>(null),
    q = c?.quien;
  const d = c && dicho(c.quien, c.ante, carro, conPc),
    { respuesta, pregunta } = usePreguntas("tornillo-suelto", q, SABERES, q && VOCES[q]),
    texto = respuesta ? respuesta.texto : d?.texto;
  useEffect(() => {
    const e = ref.current;
    if (!q || !e) return;
    elMundo()?.leer({ persona: q, hueco: () => huecoDe(e) });
    titulo.current?.focus({ preventScroll: true });
    return () => elMundo()?.leer(null);
  }, [q]);
  useEffect(() => {
    if (q && texto) elMundo()?.decir(q, texto);
  }, [q, texto]);
  useVuelta(!!q);
  if (!c || !d) return null;
  const p = PERSONAS[c.quien],
    deAqui = c.quien === "asesora" || c.quien === "cajero";
  return (
    <section
      ref={ref}
      className="nota charla"
      data-teclado="camina"
      data-de={deAqui ? "tienda" : "visita"}
      aria-labelledby="charla-quien"
      aria-describedby="charla-dice"
    >
      <header>
        <h2 id="charla-quien" ref={titulo} tabIndex={-1}>
          {p.nombre}
        </h2>
        <span>{p.cargo}</span>
      </header>
      <div ref={desliza} className="nota-texto desliza vertical">
        <Lectura id="charla-dice" texto={d.texto} respuesta={respuesta} />
      </div>
      <div className="charla-hacer">
        {d.hacer.map(([t, f], i) => (
          <button key={t} type="button" className={i ? "secundario" : "principal"} onClick={f}>
            {t}
          </button>
        ))}
      </div>
      <Preguntar key={c.quien} a={p.nombre} sobre="¿Qué quieres saber?" pregunta={pregunta} />
      <button type="button" className="redondo" onClick={cerrarCharla} aria-label="Terminar la conversación">
        <Cerrar />
      </button>
    </section>
  );
}

/** Lo que alguien dice al pasar, en un globo sobre su cabeza. */
export function Globo({ caja }: { caja: RefObject<HTMLDivElement | null> }) {
  const d = useTienda((s) => (s.panel || s.ficha ? null : s.dice));
  useEffect(() => {
    if (!d) return;
    const id = setTimeout(() => callarse(d.n), 2600 + d.texto.length * 55);
    return () => clearTimeout(id);
  }, [d]);
  return (
    <>
      <div ref={caja} className="globo" data-abierto="false" aria-hidden="true">
        {d && <p key={d.n}>{d.texto}</p>}
      </div>
      <p className="oculto" role="status">
        {d ? `${PERSONAS[d.quien].nombre} dice: ${d.texto}` : ""}
      </p>
    </>
  );
}
