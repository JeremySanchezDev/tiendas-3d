// Abre la web en Brave (o Chrome) sin ventana y ejecuta pasos. node probar.mjs url carpeta ANCHOxALTO[@densidad][m] paso...
// pasos: hasta:expr | js:expr | foto:nombre | espera:ms | clic:x,y | mover:x,y | arrastra:x0,y0,x1,y1[,ms] | agarra:x0,y0,x1,y1[,ms] (sin soltar) | suelta:x,y | toca:x,y | desliza:x0,y0,x1,y1,ms (dedo) | sosten:x0,y0,x1,y1,ms (dedo que aguanta) | tecla:Code,ms | texto:... | fps:ms | tam:ANCHOxALTO | rueda:x,y,dy | mono:segundos,semilla (alguien que pulsa cualquier cosa) | traza:1 y trazo:ms (lo mismo, pero todo el navegador: gráfica, dibujo de la página, imágenes) | perfila:1 (empieza a medir el código) | perfil:ms (dice en qué se fue cada tramo ocupado de más de esos ms)
// donde van coordenadas también vale =expr: una expresión de la página que da la lista de números
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
const [url, carpeta, tam, ...pasos] = process.argv.slice(2);
const [, W, H, D, M] = /^(\d+)x(\d+)(?:@([\d.]+))?(m)?$/.exec(tam);
let movil = !!M,
  dens = +(D ?? 1);
fs.mkdirSync(carpeta, { recursive: true });
const programa = [
    "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
  ].find(fs.existsSync),
  perfil = fs.mkdtempSync(path.join(os.tmpdir(), "tiendas-"));
const gpu = process.env.SINGPU
  ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
  : ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"];
if (process.env.SIN3D) gpu.push("--disable-3d-apis");
const nav = spawn(
  programa,
  [
    "--headless",
    "--remote-debugging-port=0",
    "--hide-scrollbars",
    "--no-first-run",
    // sin las tareas propias del navegador: al arrancar sincroniza su perfil y se salta fotogramas que no son de la web
    "--disable-sync",
    "--disable-background-networking",
    "--disable-component-update",
    "--disable-default-apps",
    "--autoplay-policy=no-user-gesture-required",
    "--enable-precise-memory-info",
    ...gpu,
    `--window-size=${W},${H}`,
    `--user-data-dir=${perfil}`,
    "about:blank",
  ],
  { stdio: ["ignore", "ignore", "pipe"] },
);
const cierra = (c) =>
  spawn("taskkill", ["/PID", String(nav.pid), "/T", "/F"], { stdio: "ignore" }).on("exit", () => {
    try {
      fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 4, retryDelay: 150 });
    } catch {}
    process.exit(c);
  });
const tope = setTimeout(
  () => {
    console.log("TIEMPO AGOTADO");
    cierra(1);
  },
  +(process.env.TOPE ?? 75) * 1000,
);
const ws = await new Promise((r) => {
  let b = "";
  nav.stderr.on("data", (d) => {
    b += d;
    const m = /ws:\/\/\S+/.exec(b);
    if (m) r(m[0]);
  });
});
const s = new WebSocket(ws);
await new Promise((r) => (s.onopen = r));
let n = 0,
  sid,
  errores = 0;
const cola = new Map();
let trazo = [],
  alTrazar = null;
const rastro = [];
const tras = () => (rastro.length ? ` | tras ${rastro.join(" > ")}` : "");
s.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.method === "Tracing.dataCollected") {
    trazo.push(...m.params.value);
    return;
  }
  if (m.method === "Tracing.tracingComplete") {
    alTrazar?.();
    return;
  }
  if (m.id) {
    cola.get(m.id)?.(m.result ?? m.error);
    cola.delete(m.id);
    return;
  }
  const p = m.params;
  if (m.method === "Runtime.exceptionThrown") {
    errores++;
    console.log("ERROR", (p.exceptionDetails.exception?.description ?? p.exceptionDetails.text).slice(0, 700) + tras());
  }
  if (m.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(p.type)) {
    if (p.type === "error") errores++;
    console.log(
      p.type.toUpperCase(),
      p.args
        .map((a) => a.value ?? a.description)
        .join(" ")
        .slice(0, 900) + tras(),
    );
  }
  if (m.method === "Network.responseReceived" && p.response.status >= 400) {
    errores++;
    console.log(p.response.status, p.response.url);
  }
  if (m.method === "Network.loadingFailed" && !p.canceled) console.log("FALLO DE RED", p.errorText, p.type);
};
const cdp = (method, params = {}) =>
  new Promise((r) => {
    const id = ++n;
    cola.set(id, r);
    s.send(JSON.stringify({ id, method, params, ...(sid ? { sessionId: sid } : {}) }));
  });
const { targetInfos } = await cdp("Target.getTargets");
sid = (
  await cdp("Target.attachToTarget", { targetId: targetInfos.find((t) => t.type === "page").targetId, flatten: true })
).sessionId;
await cdp("Runtime.enable");
await cdp("Network.enable");
await cdp("Page.enable");
const medida = (w, h) =>
  cdp("Emulation.setDeviceMetricsOverride", {
    width: w,
    height: h,
    deviceScaleFactor: dens,
    mobile: movil,
    screenWidth: w,
    screenHeight: h,
  });
await medida(+W, +H);
if (movil) {
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await cdp("Emulation.setEmitTouchEventsForMouse", { enabled: false });
  await cdp("Emulation.setEmulatedMedia", {
    features: [
      { name: "pointer", value: "coarse" },
      { name: "any-pointer", value: "coarse" },
      { name: "hover", value: "none" },
      { name: "prefers-reduced-motion", value: process.env.QUIETO ? "reduce" : "no-preference" },
    ],
  });
  await cdp("Page.addScriptToEvaluateOnNewDocument", {
    source:
      "const mm=window.matchMedia.bind(window);window.matchMedia=(q)=>/any-pointer: fine/.test(q)?{matches:false,addEventListener(){},removeEventListener(){}}:/pointer: coarse/.test(q)?{matches:true,addEventListener(){},removeEventListener(){}}:mm(q)",
  });
} else
  await cdp("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: process.env.QUIETO ? "reduce" : "no-preference" }],
  });
if (process.env.CPU) await cdp("Emulation.setCPUThrottlingRate", { rate: +process.env.CPU });
/* RED: megabits por segundo */ if (process.env.RED)
  await cdp("Network.emulateNetworkConditions", {
    offline: false,
    latency: 40,
    downloadThroughput: (+process.env.RED * 1e6) / 8,
    uploadThroughput: 1e6,
  });
if (process.env.INICIO) await cdp("Page.addScriptToEvaluateOnNewDocument", { source: process.env.INICIO });
let dicho = "";
const js = async (e) => {
  const r = await cdp("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true, replMode: false });
  if (r?.exceptionDetails) {
    errores++;
    const q = `${e} ${r.exceptionDetails.exception?.description?.slice(0, 80)}`;
    if (q !== dicho) console.log("JS", r.exceptionDetails.exception?.description?.slice(0, 400), "en", e.slice(0, 80));
    dicho = q;
  }
  return r?.result?.value;
};
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const raton = (type, x, y, o = {}) =>
  cdp("Input.dispatchMouseEvent", {
    type,
    x,
    y,
    button: "left",
    buttons: type === "mouseMoved" ? (o.buttons ?? 0) : type === "mouseReleased" ? 0 : 1,
    clickCount: 1,
    ...o,
  });
const dedo = (type, P) => cdp("Input.dispatchTouchEvent", { type, touchPoints: P.map(([x, y], id) => ({ x, y, id })) });
await cdp("Page.navigate", { url });
let pulsado = false;
const haz = async (p) => {
  const i = p.indexOf(":"),
    t = p.slice(0, i),
    b = p.slice(i + 1),
    a = b.startsWith("=") ? (await js(b.slice(1))).join(",") : b,
    q = a.split(",").map(Number);
  if (t === "hasta") {
    let ok = false;
    const lim = Date.now() + +(process.env.HASTA ?? 45000);
    while (Date.now() < lim && !(ok = await js(`!!(${a})`))) await pausa(80);
    if (!ok) {
      errores++;
      console.log("NO SE CUMPLIÓ:", a);
    }
  } else if (t === "js") {
    const r = await js(a);
    if (r !== undefined && r !== null) console.log(typeof r === "string" ? r : JSON.stringify(r));
  } else if (t === "foto") {
    const r = await cdp("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(carpeta, a + ".png"), Buffer.from(r.data, "base64"));
  } else if (t === "espera") await pausa(+a);
  else if (t === "tam") {
    const [w, h] = a.split("x").map(Number);
    await medida(w, h);
    await pausa(250);
  } else if (t === "mover") await raton("mouseMoved", q[0], q[1], { buttons: +pulsado });
  else if (t === "rueda")
    await cdp("Input.dispatchMouseEvent", { type: "mouseWheel", x: q[0], y: q[1], deltaX: 0, deltaY: q[2] });
  else if (t === "clic") {
    await raton("mouseMoved", q[0], q[1]);
    await pausa(60);
    await raton("mousePressed", q[0], q[1]);
    await pausa(40);
    await raton("mouseReleased", q[0], q[1]);
  } else if (t === "suelta") {
    pulsado = false;
    await raton("mouseReleased", q[0], q[1]);
  } else if (t === "arrastra" || t === "agarra") {
    const N = 14,
      ms = q[4] ?? 230;
    await raton("mouseMoved", q[0], q[1]);
    await raton("mousePressed", q[0], q[1]);
    for (let k = 1; k <= N; k++) {
      await raton("mouseMoved", q[0] + ((q[2] - q[0]) * k) / N, q[1] + ((q[3] - q[1]) * k) / N, { buttons: 1 });
      await pausa(ms / N);
    }
    if (t === "arrastra") await raton("mouseReleased", q[2], q[3]);
    else pulsado = true;
  } else if (t === "toca") {
    await dedo("touchStart", [[q[0], q[1]]]);
    await pausa(50);
    await dedo("touchEnd", []);
  } else if (t === "desliza" || t === "sosten") {
    const N = 14,
      ms = q[4] ?? 250,
      corto = t === "sosten" ? 160 : ms;
    await dedo("touchStart", [[q[0], q[1]]]);
    for (let k = 1; k <= N; k++) {
      await dedo("touchMove", [[q[0] + ((q[2] - q[0]) * k) / N, q[1] + ((q[3] - q[1]) * k) / N]]);
      await pausa(corto / N);
    }
    if (t === "sosten") await pausa(ms);
    await dedo("touchEnd", []);
  } else if (t === "tecla") {
    const [c, ms] = a.split(",");
    const k = {
      code: c,
      key:
        {
          ArrowUp: "ArrowUp",
          ArrowDown: "ArrowDown",
          ArrowLeft: "ArrowLeft",
          ArrowRight: "ArrowRight",
          Escape: "Escape",
          Enter: "Enter",
          Tab: "Tab",
          Space: " ",
        }[c] ?? c.replace("Key", "").toLowerCase(),
      windowsVirtualKeyCode:
        { Escape: 27, Enter: 13, Tab: 9, Space: 32, ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39 }[c] ??
        c.charCodeAt(3),
    };
    await cdp("Input.dispatchKeyEvent", {
      type: c === "Enter" ? "keyDown" : "rawKeyDown",
      ...k,
      ...(c === "Enter" ? { text: "\r" } : {}),
    });
    await pausa(+(ms ?? 40));
    await cdp("Input.dispatchKeyEvent", { type: "keyUp", ...k });
  } else if (t === "texto") await cdp("Input.insertText", { text: a });
  else if (t === "mono") {
    // mono:segundos,semilla[,1]: alguien que toca, arrastra y pulsa cualquier cosa; con el 1, nunca Escape
    await js(fs.readFileSync(new URL("./mono.js", import.meta.url), "utf8") + ";null");
    let z = q[1] || 7,
      hechos = 0,
      malos = 0,
      antes = "";
    const r = () => (z = (z * 16807) % 2147483647) / 2147483647,
      fin = Date.now() + q[0] * 1000,
      toque = movil ? "toca" : "clic",
      TAMS = movil
        ? [
            [390, 844],
            [844, 390],
            [320, 640],
            [768, 1024],
          ]
        : [
            [1440, 860],
            [1024, 700],
            [700, 900],
            [1920, 1000],
          ];
    while (Date.now() < fin && malos < 6) {
      const d = r(),
        [w, h] = await js("[innerWidth, innerHeight]"),
        P = () => `${Math.round(8 + r() * (w - 16))},${Math.round(8 + r() * (h - 16))}`;
      let paso,
        dicho = "";
      if (d < 0.42) {
        const B = await js(`monoBoton(${r()})`);
        if (!B) continue;
        paso = `${toque}:${B[0].toFixed(0)},${B[1].toFixed(0)}`;
        dicho = `«${B[2]}»`;
      } else if (d < 0.66) paso = `${toque}:${P()}`;
      else if (d < 0.77) paso = `${movil ? "desliza" : "arrastra"}:${P()},${P()},${Math.round(90 + r() * 300)}`;
      else if (d < 0.88 && !movil)
        paso = `tecla:${["KeyW", "KeyS", "KeyA", "KeyD", "KeyQ", "KeyE", "KeyW"][Math.floor(r() * 7)]},${Math.round(150 + r() * 900)}`;
      else if (d < 0.93)
        paso = movil
          ? `sosten:60,${h - 90},${60 + Math.round(r() * 80 - 40)},${h - 90 - Math.round(r() * 80)},${Math.round(400 + r() * 900)}`
          : `tecla:${q[2] ? "Enter" : "Escape"},40`;
      else if (d < 0.955 && !movil) paso = "tecla:KeyV,40";
      else if (d < 0.975 && !movil) paso = `rueda:${P()},${Math.round(r() * 600 - 300)}`;
      else paso = `tam:${TAMS[Math.floor(r() * TAMS.length)].join("x")}`;
      rastro.push(dicho || paso);
      if (rastro.length > 12) rastro.shift();
      await haz(paso);
      hechos++;
      await pausa(40 + r() * r() * 1100);
      const mal = await js("sano()");
      if (mal && mal !== antes) {
        errores++;
        malos++;
        console.log("MAL:", mal, "| tras", rastro.join(" > "));
      }
      antes = mal;
    }
    console.log(`${hechos} acciones al azar`);
    rastro.length = 0;
    for (let k = 0; k < 5; k++) {
      await haz("tecla:Escape,40");
      await pausa(500);
    }
    await pausa(1200);
    console.log(await js("calma()"));
  } else if (t === "traza") {
    trazo = [];
    await cdp("Tracing.start", {
      transferMode: "ReportEvents",
      traceConfig: {
        recordMode: "recordAsMuchAsPossible",
        includedCategories: process.env.CATEGORIAS?.split(" ") ?? [
          "devtools.timeline",
          "gpu",
          "cc",
          "viz",
          "blink",
          "gpu.angle",
          "disabled-by-default-gpu.service",
          "toplevel",
          "skia",
          "skia.gpu",
          "disabled-by-default-skia",
          "disabled-by-default-skia.gpu",
          "gpu.dawn",
          "disabled-by-default-gpu.dawn",
        ],
      },
    });
  } else if (t === "trazo") {
    const fin = new Promise((r) => (alTrazar = r));
    await cdp("Tracing.end");
    await fin;
    const H = new Map(trazo.filter((e) => e.name === "thread_name").map((e) => [`${e.pid}/${e.tid}`, e.args.name])),
      t0 = trazo.reduce((m, e) => (e.ts && e.ts < m ? e.ts : m), Infinity),
      L = trazo.filter((e) => e.ph === "X" && e.dur >= +a * 1000).sort((x, y) => x.ts - y.ts);
    if (process.env.TRAZA) fs.writeFileSync(process.env.TRAZA, JSON.stringify(trazo)); /* para mirarla entera */
    for (const e of L.slice(0, 60))
      console.log(
        `${((e.ts - t0) / 1000).toFixed(0)} ms  ${(e.dur / 1000).toFixed(0)} ms  ${H.get(`${e.pid}/${e.tid}`) ?? e.tid}  ${e.name}  ${JSON.stringify(e.args ?? {}).slice(0, 170)}`,
      );
  } else if (t === "perfila") {
    await cdp("Profiler.enable");
    await cdp("Profiler.setSamplingInterval", { interval: 250 });
    await cdp("Profiler.start");
  } else if (t === "perfil") {
    const { profile: P } = await cdp("Profiler.stop"),
      N = new Map(P.nodes.map((x) => [x.id, x])),
      padre = new Map();
    for (const x of P.nodes) for (const h of x.children ?? []) padre.set(h, x.id);
    const nombre = (x) =>
      `${x.callFrame.functionName || "(anónima)"} ${x.callFrame.url.split("/").pop().split("?")[0]}:${x.callFrame.lineNumber + 1}`;
    let t0 = 0,
      tr = null;
    const S = [];
    const cierraTramo = () => {
      if (tr && tr.dura >= +a) S.push(tr);
      tr = null;
    };
    P.samples.forEach((id, k) => {
      const dt = P.timeDeltas[k] / 1000;
      t0 += dt;
      const x = N.get(id),
        f = x.callFrame.functionName;
      if (f === "(idle)" || f === "(program)") {
        if (dt > 4 || (tr && t0 - tr.fin > 4)) cierraTramo();
        return;
      }
      tr ??= { ini: t0, dura: 0, fin: t0, inc: new Map(), pro: new Map() };
      tr.dura += dt;
      tr.fin = t0;
      tr.pro.set(nombre(x), (tr.pro.get(nombre(x)) ?? 0) + dt);
      const vistos = new Set();
      for (let y = id; y; y = padre.get(y)) {
        const q = nombre(N.get(y));
        if (!vistos.has(q)) {
          vistos.add(q);
          tr.inc.set(q, (tr.inc.get(q) ?? 0) + dt);
        }
      }
    });
    cierraTramo();
    const top = (m, n) =>
      [...m]
        .filter(([q]) => !q.startsWith("(root)"))
        .sort((x, y) => y[1] - x[1])
        .slice(0, n)
        .map(([q, v]) => `${v.toFixed(0)} ${q}`)
        .join(" | ");
    for (const x of S)
      console.log(
        `tramo en ${x.ini.toFixed(0)} ms, ocupado ${x.dura.toFixed(0)} ms\n   dentro: ${top(x.inc, 14)}\n   propio: ${top(x.pro, 7)}`,
      );
    if (!S.length) console.log("ningún tramo largo");
  } else if (t === "fps")
    console.log(
      "fps",
      await js(
        `new Promise(r=>{const d=[];let u=0;const t0=performance.now();const f=(t)=>{if(u)d.push(t-u);u=t;if(performance.now()-t0<${+a || 2500})requestAnimationFrame(f);else{d.sort((a,b)=>a-b);const m=d.reduce((s,x)=>s+x,0)/d.length;r(Math.round(10000/m)/10+' media, p95 '+d[Math.floor(d.length*.95)].toFixed(1)+' ms, peor '+d.at(-1).toFixed(1)+' ms, >20ms: '+d.filter(x=>x>20).length+'/'+d.length)}};requestAnimationFrame(f)})`,
      ),
    );
};
for (const p of pasos) await haz(p);
clearTimeout(tope);
if (errores) console.log("ERRORES:", errores);
cierra(errores ? 1 : 0);
