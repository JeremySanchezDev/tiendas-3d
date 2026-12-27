// Para probar.mjs: apunta cada fotograma que se demora y qué cambió en la tarjeta en ese momento. Leer con `js:tirones()`.
(() => {
  const e = window.mundo().etapa,
    i = e.r.info,
    L = [];
  let u = 0,
    a = [i.programs.length, i.memory.textures, i.memory.geometries],
    m0 = performance.memory?.usedJSHeapSize ?? 0;
  const t0 = performance.now();
  const f = (t) => {
    const b = [i.programs.length, i.memory.textures, i.memory.geometries],
      m = performance.memory?.usedJSHeapSize ?? 0;
    if (u && t - u > 21)
      L.push(
        `${Math.round(t - t0)}ms: ${Math.round(t - u)} ms prog+${b[0] - a[0]} tex+${b[1] - a[1]} geo+${b[2] - a[2]} mem${((m - m0) / 1048576).toFixed(1)} cpu ${window.mundo().bucle?.cpu?.toFixed?.(1) ?? ""}`,
      );
    u = t;
    a = b;
    m0 = m;
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
  const G = [];
  try {
    new PerformanceObserver((l) => {
      for (const x of l.getEntries())
        G.push(
          `LoAF ${Math.round(x.startTime - t0)}ms dura ${Math.round(x.duration)} ${x.scripts.map((s) => `${s.invoker}:${s.sourceFunctionName || s.sourceURL.split("/").pop()} ${Math.round(s.duration)}`).join(" | ")}`,
        );
    }).observe({ type: "long-animation-frame", buffered: false });
  } catch {
    /* sin LoAF */
  }
  window.tirones = () => {
    const r = [...L, ...G].join("\n") || "sin tirones";
    L.length = 0;
    G.length = 0;
    return r;
  };
})();
