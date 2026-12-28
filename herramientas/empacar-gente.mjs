// arte/ -> la gente de la tienda: una malla con esqueleto, gestos de la cara y tres niveles de detalle por persona, y la lista de texturas por comprimir.
// node herramientas/empacar-gente.mjs carpeta_trabajo tienda nombre[=como]…   «como»: el papel que cumple en la web
import fs from "node:fs";
import { MeshoptSimplifier as S } from "meshoptimizer/simplifier";
import { leerGlb, empacar } from "./paquete.mjs";
await S.ready;
const [T, tienda, ...nombres] = process.argv.slice(2),
  R = `${tienda}/public/recursos`,
  J = [];
fs.mkdirSync(`${R}/gente`, { recursive: true });
fs.mkdirSync(`${R}/tex/m`, { recursive: true });

/** Menos triángulos sobre los mismos vértices. Las tiras de pelo van aparte: de lejos basta el pelo pintado en la cabeza. */
const niveles = (m) => (I, viejo) => {
  const n = viejo.length,
    P = new Float32Array(n * 3),
    A = new Float32Array(n * 8);
  for (let j = 0; j < n; j++) {
    const i = viejo[j];
    for (let k = 0; k < 3; k++) {
      P[j * 3 + k] = m.P[i * 3 + k];
      A[j * 8 + k] = m.N[i * 3 + k];
      A[j * 8 + 5 + k] = m.C[i * 4 + k] / 255;
    }
    A[j * 8 + 3] = m.T[i * 2];
    A[j * 8 + 4] = m.T[i * 2 + 1];
  }
  const pesos = [0.02, 0.02, 0.02, 0.45, 0.45, 0.03, 0.03, 0.03],
    tira = (t) => m.V[viejo[I[t]] * 4 + 3] > 0.5,
    cuerpo = [],
    tiras = [];
  for (let t = 0; t < I.length; t += 3) (tira(t) ? tiras : cuerpo).push(I[t], I[t + 1], I[t + 2]);
  const menos = (L, parte, error, op = []) => {
      if (!L.length) return new Uint32Array(0);
      const [q, e] = S.simplifyWithAttributes(
        new Uint32Array(L),
        P,
        3,
        A,
        8,
        pesos,
        null,
        Math.floor((L.length * parte) / 3) * 3,
        error,
        op,
      );
      console.log(
        "   ",
        (L.length / 3) | 0,
        "->",
        (q.length / 3) | 0,
        "error",
        (e * S.getScale(P, 3) * 1000).toFixed(1),
        "mm",
      );
      return q;
    },
    une = (...L) => {
      const r = new Uint32Array(L.reduce((s, x) => s + x.length, 0));
      let o = 0;
      for (const x of L) {
        r.set(x, o);
        o += x.length;
      }
      return r;
    };
  return [une(menos(cuerpo, 0.34, 0.006), menos(tiras, 0.5, 0.004)), menos(cuerpo, 0.11, 0.03, ["Prune"])];
};
for (const x of nombres) {
  const [de, n = de] = x.split("="),
    [m] = leerGlb(`${T}/gente/gente_${de}.glb`);
  m.nombre = n;
  m.F = new Uint8Array(m.V.length);
  for (let i = 0; i < m.V.length; i++) m.F[i] = i % 4 === 3 ? 0 : Math.round(m.V[i] * 127.5 + 127.5);
  const V = m.V;
  m.V = null;
  m.niveles = (I, viejo) => niveles({ ...m, V })(I, viejo);
  console.log(n, empacar([m], `${R}/gente/${n}.bin`));
  for (const [d, k] of [
    ["", 1],
    ["m/", 2],
  ])
    J.push(
      {
        e: `${T}/tex/gente_${de}_albedo.png`,
        s: `${R}/tex/${d}gente_${n}_albedo.ktx2`,
        modo: "finoA",
        lado: 2048 / k,
        rdo: 1.5,
      },
      {
        e: `${T}/tex/gente_${de}_nra.png`,
        s: `${R}/tex/${d}gente_${n}_nra.ktx2`,
        modo: "datos",
        lado: 1024 / k,
        rdo: 1.6,
      },
    );
}
fs.writeFileSync(`${T}/ktx_gente_${tienda}.json`, JSON.stringify(J));
console.log(J.length, "texturas");
