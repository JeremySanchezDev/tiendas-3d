import { type RefObject, useEffect, useRef } from "react";
import { soles, total, unidades } from "@motor/dinero";
import { huecoDe } from "@motor/recuadro";
import { desliza } from "@motor/ui/desliza";
import { useVuelta } from "@motor/ui/foco";
import { Lectura, Preguntar, usePreguntas } from "@motor/ui/Preguntar";
import { cumplido } from "@motor/ui/Meta";
import { tramos } from "../datos/meta";
import { comenta, type IdPersona, type Lugar, notaDe, PERSONAS } from "../datos/personas";
import { existe, producto } from "../datos/productos";
import {
  abrirPanel,
  callarse,
  cerrarCharla,
  type Estado,
  elMundo,
  irAChacra,
  irANota,
  irATramo,
  useTienda,
  verDeCerca,
} from "../tienda";
import { SABERES, VOCES } from "../datos/saberes";
import { Tecla } from "./Accion";
import { Cerrar } from "./iconos";

interface Dicho {
  texto: string;
  hacer: [string, () => void][];
}
/** Lo que dice cada quien al hablarle, y lo que se puede hacer desde ahí. La primera acción es la que más conviene. */
function dicho(q: IdPersona, ante: Lugar | null, s: Pick<Estado, "carro" | "cuaderno" | "curadas">): Dicho {
  if (q === "asesora") {
    const sigue = tramos(s.cuaderno, s.curadas).find((t) => !cumplido(t))?.id,
      hacer: [string, string, () => void][] = [
        ["conocer", "Conocer una planta", irATramo.conocer!],
        ["curar", "Aprender a curarla", irATramo.curar!],
        ["sembrar", "Sembrar y cosechar", irATramo.sembrar!],
        ["guia", "Elegir para mi casa", () => abrirPanel("guia")],
      ];
    return {
      texto: {
        conocer: "Empecemos por conocerlas. Te doy una pista, la buscas en las mesas y la miramos por partes.",
        curar: "Ya conoces varias. Ahora mira qué les pasa cuando algo les falta o les sobra, y cómo se arregla.",
        sembrar: "Te falta ensuciarte las manos. En las zonas de costa, sierra y selva se siembra, se riega y se cosecha.",
        nada: "Ya sabes lo principal. ¿Seguimos con las que te faltan o buscamos una para tu casa?",
      }[sigue ?? "nada"]!,
      hacer: hacer
        .sort((a, b) => Number(b[0] === sigue) - Number(a[0] === sigue))
        .map(([, t, f]): [string, () => void] => [t, f]),
    };
  }
  if (q === "cajero") {
    const n = unidades(s.carro);
    if (!n)
      return {
        texto: "Todavía no llevas nada. Cuando elijas, aceptamos Yape, Plin, tarjeta y transferencia.",
        hacer: [
          ["Ver el catálogo", () => abrirPanel("catalogo")],
          ["¿Qué es ese instrumento?", () => irANota("clarin")],
        ],
      };
    return {
      texto: `Llevas ${n === 1 ? "un producto" : `${n} productos`} por ${soles(total(s.carro, (id) => producto(id).precio))}. Aceptamos Yape, Plin, tarjeta y transferencia.`,
      hacer: [
        ["Pagar", () => abrirPanel("caja")],
        ["Ver mi pedido", () => abrirPanel("carretilla")],
      ],
    };
  }
  const nota = notaDe(ante);
  return {
    texto: comenta(q, ante),
    hacer: nota
      ? [["Saber más", () => irANota(nota)]]
      : ante && existe(ante)
        ? [[`Ver ${producto(ante).nombre.toLowerCase()}`, () => verDeCerca(ante)]]
        : [["Ir a la chacra", () => void irAChacra()]],
  };
}

/** Conversación con alguien del vivero: su credencial, lo que dice y qué se puede hacer. */
export function Charla() {
  const c = useTienda((s) => s.charla),
    carro = useTienda((s) => s.carro),
    cuaderno = useTienda((s) => s.cuaderno),
    curadas = useTienda((s) => s.curadas),
    ref = useRef<HTMLElement>(null),
    titulo = useRef<HTMLHeadingElement>(null),
    q = c?.quien;
  const d = c && dicho(c.quien, c.ante, { carro, cuaderno, curadas }),
    { respuesta, pregunta } = usePreguntas("raiz-cuadrada", q, SABERES, q && VOCES[q]),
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
        {!respuesta && !deAqui && <p className="pregunta-tuya">{p.saludo}</p>}
        <Lectura id="charla-dice" texto={d.texto} respuesta={respuesta} />
      </div>
      <div className="charla-hacer">
        {d.hacer.map(([t, f], i) => (
          <button key={t} type="button" className={i ? "secundario" : "principal"} onClick={f}>
            {t} <Tecla k={String(i + 1)} />
          </button>
        ))}
      </div>
      <Preguntar key={c.quien} a={p.con} sobre="¿Qué quieres saber?" pregunta={pregunta} />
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
        {d ? `${PERSONAS[d.quien].una} dice: ${d.texto}` : ""}
      </p>
    </>
  );
}
