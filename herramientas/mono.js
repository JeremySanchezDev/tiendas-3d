// Para el paso `mono` de probar.mjs: qué se puede pulsar ahora mismo y si todo sigue en orden.
// Si antes se pone window.evita (una expresión regular), no pulsa los botones con ese nombre; con window.prefiere (un selector), tres de cada
// cuatro veces elige uno de ahí dentro.
window.monoBoton = (r) => {
  const capa = document.querySelector("dialog[open]") ?? document,
    L = [...capa.querySelectorAll("button, summary, input[type=checkbox], input[type=radio], label.opcion")].filter(
      (e) => {
        if (e.disabled || e.closest("[inert]") || /Volver a intentar|sin 3D/.test(e.textContent)) return false;
        if (window.evita?.test(e.getAttribute("aria-label") || e.textContent)) return false;
        const b = e.getBoundingClientRect();
        if (
          b.width < 4 ||
          b.height < 4 ||
          b.right < 2 ||
          b.bottom < 2 ||
          b.left > innerWidth - 2 ||
          b.top > innerHeight - 2
        )
          return false;
        const x = b.left + b.width / 2,
          y = b.top + b.height / 2,
          q = document.elementFromPoint(x, y);
        return q && (e.contains(q) || q.contains(e));
      },
    );
  if (!L.length) return null;
  const P = window.prefiere && r < 0.75 ? L.filter((e) => e.closest(window.prefiere)) : [],
    e = P.length ? P[Math.floor((r / 0.75) * P.length)] : L[Math.floor(r * L.length)],
    b = e.getBoundingClientRect();
  return [
    b.left + b.width / 2,
    b.top + b.height / 2,
    (e.getAttribute("aria-label") || e.textContent || e.name || "?").trim().slice(0, 34),
  ];
};
/** Lo que nunca debería pasar, haga lo que haga la persona. */
window.sano = () => {
  const m = window.mundo(),
    s = window.tienda.getState(),
    M = [];
  if (!m || s.fase !== "lista") return s.fase === "lista" ? "sin mundo" : "";
  const c = m.etapa.camara,
    p = c.position,
    j = m.jugador,
    v = m.vista,
    enOtra = (m.mesa?.k ?? 0) > 0 || (m.huerto && (m.huerto.k ?? 0) > 0) || !!s.huerto || !!s.mesa;
  if (![p.x, p.y, p.z, c.rotation.x, c.rotation.y, j.p.x, j.p.z, j.giro, j.mira, c.fov].every(Number.isFinite))
    M.push("número inválido");
  if (!m.llevar?.cruza && j.suelo.holgura(j.p.x, j.p.z) < -0.004)
    M.push(
      `dentro de un mueble por ${(-j.suelo.holgura(j.p.x, j.p.z)).toFixed(3)} en ${j.p.x.toFixed(2)},${j.p.z.toFixed(2)}`,
    );
  const S = v.sala;
  if (!enOtra && (p.x < S.x0 || p.x > S.x1 || p.y < S.y0 || p.y > S.y1 || p.z < S.z0 || p.z > S.z1))
    M.push(`cámara fuera de la sala ${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`);
  if (!enOtra && (v.t === 0 || v.t === 1))
    for (const b of v.topes)
      if (p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1 && p.z > b.z0 && p.z < b.z1) {
        M.push(`cámara dentro de un mueble ${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)} t=${v.t}`);
        break;
      }
  if (document.documentElement.scrollWidth > innerWidth + 1)
    M.push(`la página se sale a lo ancho (${document.documentElement.scrollWidth}/${innerWidth})`);
  if (document.querySelectorAll("dialog[open]").length > 1) M.push("dos ventanas a la vez");
  if (s.panel && m.enPausa === false && !document.querySelector("dialog[open]")) M.push(`panel ${s.panel} sin ventana`);
  if (s.ficha && s.nota) M.push("ficha y nota a la vez");
  return M.join("; ");
};
/** Al soltar todo, la tienda debe quedar como al principio: se puede caminar y no hay nada en la mano. */
window.calma = () => {
  const m = window.mundo(),
    s = window.tienda.getState(),
    M = [];
  if (m.vitrina.activa) M.push("vitrina abierta");
  if (m.ficha) M.push(`pieza ${m.ficha.fase}`);
  if (m.jugador.sujeto) M.push("no puede caminar");
  if (!m.entrada.caminar) M.push("no camina al tocar");
  if (m.enPausa) M.push("dibujo en pausa");
  if (s.panel || s.ficha || s.nota || s.enMano) M.push(`queda ${s.panel || s.ficha || s.nota || s.enMano}`);
  if (m.lee) M.push("sigue leyendo");
  return M.join("; ") || "en calma";
};
