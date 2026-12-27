// Se evalúa en la página: tiempo de tarjeta gráfica de una función de dibujo, en ms. Devuelve [mínimo, mediana]: el mínimo es el fiable si otro programa usa la tarjeta.
window.gpu = async (fn, n = 24) => {
  const gl = et.r.getContext(),
    x = gl.getExtension("EXT_disjoint_timer_query_webgl2");
  if (!x) return "sin cronómetro";
  const v = [],
    Q = [];
  for (let i = 0; i < n; i++) {
    const q = gl.createQuery();
    gl.beginQuery(x.TIME_ELAPSED_EXT, q);
    fn();
    gl.endQuery(x.TIME_ELAPSED_EXT);
    Q.push(q);
    if (i % 3 === 2) {
      gl.flush();
      await new Promise((r) => setTimeout(r, 14));
    }
  }
  for (const q of Q) {
    for (let k = 0; k < 400 && !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE); k++)
      await new Promise((r) => setTimeout(r, 3));
    if (!gl.getParameter(x.GPU_DISJOINT_EXT)) v.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
    gl.deleteQuery(q);
  }
  v.sort((a, b) => a - b);
  return v.length ? [+v[0].toFixed(2), +v[v.length >> 1].toFixed(2)] : null;
};
