// arte/ -> vivero/public/recursos/chacra.bin: lo que solo hace falta en la chacra. node herramientas/empacar-chacra.mjs carpeta_mallas
import fs from "node:fs";
import { leerGlb, empacar } from "./paquete.mjs";
const T = process.argv[2],
  med = Object.assign(
    {},
    ...fs
      .readdirSync(T)
      .filter((f) => f.startsWith("medidas_"))
      .map((f) => JSON.parse(fs.readFileSync(`${T}/${f}`, "utf8"))),
  );
/** Cuánto se mece cada cosa con el viento. */
const PESO = { camote: 0.6, olluco: 0.6, yuca: 0.8, pina: 0.12, hierba: 0.9, amancae: 0.8, arbol: 0.5 },
  compas = (x, y, z) => 0.5 + 0.25 * Math.sin(x * 6 + y * 3 + 1.3) + 0.25 * Math.sin(z * 7 - y * 4 + 0.4);
function flexion(m, planta) {
  const p = PESO[planta] ?? 0,
    n = m.P.length / 3,
    F = new Uint8Array(n * 4);
  if (!p) return F;
  for (let i = 0; i < n; i++) {
    const [x, y, z] = m.P.subarray(i * 3, i * 3 + 3);
    if (y <= 0) continue;
    const w =
      p * Math.min(1, (y / 0.55) ** 1.4 * 0.8 + Math.max(0, Math.hypot(x, z) - 0.04) * 0.9 * Math.min(1, y / 0.05));
    F[i * 4] = Math.round(Math.min(1, w) * 255);
    F[i * 4 + 1] = Math.round(compas(x, y, z) * 255);
  }
  return F;
}
const quietas = [],
  vivas = [];
for (const f of fs.readdirSync(T).filter((f) => f.endsWith(".glb"))) {
  const viva = f.endsWith("_vivo.glb"),
    d = +f.at(-5),
    planta = viva ? f.slice(0, -9) : f.slice(0, -6);
  if (!viva && d === 0) continue; // el detalle mayor es solo para los retratos
  for (const m of leerGlb(`${T}/${f}`)) {
    m.F = flexion(m, planta);
    if (viva) vivas.push(m);
    else {
      m.nombre = `${m.nombre}_${d}`;
      quietas.push(m);
    }
  }
}
console.log("chacra  ", empacar(quietas, "vivero/public/recursos/chacra.bin"));
console.log("siembra ", empacar(vivas, "vivero/public/recursos/siembra.bin"));
const M = "vivero/src/datos/medidas.json",
  j = JSON.parse(fs.readFileSync(M, "utf8"));
for (const [k, v] of Object.entries(med)) if (/^canasta_|^(camote|olluco|yuca|pina)$/.test(k)) j.plantas[k] = v;
fs.writeFileSync(M, `${JSON.stringify(j, null, 1)}`);
