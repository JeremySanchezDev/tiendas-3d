import "./desliza.css";

/** A lo que se llega con el tabulador. */
const LLEGA = 'a[href], button, input, select, textarea, summary, [tabindex="0"]';
/**
 * Para `ref`: una fila o un texto que se desliza.
 * Se desvanece del lado donde queda algo por ver.
 * Si un texto largo no tiene dentro nada a lo que llegar con el teclado, se llega a él, para bajarlo con las flechas.
 */
export function desliza(fila: HTMLElement | null): (() => void) | undefined {
  if (!fila) return;
  const v = fila.classList.contains("vertical"),
    sobra = (): number => (v ? fila.scrollHeight - fila.clientHeight : fila.scrollWidth - fila.clientWidth),
    bordes = (): void => {
      const van = Math.abs(v ? fila.scrollTop : fila.scrollLeft);
      fila.dataset.antes = String(van > 1);
      fila.dataset.despues = String(sobra() - van > 1);
    },
    mira = (): void => {
      if (v && sobra() > 1 && !fila.querySelector(LLEGA)) fila.tabIndex = 0;
      else if (fila !== document.activeElement) fila.removeAttribute("tabindex");
      bordes();
    },
    // también lo de dentro: al llegar la letra o abrirse un apartado crece sin que cambie el marco
    vigila = (): void => {
      tam.disconnect();
      tam.observe(fila);
      for (const h of fila.children) tam.observe(h);
    };
  const tam = new ResizeObserver(mira),
    cambio = new MutationObserver((M) => {
      if (M.some((m) => m.target === fila)) vigila();
      mira();
    });
  vigila();
  cambio.observe(fila, { childList: true, subtree: true, characterData: true });
  fila.addEventListener("scroll", bordes, { passive: true });
  return () => {
    tam.disconnect();
    cambio.disconnect();
    fila.removeEventListener("scroll", bordes);
  };
}
/** Trae a la vista una ficha de la fila, sin mover nada más. */
export function traer(fila: HTMLElement | null, quien: string, suave: boolean): void {
  const e = fila?.querySelector<HTMLElement>(quien);
  if (!fila || !e || fila.scrollWidth <= fila.clientWidth + 1) return;
  const a = fila.getBoundingClientRect(),
    b = e.getBoundingClientRect();
  fila.scrollTo({
    left: fila.scrollLeft + b.left + b.width / 2 - a.left - a.width / 2,
    behavior: suave ? "smooth" : "instant",
  });
}
