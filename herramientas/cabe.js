// Busca lo que se sale de la pantalla o de su caja. cabe() devuelve una lista de textos; vacía si todo entra.
window.cabe = (rotulo = "") => {
  const W = innerWidth,
    H = innerHeight,
    S = [],
    ve = (e) =>
      e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
      !e.closest("[aria-hidden=true], .oculto, .saltar");
  const nombre = (e) =>
    `${e.tagName.toLowerCase()}${e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).join(".") : ""} «${(e.innerText ?? "").trim().replace(/\s+/g, " ").slice(0, 40)}»`;
  const recorta = (e) => {
    for (let p = e.parentElement; p; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.overflowX !== "visible") return p;
      if (s.position === "fixed") break;
    }
    return null;
  };
  for (const e of document.querySelectorAll("body *")) {
    if (!(e instanceof HTMLElement) || !ve(e)) continue;
    const r = e.getBoundingClientRect(),
      s = getComputedStyle(e);
    if (r.width < 2 || r.height < 2 || s.clipPath !== "none") continue;
    const caja = recorta(e),
      desliza = caja && caja.scrollWidth > caja.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(caja).overflowX);
    if (!desliza && (r.left < -1 || r.right > W + 1))
      S.push(`fuera a lo ancho ${Math.round(r.left)}..${Math.round(r.right)} de ${W}: ${nombre(e)}`);
    if (s.position === "fixed" && (r.top < -1 || r.bottom > H + 1))
      S.push(`fuera a lo alto ${Math.round(r.top)}..${Math.round(r.bottom)} de ${H}: ${nombre(e)}`);
    if (e.children.length === 0 || [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) {
      if (
        e.scrollWidth > e.clientWidth + 1 &&
        e.clientWidth > 0 &&
        s.display !== "inline" &&
        !/auto|scroll/.test(s.overflowX) &&
        !(e instanceof HTMLInputElement)
      )
        S.push(`texto más ancho que su caja ${e.scrollWidth}>${e.clientWidth}: ${nombre(e)}`);
    }
  }
  return S.length ? `== ${rotulo}\n${[...new Set(S)].slice(0, 14).join("\n")}` : "";
};
