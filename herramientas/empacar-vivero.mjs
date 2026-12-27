// arte/ -> vivero/public/recursos: mallas (.bin) y medidas. node herramientas/empacar-vivero.mjs carpeta_trabajo
import fs from "node:fs";
import path from "node:path";
import { leerGlb, empacar } from "./paquete.mjs";
const T = process.argv[2],
  S = "vivero/public/recursos";
fs.mkdirSync(S + "/detalle", { recursive: true });
const med = Object.assign(
  {},
  ...fs
    .readdirSync(T + "/plantas")
    .filter((f) => f.startsWith("medidas_"))
    .map((f) => JSON.parse(fs.readFileSync(`${T}/plantas/${f}`, "utf8"))),
);
for (const [p, r] of [
  ["palmera", 0.1],
  ["platano", 0.07],
])
  if (!med[p]) {
    let al = 0,
      co = 0;
    for (const m of leerGlb(`${T}/plantas/${p}_1.glb`))
      for (let i = 0; i < m.P.length; i += 3) {
        al = Math.max(al, m.P[i + 1]);
        co = Math.max(co, Math.hypot(m.P[i], m.P[i + 2]));
      }
    med[p] = { radio: r, maceta: 0, alto: +al.toFixed(3), bajo: 0, copa: +co.toFixed(3) };
  }
const PESO = {
  monstera: 0.8,
  calathea: 0.8,
  cuna: 1,
  helecho: 1.2,
  zamio: 0.5,
  sansevieria: 0.15,
  potus: 0.7,
  orquidea: 1,
  hortensia: 0.8,
  geranio: 0.8,
  lavanda: 1.1,
  cantuta: 0.9,
  buganvilla: 0.9,
  echeveria: 0,
  sabila: 0.1,
  barril: 0,
  cereus: 0.04,
  romero: 0.6,
  albahaca: 0.9,
  hierbabuena: 0.9,
  potus_colgante: 1.2,
  palmera: 0.9,
  platano: 0.7,
  fitonia: 0.5,
  algodon: 0.7,
  totora: 0.5,
  papa: 0.6,
  maiz: 0.75,
  quinua: 0.7,
  aji: 0.7,
};
/** El compás con que se mece cada punto cambia poco a poco de un sitio a otro: así una flor nunca se despega de su tallo. */
const compas = (x, y, z) => 0.5 + 0.25 * Math.sin(x * 6 + y * 3 + 1.3) + 0.25 * Math.sin(z * 7 - y * 4 + 0.4);
function flexion(m, planta) {
  const p = PESO[planta] ?? 0,
    n = m.P.length / 3,
    F = new Uint8Array(n * 4);
  if (!p) return F;
  const y0 = med[planta].maceta || 0;
  for (let i = 0; i < n; i++) {
    const [x, y, z] = m.P.subarray(i * 3, i * 3 + 3),
      r = Math.hypot(x, z),
      h = planta === "potus_colgante" ? Math.abs(y - y0) : y - y0;
    if (h <= 0 && planta !== "potus_colgante") continue;
    const w = p * Math.min(1, (h / 0.55) ** 1.4 * 0.8 + Math.max(0, r - 0.04) * 0.9 * Math.min(1, h / 0.05));
    F[i * 4] = Math.round(Math.min(1, w) * 255);
    F[i * 4 + 1] = Math.round(compas(x, y, z) * 255);
  }
  return F;
}
/** De qué cuelga cada hoja (arte/vivero/esqueleto.py), solo en los modelos de cerca: con eso la ficha la deja caer de sed o la endereza. */
const forma = {};
function esqueleto(m, planta) {
  const r = `${T}/esqueleto/${planta}`;
  if (!fs.existsSync(r + ".json")) return;
  const j = JSON.parse(fs.readFileSync(r + ".json", "utf8")),
    b = fs.readFileSync(r + ".bin"),
    [o, n] = j.mallas[m.nombre];
  if (n !== m.P.length / 3)
    throw new Error(`${m.nombre}: el esqueleto tiene ${n} vértices y la malla ${m.P.length / 3}`);
  m.V = new Float32Array(b.buffer.slice(b.byteOffset + o, b.byteOffset + o + n * 16));
  const F = b.subarray(o + n * 16, o + n * 18);
  for (let i = 0; i < n; i++) {
    m.F[i * 4 + 2] = F[i * 2];
    m.F[i * 4 + 3] = F[i * 2 + 1];
  }
  forma[planta] = { forma: j.forma, partes: j.partes };
}
const lista = fs
  .readdirSync(T + "/plantas")
  .filter((f) => f.endsWith(".glb"))
  .map((f) => f.slice(0, -4));
const cerca = [],
  porPlanta = {},
  vivas = [];
for (const f of lista) {
  if (f.endsWith("_vivo")) {
    const pl = f.slice(0, -5);
    for (const m of leerGlb(`${T}/plantas/${f}.glb`)) {
      m.F = flexion(m, pl);
      vivas.push(m);
    }
    continue;
  }
  const d = +f.at(-1),
    pl = f.slice(0, -2);
  if (d === 0 && !fs.existsSync(`${T}/cerca/${pl}.glb`)) continue;
  for (const m of leerGlb(d === 0 ? `${T}/cerca/${pl}.glb` : `${T}/plantas/${f}.glb`)) {
    m.F = flexion(m, pl);
    if (d === 0) {
      esqueleto(m, pl);
      (porPlanta[pl] ??= []).push(m);
    } else {
      m.nombre = `${m.nombre}_${d}`;
      cerca.push(m);
    }
  }
}
console.log("plantas  ", empacar(cerca, `${S}/plantas.bin`));
console.log("huerto   ", empacar(vivas, `${S}/huerto.bin`));
const DECO = new Set([
  "palmera",
  "totora",
  "caballito",
  "tinaja",
  "tela_kene",
  "platano",
  "potus_colgante",
  "maceta_vivero",
  "papa",
  "maiz",
  "quinua",
  "aji",
  "torito",
  "clarin",
  "maceta_chulucanas",
  "chaquitaclla",
  "palita",
  "papa_cosecha",
  "mazorca",
  "aji_cosecha",
  "panoja",
  "canasta_vacia",
]);
let tot = 0;
for (const [pl, ms] of Object.entries(porPlanta)) if (!DECO.has(pl)) tot += empacar(ms, `${S}/detalle/${pl}.bin`).kb;
console.log("detalle  ", tot, "KB en total");
fs.writeFileSync("vivero/src/datos/esqueleto.json", JSON.stringify(forma));
console.log("esqueleto", Object.keys(forma).length);
if (fs.existsSync(T + "/entorno/entorno.glb"))
  console.log("entorno  ", empacar(leerGlb(T + "/entorno/entorno.glb"), `${S}/entorno.bin`));
const luz = JSON.parse(fs.readFileSync(T + "/entorno/luz.json", "utf8")),
  info = JSON.parse(fs.readFileSync(T + "/entorno/entorno.json", "utf8"));
fs.writeFileSync(
  "vivero/src/datos/medidas.json",
  JSON.stringify(
    { escalaLuz: +luz.escala.toFixed(4), rotulos: info.rotulos, plantado: info.plantado, plantas: med },
    null,
    1,
  ),
);
console.log("medidas", Object.keys(med).length);
if (fs.existsSync(T + "/carretilla.glb"))
  console.log("carretilla", empacar(leerGlb(T + "/carretilla.glb"), `${S}/carretilla.bin`));
