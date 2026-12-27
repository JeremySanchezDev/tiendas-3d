// Busca caras del revés: mira cada malla desde todos lados y cuenta por dónde se vería a través.
// node herramientas/reves.mjs modelo.glb… [--todo] [--foto=carpeta]   (en la foto, lo que está del revés sale en rojo)
// La tarjeta gráfica no dibuja una cara vista por detrás: si es lo primero que hay delante de los ojos, ahí queda un agujero.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { leerGlb } from "./paquete.mjs";
const LADO = 420,
  ALTURAS = [-25, 12, 40, 78],
  VUELTA = 8,
  todo = process.argv.includes("--todo"),
  carpeta = process.argv.find((a) => a.startsWith("--foto="))?.slice(7);
const resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  uno = (a) => {
    const l = Math.hypot(...a);
    return a.map((q) => q / l);
  };
/** Cuántos píxeles se ven de frente y cuántos de espaldas, y los triángulos que más pecan. */
export function mirar({ P, I }, foto) {
  const lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < P.length; i++) {
    lo[i % 3] = Math.min(lo[i % 3], P[i]);
    hi[i % 3] = Math.max(hi[i % 3], P[i]);
  }
  const C = lo.map((l, a) => (l + hi[a]) / 2),
    R = Math.hypot(...resta(hi, lo)) / 2,
    n = P.length / 3,
    X = new Float32Array(n),
    Y = new Float32Array(n),
    Q = new Float32Array(n),
    Z = new Float32Array(LADO * LADO),
    D = new Int32Array(LADO * LADO),
    peca = new Map();
  let bien = 0,
    mal = 0,
    v = 0;
  for (const h of ALTURAS)
    for (let g = 0; g < VUELTA; g++) {
      const e = (h * Math.PI) / 180,
        a = ((g + (h % 2) * 0.5 + 0.13) * 2 * Math.PI) / VUELTA,
        O = [0, 1, 2].map((k) => C[k] + R * 3 * [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)][k]),
        f = uno(resta(C, O)),
        r = uno(cruz(f, [0, 1, 0])),
        u = cruz(r, f),
        F = (LADO / 2) * 2.75;
      for (let i = 0; i < n; i++) {
        const d = [P[i * 3] - O[0], P[i * 3 + 1] - O[1], P[i * 3 + 2] - O[2]],
          z = punto(d, f);
        X[i] = LADO / 2 + (punto(d, r) / z) * F;
        Y[i] = LADO / 2 - (punto(d, u) / z) * F;
        Q[i] = 1 / z;
      }
      Z.fill(0);
      D.fill(0);
      for (let k = 0; k < I.length; k += 3) {
        const [i, j, l] = [I[k], I[k + 1], I[k + 2]],
          ar = (X[j] - X[i]) * (Y[l] - Y[i]) - (X[l] - X[i]) * (Y[j] - Y[i]);
        if (Math.abs(ar) < 1e-6) continue;
        const x0 = Math.max(0, Math.floor(Math.min(X[i], X[j], X[l]))),
          x1 = Math.min(LADO - 1, Math.ceil(Math.max(X[i], X[j], X[l]))),
          y0 = Math.max(0, Math.floor(Math.min(Y[i], Y[j], Y[l]))),
          y1 = Math.min(LADO - 1, Math.ceil(Math.max(Y[i], Y[j], Y[l])));
        for (let y = y0; y <= y1; y++)
          for (let x = x0; x <= x1; x++) {
            const p = x + 0.5,
              q = y + 0.5,
              A = ((X[j] - p) * (Y[l] - q) - (X[l] - p) * (Y[j] - q)) / ar,
              B = ((X[l] - p) * (Y[i] - q) - (X[i] - p) * (Y[l] - q)) / ar,
              c = 1 - A - B;
            if (A < 0 || B < 0 || c < 0) continue;
            const z = A * Q[i] + B * Q[j] + c * Q[l],
              s = y * LADO + x;
            // a igual distancia manda la de frente: dos hojas pegadas espalda con espalda no son un agujero
            if (z > Z[s] * 1.00002 || (ar < 0 && z > Z[s] * 0.99998)) {
              Z[s] = z;
              D[s] = ar < 0 ? k + 3 : -(k + 3);
            }
          }
      }
      if (foto) {
        const { datos, ancho } = foto,
          X0 = (v % VUELTA) * LADO,
          Y0 = Math.floor(v / VUELTA) * LADO;
        for (let s = 0; s < D.length; s++) {
          const d = D[s],
            o = ((Y0 + Math.floor(s / LADO)) * ancho + X0 + (s % LADO)) * 3;
          if (!d) continue;
          const k = Math.abs(d) - 3,
            [a0, a1, a2] = [0, 1, 2].map((q) => [0, 1, 2].map((c) => P[I[k + q] * 3 + c])),
            luz = 70 + 150 * Math.abs(punto(uno(cruz(resta(a1, a0), resta(a2, a0))), f));
          datos[o] = d > 0 ? luz : 255;
          datos[o + 1] = d > 0 ? luz : 20;
          datos[o + 2] = d > 0 ? luz : 20;
        }
        v++;
      }
      for (const d of D)
        if (d > 0) bien++;
        else if (d < 0) {
          mal++;
          peca.set(-d - 3, (peca.get(-d - 3) ?? 0) + 1);
        }
    }
  return { bien, mal, peca: [...peca].sort((a, b) => b[1] - a[1]) };
}
if (process.argv[1]?.endsWith("reves.mjs"))
  for (const f of process.argv
    .slice(2)
    .filter((a) => !a.startsWith("--"))
    .flatMap((a) =>
      fs.statSync(a).isDirectory()
        ? fs
            .readdirSync(a)
            .filter((q) => q.endsWith(".glb"))
            .map((q) => path.join(a, q))
        : [a],
    ))
    for (const m of leerGlb(f)) {
      const foto = carpeta && {
          ancho: LADO * VUELTA,
          datos: Buffer.alloc(LADO * VUELTA * LADO * ALTURAS.length * 3, 30),
        },
        { bien, mal, peca } = mirar(m, foto),
        p = (mal / (bien + mal || 1)) * 100;
      if (!todo && p < 0.3) continue;
      if (foto) {
        fs.mkdirSync(carpeta, { recursive: true });
        await sharp(foto.datos, { raw: { width: foto.ancho, height: LADO * ALTURAS.length, channels: 3 } })
          .png()
          .toFile(`${carpeta}/${path.basename(f, ".glb")}_${m.nombre}.png`);
      }
      const v = (i) => [0, 1, 2].map((a) => m.P[m.I[i] * 3 + a].toFixed(3)).join(" ");
      console.log(
        `${path.basename(f)} ${m.nombre}`.padEnd(48),
        `${p.toFixed(2)} % del revés`,
        p >= 0.3
          ? `  p. ej. cerca de ${peca
              .slice(0, 3)
              .map(([k]) => `(${v(k)})`)
              .join(" ")}`
          : "",
      );
    }
