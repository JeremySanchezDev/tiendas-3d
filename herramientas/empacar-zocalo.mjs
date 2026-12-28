// arte/ -> zocalo/public/recursos: mallas (.bin) y medidas. node herramientas/empacar-zocalo.mjs carpeta_trabajo
import fs from "node:fs";
import { leerGlb, empacar } from "./paquete.mjs";
const T = process.argv[2],
  S = "zocalo/public/recursos",
  D = "zocalo/src/datos";
fs.mkdirSync(S + "/detalle", { recursive: true });
const leeJson = (f) => JSON.parse(fs.readFileSync(`${T}/${f}`, "utf8"));
/** El cuarto dato de «vida» es cuánto brilla cada vértice (luces de los ventiladores y de la memoria): viaja en flex.z. */
const conLuz = (m) => {
  if (m.V) {
    const n = m.P.length / 3;
    let hay = false;
    m.F = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const l = Math.round(Math.min(1, m.V[i * 4 + 3]) * 255);
      m.F[i * 4 + 2] = l;
      hay ||= l > 0;
    }
    m.V = null;
    if (!hay) m.F = null;
  }
  return m;
};
/** Las aspas de gabinetes y disipadores llevan la luz en el eje y en el borde. */
const luzDeAspas = (m) => {
  const n = m.P.length / 3,
    r = new Float32Array(n),
    lo = [9, 9, 9],
    hi = [-9, -9, -9];
  for (let i = 0; i < n * 3; i++) {
    lo[i % 3] = Math.min(lo[i % 3], m.P[i]);
    hi[i % 3] = Math.max(hi[i % 3], m.P[i]);
  }
  const e = [0, 1, 2].sort((a, b) => hi[a] - lo[a] - hi[b] + lo[b])[0],
    [a, b] = [0, 1, 2].filter((k) => k !== e);
  let R = 0;
  for (let i = 0; i < n; i++) {
    r[i] = Math.hypot(m.P[i * 3 + a], m.P[i * 3 + b]);
    R = Math.max(R, r[i]);
  }
  m.F = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const q = r[i] / R;
    m.F[i * 4 + 2] = Math.round(
      255 * Math.min(1, 0.62 * Math.max(0, 1 - q) ** 1.3 + 0.34 * Math.max(0, (q - 0.86) / 0.14)),
    );
  }
};
const lista = fs.readdirSync(T + "/piezas").filter((f) => /_[12]\.glb$/.test(f));
const unidas = [];
for (const f of lista)
  for (const m of leerGlb(`${T}/piezas/${f}`)) {
    conLuz(m);
    if (!f.startsWith("equipo-") || !m.F) m.F = new Uint8Array((m.P.length / 3) * 4);
    /* en el estante todo está apagado; solo brillan los equipos armados */ m.nombre += f.slice(-6, -4);
    unidas.push(m);
  }
console.log("piezas   ", empacar(unidas, `${S}/piezas.bin`));
let kb = 0,
  n = 0;
for (const f of fs.readdirSync(T + "/piezas").filter((f) => f.endsWith("_0.glb"))) {
  const L = leerGlb(`${T}/piezas/${f}`).map(conLuz);
  if (/^(gabinete|frio)/.test(f)) for (const m of L) if (m.nombre === "rotor") luzDeAspas(m);
  /* segunda UV: la de las texturas de cerca */ {
    const b = fs.readFileSync(`${T}/cerca_z/${f.slice(0, -6)}.uv`),
      uv = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
    let o = 0;
    for (const m of L) {
      const n = (m.P.length / 3) * 2;
      m.T2 = uv.slice(o, o + n);
      o += n;
    }
    if (o !== uv.length) throw new Error(`UV de cerca vieja: ${f}`);
  }
  if (L.some((m) => m.F)) for (const m of L) m.F ??= new Uint8Array((m.P.length / 3) * 4);
  kb += empacar(L, `${S}/detalle/${f.slice(0, -6)}.bin`).kb;
  n++;
}
console.log("detalle  ", n, "productos,", kb, "KB");
console.log("cajas    ", empacar(leerGlb(T + "/tex/cajas.glb"), `${S}/cajas.bin`));
console.log("entorno  ", empacar(leerGlb(T + "/entorno_z/entorno.glb"), `${S}/entorno.bin`));
console.log("carrito  ", empacar(leerGlb(T + "/carrito.glb"), `${S}/carrito.bin`));
const info = leeJson("entorno_z/entorno.json"),
  luz = leeJson("entorno_z/luz.json"),
  son = leeJson("entorno_z/sondas.json"),
  r2 = (x) => Math.round(x * 100) / 100;
// la luz de cada puesto se mide delante de él: en las cajas de atrás ese punto cae dentro de la de delante, así que toman la de su vecina, más apagada
{
  const Q = JSON.parse(fs.readFileSync(`${D}/estantes.json`, "utf8")).puestos,
    claro = (c) => c[1] > 0.2,
    orig = son.puestos.map((c) => [...c]);
  let n = 0;
  son.puestos.forEach((c, i) => {
    if (claro(orig[i])) return;
    let k = -1,
      d = Infinity;
    Q.forEach((q, j) => {
      if (!claro(orig[j]) || q[1] !== "caja" || Math.sign(q[4]) !== Math.sign(Q[i][4])) return;
      const e = Math.hypot(q[2] - Q[i][2], (q[3] - Q[i][3]) * 3, q[4] - Q[i][4]);
      if (e < d) {
        d = e;
        k = j;
      }
    });
    orig[k].forEach((v, h) => (c[h] = v * 0.62));
    n++;
  });
  console.log("cajas de atrás:", n);
}
fs.writeFileSync(
  `${D}/medidas.json`,
  JSON.stringify({
    escalaLuz: +luz.escala.toFixed(4),
    rotulos: info.rotulos,
    lienzo: info.lienzo,
    tapete: info.tapete,
    pantalla: info.pantalla,
    piezas: leeJson("piezas/exhibe.json"),
    equipos: leeJson("piezas/equipos.json"),
  }),
);
fs.writeFileSync(
  `${D}/sondas.json`,
  JSON.stringify({ puestos: son.puestos.map((c) => c.map(r2)), centro: son.centro.map((c) => c.map(r2)) }),
);
console.log("medidas", fs.statSync(`${D}/medidas.json`).size, "sondas", fs.statSync(`${D}/sondas.json`).size);
