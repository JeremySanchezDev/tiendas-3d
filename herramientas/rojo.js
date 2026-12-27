// Pinta de rojo lo que se ve por detrás y en la tienda sería un agujero. En la página, con window.mundo (desarrollo o modo prueba): rojo(), y pasear.
window.rojo = () => {
  const M = new Set(),
    m = window.mundo();
  for (const e of [m.etapa.escena, m.vitrina?.escena])
    e?.traverse((o) => {
      for (const x of [o.material].flat()) if (x?.isMeshStandardMaterial && x.side === 0) M.add(x);
    });
  for (const x of M) {
    const antes = x.onBeforeCompile,
      clave = x.customProgramCacheKey.call(x);
    x.side = 2;
    x.onBeforeCompile = (s, r) => {
      antes.call(x, s, r);
      s.fragmentShader = s.fragmentShader.replace(
        /\}\s*$/,
        // un pelo más atrás: si la cara y su revés están en el mismo sitio, manda la cara
        "gl_FragDepth = gl_FragCoord.z; if ( ! gl_FrontFacing ) { gl_FragDepth += 1.5e-5; gl_FragColor = vec4( 1., 0., 0., 1. ); } }",
      );
    };
    x.customProgramCacheKey = () => `${clave}rojo${antes.toString().length}${x.uuid}`;
    x.needsUpdate = true;
  }
  return M.size;
};
/** Recorre la sala en silencio, mirando a todos lados, y dice dónde quedan agujeros: { lugar: píxeles }. Antes, rojo(). */
window.rojoVuelta = async (X, Z, { alto = 1.62, cabeceos = [-0.75, -0.3, 0.12], rumbos = 8 } = {}) => {
  const m = window.mundo(),
    { r, escena, camara } = m.etapa,
    W = 480,
    H = 300,
    c = camara.clone(),
    T = m.sombraViva?.rt?.constructor ?? r.getRenderTarget()?.constructor,
    rt = new T(W, H),
    px = new Uint8Array(W * H * 4),
    V = c.position.constructor,
    S = {},
    libre = (x, z) => m.suelo?.libre?.(x, z) ?? m.suelo?.despejado?.({ x, z }, { x, z }) ?? true;
  c.aspect = W / H;
  c.fov = 70;
  c.updateProjectionMatrix();
  let n = 0;
  m.moviles.visible = false; // el carro y quien pasea se miran aparte
  for (const x of X)
    for (const z of Z) {
      if (!libre(x, z)) continue;
      for (const cab of cabeceos)
        for (let g = 0; g < rumbos; g++) {
          const a = (g / rumbos) * Math.PI * 2;
          c.position.set(x, alto, z);
          c.rotation.set(cab, a, 0, "YXZ");
          c.updateMatrixWorld();
          r.setRenderTarget(rt);
          r.render(escena, c);
          r.readRenderTargetPixels(rt, 0, 0, W, H, px);
          n++;
          const vistos = new Map();
          for (let i = 0; i < W * H; i++)
            if (px[i * 4] > 250 && px[i * 4 + 1] < 4 && px[i * 4 + 2] < 4) {
              const k = `${Math.floor((i % W) / 24)},${Math.floor(i / W / 24)}`,
                v = vistos.get(k) ?? { n: 0, i };
              v.n++;
              vistos.set(k, v);
            }
          for (const { n: cuantos, i } of vistos.values()) {
            if (cuantos < 3) continue;
            const d = new V((((i % W) + 0.5) / W) * 2 - 1, ((Math.floor(i / W) + 0.5) / H) * 2 - 1, 0.5)
              .unproject(c)
              .sub(c.position)
              .normalize();
            const k = window.rojoPieza(m, c.position, d) ?? window.rojoQuien(escena, c.position, d);
            S[k] = (S[k] ?? 0) + cuantos;
          }
        }
      await new Promise((f) => setTimeout(f));
    }
  m.moviles.visible = true;
  r.setRenderTarget(null);
  rt.dispose();
  return {
    miradas: n,
    agujeros: Object.entries(S)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 60),
  };
};
/** Qué producto (o planta) enseña ahí su revés: nombre de la malla, lugar y dónde cae en su propio espacio. */
window.rojoPieza = (m, o, d) => {
  const V = o.constructor,
    M4 = m.etapa.camara.matrixWorld.constructor;
  let mejor = null;
  for (const lote of [m.taller?.piezas, m.taller?.cajas, m.inv?.lote]) {
    if (!lote) continue;
    const nombres = new Map([...lote.geos].map(([n, id]) => [id, n])),
      P = lote.malla.geometry.attributes.position,
      I = lote.malla.geometry.index;
    lote.piezas.forEach((q, i) => {
      if (!q.visible) return;
      const h = new V(q.x, q.y, q.z).sub(o),
        l = h.dot(d);
      if (h.lengthSq() - l * l > q.radio * q.radio) return;
      const w = new M4();
      lote.malla.getMatrixAt(i, w);
      const inv = w.clone().invert(),
        lo = o.clone().applyMatrix4(inv),
        ld = d.clone().transformDirection(inv),
        esc = new V().setFromMatrixScale(w).x,
        id = lote.malla.getGeometryIdAt(i),
        { start, count } = lote.malla.getGeometryRangeAt(id);
      const A = [new V(), new V(), new V()],
        e1 = new V(),
        e2 = new V(),
        pv = new V(),
        tv = new V(),
        qv = new V();
      for (let k = start; k < start + count; k += 3) {
        for (let j = 0; j < 3; j++) A[j].fromBufferAttribute(P, I.getX(k + j));
        e1.subVectors(A[1], A[0]);
        e2.subVectors(A[2], A[0]);
        pv.crossVectors(ld, e2);
        const det = e1.dot(pv);
        if (Math.abs(det) < 1e-14) continue;
        tv.subVectors(lo, A[0]);
        const u = tv.dot(pv) / det;
        if (u < 0 || u > 1) continue;
        qv.crossVectors(tv, e1);
        const v = ld.dot(qv) / det;
        if (v < 0 || u + v > 1) continue;
        const t = (e2.dot(qv) / det) * esc;
        if (t > 0.05 && t < (mejor?.t ?? 1e9)) {
          const p = lo.clone().addScaledVector(ld, t / esc);
          mejor = { t, reves: det < 0, n: nombres.get(id), i, p: p.toArray().map((x) => x.toFixed(3)) };
        }
      }
    });
  }
  return mejor?.reves ? `${mejor.n} #${mejor.i} | en ${mejor.p.join(" ")}` : null;
};
/** Qué hay delante en esa dirección: nombre y lugar, redondeado. Recorre los triángulos a mano: solo hace falta de vez en cuando. */
window.rojoQuien = (escena, o, d) => {
  let t0 = 1e9,
    quien = "?";
  const V = o.constructor,
    a = new V(),
    b = new V(),
    c = new V(),
    p = new V();
  escena.traverseVisible((q) => {
    if (!q.isMesh || q.isBatchedMesh || q.isInstancedMesh || q.isSkinnedMesh) return;
    const g = q.geometry,
      P = g.attributes.position,
      I = g.index;
    if (!P || !I) return;
    const fin = Math.min(I.count, g.drawRange.start + g.drawRange.count);
    for (let k = g.drawRange.start; k < fin; k += 3) {
      a.fromBufferAttribute(P, I.getX(k)).applyMatrix4(q.matrixWorld);
      b.fromBufferAttribute(P, I.getX(k + 1)).applyMatrix4(q.matrixWorld);
      c.fromBufferAttribute(P, I.getX(k + 2)).applyMatrix4(q.matrixWorld);
      const e1x = b.x - a.x,
        e1y = b.y - a.y,
        e1z = b.z - a.z,
        e2x = c.x - a.x,
        e2y = c.y - a.y,
        e2z = c.z - a.z,
        px = d.y * e2z - d.z * e2y,
        py = d.z * e2x - d.x * e2z,
        pz = d.x * e2y - d.y * e2x,
        det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-12) continue;
      const sx = o.x - a.x,
        sy = o.y - a.y,
        sz = o.z - a.z,
        u = (sx * px + sy * py + sz * pz) / det;
      if (u < 0 || u > 1) continue;
      const qx = sy * e1z - sz * e1y,
        qy = sz * e1x - sx * e1z,
        qz = sx * e1y - sy * e1x,
        w = (d.x * qx + d.y * qy + d.z * qz) / det;
      if (w < 0 || u + w > 1) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) / det;
      if (t > 0.05 && t < t0) {
        t0 = t;
        p.copy(o).addScaledVector(d, t);
        const l = Math.hypot(e1y * e2z - e1z * e2y, e1z * e2x - e1x * e2z, e1x * e2y - e1y * e2x),
          N = [e1y * e2z - e1z * e2y, e1z * e2x - e1x * e2z, e1x * e2y - e1y * e2x].map(
            (v) => Math.round((v / l) * 4) / 4 + 0,
          ),
          junto = (f) => [0, 1, 2].map((i) => f(...[a, b, c].map((v) => v.toArray()[i])).toFixed(2)).join(" ");
        quien = `${q.name || q.parent?.name || q.material?.name || "malla"} | mira a ${N.join(",")} | ${junto(Math.min)} → ${junto(Math.max)}`;
      }
    }
  });
  return quien;
};
