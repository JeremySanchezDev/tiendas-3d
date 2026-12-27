// Dónde se ve en pantalla una pieza de la mesa o su hueco: donde("cpu"), hueco("cpu"). Para arrastrar con probar.mjs: arrastra:=[...donde("cpu"),...hueco("cpu"),500]
(async () => {
  const { lugar } = await import("/src/mesa/armado.ts"),
    mesa = () => window.mundo().mesa,
    sitio = (v) => {
      const e = window.mundo().etapa,
        p = v.clone().project(e.camara);
      return [Math.round(((p.x + 1) / 2) * e.ancho), Math.round(((1 - p.y) / 2) * e.alto)];
    };
  const pieza = (c) => [...mesa().objs.values()].find((o) => o.clave === c || o.cat === c || o.id === c);
  window.donde = (c, i = 0) => {
    const o = pieza(c),
      k = o.cuerpos[i];
    k.g.updateWorldMatrix(true, false);
    const v = k.caja.getCenter(k.g.position.clone());
    return sitio(v.applyMatrix4(k.g.matrixWorld));
  };
  window.hueco = (c, i = 0) => {
    const m = mesa(),
      o = pieza(c),
      d = m.destinos(o, lugar(m.a, o.clave))[i],
      k = o.cuerpos[i];
    d.padre.updateWorldMatrix(true, false);
    const v = k.caja.getCenter(k.g.position.clone()).applyQuaternion(d.s.q).add(d.s.p);
    return sitio(v.applyMatrix4(d.padre.matrixWorld));
  };
})();
