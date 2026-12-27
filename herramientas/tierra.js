// Dónde se ve en pantalla un punto del bancal: tierra(a, b) con a de 0 a 2.5 (a lo largo) y b de 0 a 0.77 (hacia el fondo). Para clics con probar.mjs: clic:=tierra(1.2,.4)
window.tierra = (a, b) => {
  const m = window.mundo(),
    e = m.etapa,
    v = e.camara.position
      .clone()
      .set(14.89 + b, 0.4 + m.huerto.campo.altura(a, b), a - 1.25)
      .project(e.camara);
  return [Math.round(((v.x + 1) / 2) * e.ancho), Math.round(((1 - v.y) / 2) * e.alto)];
};
window.matas = () =>
  window
    .mundo()
    .huerto.parcela.matas.map(
      (m) => `${m.cultivo ?? "hoyo"} ${m.etapa} ${m.vida.toFixed(2)} (${m.a.toFixed(2)},${m.b.toFixed(2)})`,
    )
    .join(" | ");
