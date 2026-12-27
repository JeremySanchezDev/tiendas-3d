// Bajar archivos por una conexión que se corta: pasa al cambiar de red en la calle o al despertar la laptop.

/** El servidor contestó, pero no con el archivo. */
export class Rechazo extends Error {
  constructor(
    url: string,
    readonly estado: number,
  ) {
    super(`No se pudo cargar ${url} (${estado})`);
  }
}
/** Se insistió y no hubo manera: falló la conexión, no el equipo. */
export class Corte extends Error {
  constructor(causa: unknown) {
    super("Se cortó la conexión", { cause: causa });
  }
}
/** Lo que puede arreglarse insistiendo. Los navegadores dan un TypeError cuando la red falla; un 404 no mejora por repetirlo. */
const pasajero = (e: unknown): boolean =>
  e instanceof Rechazo ? e.estado >= 500 || e.estado === 408 || e.estado === 429 : e instanceof TypeError;

let esperan = 0;
const oyen = new Set<() => void>();
/** Si algo está detenido porque el equipo se quedó sin red. Para `useSyncExternalStore`. */
export const sinRed = {
  hay: (): boolean => esperan > 0,
  oir: (f: () => void): (() => void) => {
    oyen.add(f);
    return () => oyen.delete(f);
  },
};
const cuenta = (n: number): void => {
  esperan += n;
  for (const f of oyen) f();
};
/** Espera unos milisegundos. Sin red, hasta que vuelva: a los veinte segundos se prueba igual, por si el navegador no avisa. */
const respiro = (ms: number): Promise<void> =>
  new Promise((si) => {
    const cortada = globalThis.navigator?.onLine === false,
      seguir = (): void => {
        clearTimeout(reloj);
        if (cortada) {
          removeEventListener("online", seguir);
          cuenta(-1);
        }
        si();
      },
      reloj = setTimeout(seguir, cortada ? 20_000 : ms);
    if (cortada) {
      addEventListener("online", seguir);
      cuenta(1);
    }
  });
const ESPERAS: readonly number[] = [400, 1500, 4000];

/** Pide algo y, si la conexión se corta, lo vuelve a pedir con más calma cada vez. */
export async function insistir<T>(pide: () => Promise<T>, esperas = ESPERAS): Promise<T> {
  for (let i = 0; ; i++)
    try {
      return await pide();
    } catch (e) {
      if (!pasajero(e)) throw e;
      if (i >= esperas.length) throw new Corte(e);
      await respiro(esperas[i]!);
    }
}

declare global {
  /** Lo que el documento pidió antes de que llegara la aplicación (index.html). */
  var adelanto: Record<string, Promise<Response | null>> | undefined;
}
/** Una respuesta solo se puede leer una vez: lo adelantado se recoge y se olvida. */
async function pedir(url: string): Promise<Response> {
  const n = url.slice(url.lastIndexOf("/") + 1),
    ya = globalThis.adelanto?.[n];
  if (ya) delete globalThis.adelanto![n];
  const a = await ya,
    r = a?.ok ? a : await fetch(url);
  if (!r.ok) throw new Rechazo(url, r.status);
  return r;
}
/** Baja un archivo entero. `avance` recibe los bytes que van llegando; tras un corte, los repetidos no se cuentan otra vez. */
export function bajar(url: string, avance?: (bytes: number) => void): Promise<ArrayBuffer> {
  let contados = 0;
  return insistir(async () => {
    const r = await pedir(url);
    if (!r.body || !avance) return r.arrayBuffer();
    const lector = r.body.getReader(),
      partes: Uint8Array[] = [];
    let n = 0;
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      partes.push(value);
      n += value.length;
      if (n > contados) {
        avance(n - contados);
        contados = n;
      }
    }
    const t = new Uint8Array(n);
    let o = 0;
    for (const p of partes) {
      t.set(p, o);
      o += p.length;
    }
    return t.buffer;
  });
}
export const bajarBlob = (url: string): Promise<Blob> => insistir(async () => (await pedir(url)).blob());

/** Una foto que no llegó se vuelve a pedir: el navegador no lo hace por su cuenta y deja el hueco. */
export function cuidarFotos(): void {
  const veces = new WeakMap<HTMLImageElement, number>();
  addEventListener(
    "error",
    ({ target: f }) => {
      if (!(f instanceof HTMLImageElement)) return;
      const n = veces.get(f) ?? 0;
      if (n >= ESPERAS.length) return;
      veces.set(f, n + 1);
      respiro(ESPERAS[n]!).then(() => {
        const src = f.getAttribute("src");
        if (!src) return;
        f.removeAttribute("src"); // Safari no vuelve a pedir una dirección que falló si solo se repite
        f.src = src;
      });
    },
    true,
  );
}

/** Abre la página de nuevo. Con una ventana abierta espera a que se cierre: quien mira el catálogo o escribe sus datos no los pierde. */
export function recargar(): void {
  const v = document.querySelector<HTMLDialogElement>("dialog[open]:not([data-ensayo])");
  // al cerrarla puede haberse abierto otra: se vuelve a mirar
  if (v) v.addEventListener("close", () => setTimeout(recargar), { once: true });
  else location.reload();
}
/**
 * Abre la página de nuevo: una parte del programa que no llegó no siempre se puede volver a pedir sin recargar.
 * Una vez por minuto como mucho, y solo con red. Devuelve si ya está en ello.
 */
export function reabrir(): boolean {
  if (navigator.onLine === false) return false;
  try {
    if (Date.now() - Number(sessionStorage.reabierta ?? 0) < 60_000) return false;
    sessionStorage.reabierta = String(Date.now());
  } catch {
    return false; // sin dónde apuntarlo, podría recargar sin fin
  }
  recargar();
  return true;
}
