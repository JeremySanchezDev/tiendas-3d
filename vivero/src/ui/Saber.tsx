import { type KeyboardEvent, type ReactNode, useRef } from "react";
import { desliza } from "@motor/ui/desliza";
import {
  conocida,
  cuantasConoce,
  type Fuente,
  fuentesCuidado,
  type Mal,
  malesDe,
  type Parte,
  remedio,
  saber,
  SABERES,
  TRUCO,
} from "../datos/conocer";
import { LUCES, type Producto } from "../datos/productos";
import {
  abrirPanel,
  cambiarPestana,
  cerrarFicha,
  darPista,
  enfermar,
  type Pestana,
  probar,
  useTienda,
  verParte,
} from "../tienda";
import { Gota, Gotas, GotaVacia, SignoLuz } from "./iconos";

const PESTANAS: { id: Pestana; nombre: string }[] = [
  { id: "comprar", nombre: "Comprar" },
  { id: "conocer", nombre: "Conocer" },
  { id: "cuidar", nombre: "Cuidar" },
];
export const idPestana = (p: Pestana): string => `pestana-${p}`;
/** Las tres caras de una planta. Con las flechas se pasa de una a otra, como en cualquier fila de pestañas. */
export function Pestanas() {
  const ahora = useTienda((s) => s.pestana),
    fila = useRef<HTMLDivElement>(null);
  const tecla = (e: KeyboardEvent): void => {
    const i = PESTANAS.findIndex((p) => p.id === ahora),
      n = PESTANAS.length,
      va = ({ ArrowRight: i + 1, ArrowLeft: i - 1 + n, Home: 0, End: n - 1 } as Record<string, number>)[e.key];
    if (va === undefined) return;
    e.preventDefault();
    cambiarPestana(PESTANAS[va % n]!.id);
    (fila.current!.children[va % n] as HTMLElement).focus();
  };
  return (
    <div ref={fila} className="pestanas" role="tablist" aria-label="Qué quieres ver de esta planta" onKeyDown={tecla}>
      {PESTANAS.map((p) => (
        <button
          key={p.id}
          type="button"
          role="tab"
          id={idPestana(p.id)}
          aria-selected={p.id === ahora}
          tabIndex={p.id === ahora ? 0 : -1}
          onClick={() => cambiarPestana(p.id)}
        >
          {p.nombre}
        </button>
      ))}
    </div>
  );
}
export function Hoja({ de, children }: { de: Pestana; children: ReactNode }) {
  const ahora = useTienda((s) => s.pestana);
  return (
    <div role="tabpanel" aria-labelledby={idPestana(de)} hidden={de !== ahora} className="hoja">
      {children}
    </div>
  );
}

const Fuentes = ({ de }: { de: Fuente[] }) => (
  <p className="fuente">
    {de.length > 1 ? "Fuentes: " : "Fuente: "}
    {de.map((x, i) => (
      <span key={x.url}>
        {i > 0 && ", "}
        <a href={x.url} target="_blank" rel="noreferrer">
          {x.nombre}
          <span className="oculto"> (se abre en otra pestaña)</span>
        </a>
      </span>
    ))}
  </p>
);
const Dicho = ({ q, cual }: { q: Parte; cual: string }) => (
  <>
    <h3>
      {q.titulo}
      <span className="oculto">, {cual}</span>
    </h3>
    <p>{q.invita ? `${q.texto} ${q.invita}` : q.texto}</p>
    <Fuentes de={[q.fuente]} />
  </>
);

/** Lo que se puede hacer pasar en la planta para verlo con los propios ojos. */
function Experimento({ q }: { q: Parte }) {
  const prueba = useTienda((s) => s.prueba);
  if (q.pasa)
    return (
      <div className="experimento">
        <button type="button" className="secundario" onClick={() => enfermar(q.pasa!.mal)}>
          {q.pasa.boton}
        </button>
      </div>
    );
  if (!q.pruebas) return null;
  const sola = q.pruebas.length === 1;
  return (
    <div className="experimento">
      {q.pruebas.map((x) => {
        const si = prueba === x.que;
        return (
          <button
            key={x.que}
            type="button"
            className="secundario"
            aria-pressed={sola ? undefined : si}
            onClick={() => probar(si ? null : x.que)}
          >
            {si ? x.luego : x.boton}
          </button>
        );
      })}
    </div>
  );
}
/** Un recorrido corto por la planta: cada parte se mira de cerca mientras se lee. */
export function Conocer({ id }: { id: string }) {
  const parte = useTienda((s) => s.parte),
    cuaderno = useTienda((s) => s.cuaderno),
    P = saber(id)!.partes,
    n = P.length,
    ultima = parte === n - 1,
    todas = cuantasConoce(cuaderno),
    cual = (i: number): string => `${i + 1} de ${n}`;
  return (
    <>
      <div ref={desliza} className="ficha-cuerpo desliza vertical">
        <div className="pila">
          {P.map(
            (q, i) =>
              i !== parte && (
                <div key={i} className="lamina" inert aria-hidden="true">
                  <Dicho q={q} cual={cual(i)} />
                </div>
              ),
          )}
          <div className="lamina">
            <div aria-live="polite">
              <Dicho q={P[parte]!} cual={cual(parte)} />
            </div>
            <Experimento q={P[parte]!} />
          </div>
        </div>
        {ultima && conocida(cuaderno, id) && (
          <div className="anotada">
            <p>
              {todas === SABERES.length ? (
                <>
                  Con esta las conoces <b>todas</b>.
                </>
              ) : (
                <>
                  Ya está en tu cuaderno: conoces{" "}
                  <b>
                    {todas} de {SABERES.length}
                  </b>
                  .
                </>
              )}
            </p>
            {todas < SABERES.length && (
              <button type="button" className="enlace" onClick={darPista}>
                Buscar otra
              </button>
            )}
            <button
              type="button"
              className="enlace"
              onClick={() => {
                cerrarFicha();
                abrirPanel("cuaderno");
              }}
            >
              Ver mi cuaderno
            </button>
          </div>
        )}
      </div>
      <div className="ficha-pie pasos">
        <button type="button" className="secundario" aria-disabled={parte === 0} onClick={() => verParte(parte - 1)}>
          Anterior
        </button>
        <span aria-hidden="true">{cual(parte)}</span>
        <button type="button" className="principal" aria-disabled={ultima} onClick={() => verParte(parte + 1)}>
          Siguiente
        </button>
      </div>
    </>
  );
}

const SIGNO: Record<Mal, ReactNode> = {
  sed: <GotaVacia />,
  ahogo: <Gotas />,
  sol: <SignoLuz luz="sol" />,
  sombra: <SignoLuz luz="sombra" />,
};
const Ves = ({ id, mal }: { id: string; mal: Mal }) => {
  const r = remedio(id, mal);
  return (
    <>
      <h4>Lo que ves</h4>
      <ul>
        {r.ves.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <h4>Qué hacer</h4>
      <p>{r.hacer}</p>
    </>
  );
};
const Basico = ({ p }: { p: Producto }) => (
  <dl className="cuidados">
    <div>
      <dt>
        <SignoLuz luz={p.luz!} />
        Luz
      </dt>
      <dd>{p.luzTexto ?? LUCES[p.luz!].nombre}</dd>
    </div>
    <div>
      <dt>
        <Gota />
        Riego
      </dt>
      <dd>{p.riegoTexto}</dd>
    </div>
  </dl>
);
/** Se descuida a propósito para aprender a leerla, y se la recupera. */
export function Cuidar({ p }: { p: Producto }) {
  const mal = useTienda((s) => s.mal),
    curada = useTienda((s) => s.curada),
    fila = useRef<HTMLDivElement>(null);
  // al curarla desaparece el botón que se tocó: el foco vuelve a la ficha de ese mal
  const curar = (): void => {
    const e = fila.current?.querySelector<HTMLElement>(`[data-mal="${mal}"]`);
    enfermar(null);
    e?.focus({ preventScroll: true });
  };
  return (
    <>
      <div ref={desliza} className="ficha-cuerpo desliza vertical">
        <h3 id="cuidar-que">Mira qué le pasa con…</h3>
        <div ref={fila} className="males" role="group" aria-labelledby="cuidar-que">
          {malesDe(p).map((m) => (
            <button
              key={m.id}
              type="button"
              data-mal={m.id}
              aria-pressed={mal === m.id}
              onClick={() => enfermar(mal === m.id ? null : m.id)}
            >
              {SIGNO[m.id]}
              <span>{m.nombre}</span>
            </button>
          ))}
        </div>
        <div role="status" className="dice">
          {mal ? <Ves id={p.id} mal={mal} /> : curada ? <p>{remedio(p.id, curada).listo}</p> : null}
        </div>
        {!mal && !curada && (
          <>
            <Basico p={p} />
            <p className="truco">{TRUCO}</p>
          </>
        )}
        <Fuentes de={fuentesCuidado(p.id)} />
      </div>
      {mal && (
        <div className="ficha-pie">
          <button type="button" className="principal" onClick={curar}>
            {remedio(p.id, mal).boton}
          </button>
        </div>
      )}
    </>
  );
}

/** Sin 3D no hay nada que tocar: todo lo que se cuenta de la planta, seguido. */
export const ConocerPlano = ({ id }: { id: string }) => (
  <>
    <h2 className="oculto">Por partes</h2>
    {saber(id)!.partes.map((q) => (
      <section key={q.titulo} className="lamina">
        <h3>{q.titulo}</h3>
        <p>{q.texto}</p>
        <Fuentes de={[q.fuente]} />
      </section>
    ))}
  </>
);
export const CuidarPlano = ({ p }: { p: Producto }) => (
  <>
    <h2 className="oculto">Cómo cuidarla</h2>
    <Basico p={p} />
    <p className="truco">{TRUCO}</p>
    {malesDe(p).map((m) => (
      <section key={m.id} className="lamina mal">
        <h3>
          {SIGNO[m.id]}
          {m.nombre}
        </h3>
        <Ves id={p.id} mal={m.id} />
      </section>
    ))}
    <Fuentes de={fuentesCuidado(p.id)} />
  </>
);
