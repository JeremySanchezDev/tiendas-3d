// arte/ -> la persona de cada tienda: malla con esqueleto (.bin) y lista de texturas por comprimir. node herramientas/empacar-persona.mjs carpeta_trabajo
import fs from "node:fs";
import { leerGlb, empacar } from "./paquete.mjs";
const T = process.argv[2],
  J = [];
for (const [tienda, nombre] of [
  ["vivero", "persona_vivero"],
  ["zocalo", "persona_zocalo"],
]) {
  if (!fs.existsSync(`${T}/persona/${nombre}.glb`)) continue; // solo la que se volvió a hornear
  const S = `${tienda}/public/recursos`;
  fs.mkdirSync(`${S}/tex/m`, { recursive: true });
  const [m] = leerGlb(`${T}/persona/${nombre}.glb`);
  m.nombre = "persona";
  console.log(tienda.padEnd(8), empacar([m], `${S}/persona.bin`));
}
// cada tienda viste distinto a la persona, así que cada una lleva sus texturas
const t = (n, modo, lado, op = {}) => {
  for (const [tienda, z] of [
    ["vivero", ""],
    ["zocalo", "_z"],
  ].filter(([, z]) => fs.existsSync(`${T}/tex/persona${z}_albedo.png`)))
    for (const [m, k] of [
      ["", 1],
      ["m/", 2],
    ])
      J.push({
        e: `${T}/tex/persona${z}_${n}.png`,
        s: `${tienda}/public/recursos/tex/${m}persona_${n}.ktx2`,
        modo,
        lado: lado / k,
        ...op,
      });
};
t("albedo", "fino", 2048, { rdo: 1 });
t("nra", "datos", 1024, { rdo: 1.4 });
fs.writeFileSync(`${T}/ktx_persona.json`, JSON.stringify(J));
console.log(J.length, "texturas");
