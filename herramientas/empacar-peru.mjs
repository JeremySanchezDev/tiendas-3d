// arte/vivero/peru.py -> vivero/public/recursos/peru.bin y sus medidas. node herramientas/empacar-peru.mjs carpeta_mallas
import fs from "node:fs";
import { leerGlb, empacar } from "./paquete.mjs";
const T = process.argv[2],
  med = Object.assign({}, ...fs.readdirSync(T).filter((f) => f.startsWith("medidas_")).map((f) => JSON.parse(fs.readFileSync(`${T}/${f}`, "utf8"))));
/** Cuánto se mece cada una con el viento. */
const PESO = { lucumo: 0.5, molle: 1.1, maracuya: 0.35, paico: 0.8, heliotropo: 0.7, mastuerzo: 1, nolana: 0.5, aguaymanto: 0.8, sauco: 0.7, muna: 0.8, huacatay: 1, zapatito: 0.9, tarwi: 0.8, cacao: 0.5, camu_camu: 0.7, una_gato: 0.35, achiote: 0.7, heliconia: 0.7, bromelia: 0.25 },
  compas = (x, y, z) => 0.5 + 0.25 * Math.sin(x * 6 + y * 3 + 1.3) + 0.25 * Math.sin(z * 7 - y * 4 + 0.4);
function flexion(m, planta) {
  const n = m.P.length / 3,
    F = new Uint8Array(n * 4),
    y0 = med[planta].maceta;
  for (let i = 0; i < n; i++) {
    const [x, y, z] = m.P.subarray(i * 3, i * 3 + 3),
      h = y - y0;
    if (h <= 0) continue;
    const w = PESO[planta] * Math.min(1, (h / 0.55) ** 1.4 * 0.8 + Math.max(0, Math.hypot(x, z) - 0.04) * 0.9 * Math.min(1, h / 0.05));
    F[i * 4] = Math.round(Math.min(1, w) * 255);
    F[i * 4 + 1] = Math.round(compas(x, y, z) * 255);
  }
  return F;
}
const L = [];
for (const f of fs.readdirSync(T).filter((f) => f.endsWith(".glb")))
  for (const m of leerGlb(`${T}/${f}`)) {
    m.F = flexion(m, f.slice(0, -6));
    m.nombre = `${m.nombre}_${f.at(-5)}`;
    L.push(m);
  }
console.log("peru ", empacar(L, "vivero/public/recursos/peru.bin"));
const M = "vivero/src/datos/medidas.json",
  j = JSON.parse(fs.readFileSync(M, "utf8"));
Object.assign(j.plantas, med);
fs.writeFileSync(M, `${JSON.stringify(j, null, 1)}`);
