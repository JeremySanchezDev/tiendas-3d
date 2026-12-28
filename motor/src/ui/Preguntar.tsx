import "./preguntar.css";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { consultar, hayCerebro, LARGO } from "../cerebro";
import { charla, cortesia, type Dato, type Saberes, type Voz } from "../saberes";

/** A quién ya se le acabaron las fuerzas: su excusa se oye una vez por visita. */
const cansados = new Set<string>();
export interface Respuesta {
  pregunta: string;
  /** null: está pensando */ texto: string | null;
}
/** Preguntas escritas a una persona: responde la inteligencia artificial si la hay y, si no, lo que sabe la tienda. */
export function usePreguntas(
  tienda: string,
  quien: string | undefined,
  saberes: Saberes,
  voz: Voz | undefined,
): { respuesta: Respuesta | null; pregunta(t: string): void } {
  const [respuesta, setRespuesta] = useState<Respuesta | null>(null),
    previo = useRef<Dato | null>(null),
    antes = useRef<string[]>([]),
    corte = useRef<AbortController | null>(null);
  useEffect(() => {
    setRespuesta(null);
    previo.current = null;
    antes.current = [];
    return () => corte.current?.abort();
  }, [quien]);
  const pregunta = (crudo: string): void => {
    const t = crudo.trim().slice(0, LARGO);
    if (!t || !quien || !voz) return;
    corte.current?.abort();
    const c = (corte.current = new AbortController()),
      amable = cortesia(t, voz),
      hallado = saberes.buscar(t, 1, previo.current)[0]?.dato ?? null,
      propia = amable ?? charla(t, voz) ?? hallado?.texto ?? voz.nose;
    if (hallado) previo.current = hallado;
    if (amable || !hayCerebro) {
      setRespuesta({ pregunta: t, texto: propia });
      return;
    }
    setRespuesta({ pregunta: t, texto: null });
    void consultar({ tienda, quien, pregunta: t, antes: antes.current }, c.signal).then((r) => {
      if (c.signal.aborted) return;
      antes.current = [...antes.current, t].slice(-2);
      if (r) cansados.delete(quien);
      const excusa = !r && !cansados.has(quien) ? `${voz.cansa} ` : "";
      if (excusa) cansados.add(quien);
      setRespuesta({ pregunta: t, texto: r ?? excusa + propia });
    });
  };
  return { respuesta, pregunta };
}

/** Lo que se dijo: la pregunta, y la respuesta o la espera. */
export function Lectura({ id, texto, respuesta }: { id: string; texto: string; respuesta: Respuesta | null }) {
  return (
    <>
      {respuesta && <p className="pregunta-tuya">{respuesta.pregunta}</p>}
      <p id={id} role="status">
        {respuesta ? (respuesta.texto ?? "Déjame pensar…") : texto}
      </p>
    </>
  );
}
/** El campo para escribirle. */
export function Preguntar({ a, sobre, pregunta }: { a: string; sobre: string; pregunta(t: string): void }) {
  const [t, setT] = useState("");
  const envia = (e: FormEvent): void => {
    e.preventDefault();
    if (!t.trim()) return;
    pregunta(t);
    setT("");
  };
  return (
    <form className="preguntar" onSubmit={envia}>
      <input
        type="text"
        value={t}
        onChange={(e) => setT(e.target.value)}
        maxLength={LARGO}
        placeholder={sobre}
        aria-label={`Pregúntale a ${a}`}
        aria-describedby={hayCerebro ? "preguntar-ia" : undefined}
        enterKeyHint="send"
        autoComplete="off"
      />
      <button type="submit" className="secundario">
        Preguntar
      </button>
      {hayCerebro && (
        <small id="preguntar-ia">Responde una IA y puede equivocarse. No escribas datos personales.</small>
      )}
    </form>
  );
}
