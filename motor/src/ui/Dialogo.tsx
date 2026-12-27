import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { recogerFoco } from "./foco";

const Cerrar = () => (
  <svg
    viewBox="0 0 24 24"
    width="24"
    height="24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    aria-hidden="true"
    focusable="false"
  >
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

/** ¿El navegador anima solo la salida de un diálogo? (Firefox y Safari todavía no.) */
let sale: boolean | undefined;
function saleSolo(): boolean {
  if (sale !== undefined) return sale;
  if (!CSS.supports("overlay", "auto") || !CSS.supports("transition-behavior", "allow-discrete")) return (sale = false);
  const p = document.createElement("div");
  p.style.cssText = "transition: display 1s allow-discrete !important; display: block";
  document.body.append(p);
  void getComputedStyle(p).display;
  p.style.display = "none";
  sale = getComputedStyle(p).display === "block";
  p.remove();
  return sale;
}
async function cerrarConSalida(d: HTMLDialogElement): Promise<void> {
  if (!d.open || d.hasAttribute("data-saliendo")) return;
  if (!saleSolo()) {
    d.setAttribute("data-saliendo", "");
    const A = d.getAnimations();
    if (A.length)
      await Promise.race([Promise.allSettled(A.map((a) => a.finished)), new Promise((r) => setTimeout(r, 900))]);
    if (!d.hasAttribute("data-saliendo")) return;
    d.removeAttribute("data-saliendo");
  }
  d.close();
}

/** Las ventanas de la página, con lo que crea su contenido. */
const ventanas = new Map<HTMLDialogElement, () => void>();
function recoger(d: HTMLDialogElement): void {
  if (!d.hasAttribute("data-ensayo")) return;
  d.removeAttribute("open");
  d.inert = false;
  void d.offsetHeight; // que se vaya de golpe, sin su animación de salida
  d.removeAttribute("data-ensayo");
}
/** Deja a medias el ensayo en curso. */
let dejarEnsayo = (): void => undefined;
/** Abre todas las ventanas detrás de la portada mientras se descarga lo demás. La primera vez que el navegador pinta algo nuevo prepara la gráfica para ello
 * y se detiene hasta un cuarto de segundo: así ocurre donde no se nota y después cada ventana se abre fluida. Devuelve cómo dejarlo a medias. */
export function ensayarVentanas(): () => void {
  const E: HTMLDialogElement[] = [],
    cuadro = (): Promise<unknown> => new Promise(requestAnimationFrame);
  let sigue = true;
  void (async () => {
    await cuadro(); // que la página termine de ponerse
    if (!sigue) return;
    for (const [d, crear] of ventanas) {
      if (d.open) continue;
      E.push(d);
      crear();
      d.inert = true; // ni foco ni lector de pantalla: no se ha abierto de verdad
      d.setAttribute("data-ensayo", "");
      d.setAttribute("open", "");
    }
    // a medio aparecer y quietas unos fotogramas: con la gráfica ocupada, el desvanecido acabaría sin haberse pintado ni una vez
    const A = E.flatMap((d) => d.getAnimations());
    for (const a of A) {
      a.pause();
      a.currentTime = Number(a.effect?.getComputedTiming().endTime ?? 0) / 2;
    }
    for (let i = 0; i < 6; i++) await cuadro();
    if (!sigue) return;
    for (const a of A) a.finish();
    // de la de encima a la de debajo: cada una se pinta entera antes de irse
    while (E.length) {
      await cuadro();
      await cuadro();
      const d = E.pop();
      if (d) recoger(d);
    }
  })();
  return (dejarEnsayo = () => {
    sigue = false;
    E.splice(0).forEach(recoger);
  });
}

/** El foco entra por el título: así un lector de pantalla dice primero qué se abrió. Sin esto, Firefox lo pone en «Cerrar». */
const conFoco = (e: HTMLElement | null): void => e?.setAttribute("autofocus", "");

interface Props {
  abierto: boolean;
  alCerrar(): void;
  titulo: string;
  clase: string;
  cabeza?: ReactNode;
  pie?: ReactNode;
  children: ReactNode;
}
/** Ventana sobre la tienda. El navegador pone el foco dentro, lo devuelve al cerrar y atiende Escape. El contenido se crea la primera vez que se abre y conserva su estado. */
export function Dialogo({ abierto, alCerrar, titulo, clase, cabeza, pie, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null),
    id = useId(),
    cierra = useRef(alCerrar),
    toca = useRef(abierto),
    [visto, setVisto] = useState(abierto);
  cierra.current = alCerrar;
  toca.current = abierto;
  if (abierto && !visto) setVisto(true);
  useLayoutEffect(() => {
    const d = ref.current!;
    ventanas.set(d, () => setVisto(true));
    return () => void ventanas.delete(d);
  }, []);
  useEffect(() => {
    const d = ref.current!;
    if (abierto) {
      dejarEnsayo(); // la abrieron antes de que la tienda esté lista: con otras a medio ensayar encima, al tocar en esta el navegador cerraría aquellas
      d.removeAttribute("data-saliendo");
      if (!d.open) d.showModal();
    } else void cerrarConSalida(d);
  }, [abierto]);
  useEffect(() => {
    const d = ref.current!,
      cancela = (e: Event): void => {
        if (e.target !== d) return;
        e.preventDefault();
        cierra.current();
      },
      /* solo si lo cerró el navegador: al pasar de una ventana a otra, la que sale no debe cerrar la que entra */ cierre =
        (): void => {
          if (toca.current && !d.hasAttribute("data-saliendo")) cierra.current();
          // el botón que la abrió puede haberse ido, como el de un aviso; se mira cuando los demás ya pusieron el foco
          setTimeout(recogerFoco);
        };
    d.addEventListener("cancel", cancela);
    d.addEventListener("close", cierre);
    // tocar fuera para cerrar, donde el navegador no lo hace solo
    let fuera = false;
    const sale = (e: PointerEvent): boolean => {
        const r = d.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      },
      baja = (e: PointerEvent): void => {
        fuera = sale(e);
      },
      sube = (e: PointerEvent): void => {
        if (fuera && sale(e)) cierra.current();
      },
      falta = !("closedBy" in HTMLDialogElement.prototype);
    if (falta) {
      d.addEventListener("pointerdown", baja);
      d.addEventListener("pointerup", sube);
    }
    return () => {
      d.removeEventListener("cancel", cancela);
      d.removeEventListener("close", cierre);
      d.removeEventListener("pointerdown", baja);
      d.removeEventListener("pointerup", sube);
    };
  }, []);
  return (
    <dialog ref={ref} className={`ventana ${clase}`} aria-labelledby={id} {...{ closedby: "any" }}>
      <header className="ventana-cabeza">
        <h1 id={id} tabIndex={-1} ref={conFoco}>
          {titulo}
        </h1>
        <button type="button" className="redondo" onClick={alCerrar} aria-label="Cerrar">
          <Cerrar />
        </button>
        {visto && cabeza}
      </header>
      <div className="ventana-cuerpo">{visto && children}</div>
      {visto && pie && <footer className="ventana-pie">{pie}</footer>}
    </dialog>
  );
}
