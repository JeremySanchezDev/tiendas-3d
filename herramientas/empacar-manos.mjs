// arte/ -> las manos propias, las mismas en las dos tiendas: malla con un hueso por falange y sus dos texturas por comprimir. node herramientas/empacar-manos.mjs carpeta_trabajo
import fs from "node:fs";
import { MeshoptSimplifier as S } from "meshoptimizer/simplifier";
import { leerGlb, empacar } from "./paquete.mjs";
await S.ready;
const T = process.argv[2],
  J = [],
  [m] = leerGlb(`${T}/persona/manos.glb`),
  n = m.P.length / 3,
  A = new Float32Array(n * 5);
for (let i = 0; i < n; i++) A.set([...m.N.subarray(i * 3, i * 3 + 3), m.T[i * 2], m.T[i * 2 + 1]], i * 5);
const [I, e] = S.simplifyWithAttributes(
  new Uint32Array(m.I),
  m.P,
  3,
  A,
  5,
  [0.05, 0.05, 0.05, 0.3, 0.3],
  null,
  Math.floor((m.I.length * 0.45) / 3) * 3,
  0.004,
);
console.log(m.I.length / 3, "->", I.length / 3, "error", (e * S.getScale(m.P, 3) * 1000).toFixed(2), "mm");
Object.assign(m, { nombre: "manos", I, V: null, F: new Uint8Array(n * 4).fill(128) });
for (const t of ["vivero", "zocalo"]) {
  const R = `${t}/public/recursos`;
  console.log(t.padEnd(8), empacar([m], `${R}/manos.bin`));
  for (const [d, k] of [
    ["", 1],
    ["m/", 2],
  ])
    J.push(
      { e: `${T}/tex/manos_albedo.png`, s: `${R}/tex/${d}manos_albedo.ktx2`, modo: "fino", lado: 1024 / k, rdo: 1 },
      { e: `${T}/tex/manos_nra.png`, s: `${R}/tex/${d}manos_nra.ktx2`, modo: "datos", lado: 512 / k, rdo: 1.4 },
    );
}
fs.writeFileSync(`${T}/ktx_manos.json`, JSON.stringify(J));
