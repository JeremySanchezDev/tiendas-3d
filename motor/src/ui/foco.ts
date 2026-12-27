import { useEffect } from "react";

/** Lleva el foco a la escena: las flechas vuelven a mover a quien visita, o el aro sobre la tierra del huerto. Sin 3D, al título de la página. */
export const alaEscena = (): void =>
  document.querySelector<HTMLElement>(".lienzo, .plana h1")?.focus({ preventScroll: true });

/** Si nadie tiene el foco, lo recoge la escena. Sin esto, quien usa teclado vuelve al principio de la página. */
export function recogerFoco(): void {
  const a = document.activeElement;
  if (!a || a === document.body || a.closest("[inert]")) alaEscena();
}
/** Lo mismo, cuando se cierra algo que tenía el foco dentro. */
export function useVuelta(abierta: boolean): void {
  useEffect(() => {
    if (abierta) return recogerFoco;
  }, [abierta]);
}

/** Lo que reúne controles. Si cambia por dentro, el foco se queda ahí; si desaparece entero, va a la escena. */
const GRUPOS = "dialog, .ficha, .nota, .mesa, .bandeja, .plana",
  SE_ENFOCA = "a[href], button, input, select, textarea, summary, [tabindex]";
/**
 * Cuando lo que tenía el foco desaparece (una línea que se quita, un botón que ya cumplió), lo recibe lo que quedó en su sitio.
 * Sin esto se pierde, y quien usa teclado o lector de pantalla no sabe dónde está. Devuelve cómo dejar de hacerlo.
 */
export function cuidarFoco(): () => void {
  let quien: HTMLElement | null = null,
    camino: [HTMLElement, number][] = [],
    teclado = false;
  const anota = (e: HTMLElement): void => {
      quien = e;
      camino = [];
      for (let x = e; x.parentElement; x = x.parentElement)
        camino.push([x.parentElement, [...x.parentElement.children].indexOf(x)]);
    },
    recibe = (e: Element | null | undefined): boolean => {
      if (!(e instanceof HTMLElement)) return false;
      const presta = !e.matches(SE_ENFOCA);
      if (presta) e.tabIndex = -1;
      if (!teclado) e.style.outline = "none"; // el aro es para quien va con el teclado
      e.focus({ preventScroll: true });
      const si = document.activeElement === e,
        deja = (): void => {
          if (presta) e.removeAttribute("tabindex");
          e.style.removeProperty("outline");
        };
      if (si) e.addEventListener("blur", deja, { once: true });
      else deja();
      return si;
    },
    entra = (e: FocusEvent): void => anota(e.target as HTMLElement),
    // si se fue por su cuenta, no hay nada que recoger; si lo quitaron, al terminar ya no estará en la página
    sale = (): void =>
      queueMicrotask(() => {
        if (quien?.isConnected && document.activeElement !== quien) quien = null;
      }),
    tecla = (): void => {
      teclado = true;
    },
    toque = (): void => {
      teclado = false;
    },
    mira = new MutationObserver(() => {
      if (!quien) return;
      const a = document.activeElement;
      if (quien.isConnected) {
        if (a === quien) anota(quien);
        return;
      }
      quien = null;
      if (a && a !== document.body) return;
      const [p, i] = camino.find(([x]) => x.isConnected) ?? [document.body, 0],
        grupo = p.closest(GRUPOS);
      if (!grupo || grupo.closest("[inert]")) alaEscena();
      else if (!recibe(p.children[i]) && !recibe(p.lastElementChild)) recibe(p);
    });
  document.addEventListener("focusin", entra);
  document.addEventListener("focusout", sale);
  document.addEventListener("keydown", tecla, true);
  document.addEventListener("pointerdown", toque, true);
  mira.observe(document.body, { childList: true, subtree: true });
  return () => {
    mira.disconnect();
    document.removeEventListener("focusin", entra);
    document.removeEventListener("focusout", sale);
    document.removeEventListener("keydown", tecla, true);
    document.removeEventListener("pointerdown", toque, true);
  };
}
