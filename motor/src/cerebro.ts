/** Las respuestas con inteligencia artificial son opcionales: solo existen si al construir se dio la dirección del servicio (carpeta `cerebro/`). */
const URL_CEREBRO: string = import.meta.env?.VITE_CEREBRO ?? "";
export const hayCerebro = !!URL_CEREBRO;
export const LARGO = 200;
export interface Consulta {
  tienda: string;
  quien: string;
  pregunta: string;
  /** lo que preguntó antes, para entender «¿y esa?» */ antes: string[];
}
/** el de casa arranca con la primera pregunta: se le da más tiempo */
const ESPERA = URL_CEREBRO.startsWith("/") ? 30_000 : 10_000,
  DESCANSO = 5 * 60_000;
let vuelve = 0;
/** Le pregunta al servicio. null si no hay, tarda, falla o ya gastó lo del día: entonces responde la tienda con lo suyo. */
export async function consultar(
  c: Consulta,
  corta: AbortSignal,
  {
    url = URL_CEREBRO,
    ahora = Date.now,
    pide = fetch,
  }: { url?: string; ahora?: () => number; pide?: typeof fetch } = {},
): Promise<string | null> {
  if (!url || ahora() < vuelve) return null;
  try {
    const r = await pide(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...c, pregunta: c.pregunta.slice(0, LARGO), antes: c.antes.slice(-2) }),
      signal: AbortSignal.any([corta, AbortSignal.timeout(ESPERA)]),
    });
    if (!r.ok) {
      if (r.status !== 400) vuelve = ahora() + (r.status === 429 ? 60_000 : DESCANSO);
      return null;
    }
    const { texto } = (await r.json()) as { texto?: unknown };
    return typeof texto === "string" && texto.trim() ? texto.trim() : null;
  } catch {
    if (!corta.aborted) vuelve = ahora() + 60_000;
    return null;
  }
}
/** Para las pruebas: olvida que estaba descansando. */
export const despertar = (): void => {
  vuelve = 0;
};
