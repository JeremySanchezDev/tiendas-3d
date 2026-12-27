// Para probar.mjs: tras cargarlo, `clic:=boton('Ir a la caja')` hace un clic real en el centro de lo que diga ese texto (botón, enlace, opción o casilla visible).
window.boton = (t, n = 0) => {
  const L = [...document.querySelectorAll("button, a, label, summary, input, textarea, [role=button]")].filter((e) => {
      const r = e.getBoundingClientRect();
      return (
        r.width > 2 &&
        r.height > 2 &&
        getComputedStyle(e).visibility !== "hidden" &&
        `${e.textContent} ${e.getAttribute("aria-label") ?? ""} ${e.getAttribute("name") ?? ""}`.includes(t)
      );
    }),
    e = L[n];
  if (!e) throw new Error(`No se ve «${t}»`);
  e.scrollIntoView({ block: "nearest" });
  const r = e.getBoundingClientRect(),
    x = r.x + r.width / 2,
    y = r.y + r.height / 2,
    h = document.elementFromPoint(x, y);
  if (!h || !(e.contains(h) || h.contains(e))) throw new Error(`«${t}» está tapado por ${h?.className || h?.tagName}`);
  return [x, y];
};
