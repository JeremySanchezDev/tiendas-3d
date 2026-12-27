// Texturas de cerca: PNG -> AVIF, y la versión ligera, a la mitad, en AVIF y en WebP (para los navegadores que aún no leen AVIF).
// node herramientas/cerca.mjs carpeta_png vivero/public/recursos/cerca
// El alfa de estas imágenes no es transparencia (es el paso de luz y la oclusión): se guarda aparte, en gris, dentro de la misma imagen, debajo del color.
import sharp from "sharp";
import fs from "node:fs";
const [de, a] = process.argv.slice(2);
fs.mkdirSync(a + "/m", { recursive: true });
let tot = 0,
  totM = 0;
const { puestos } = JSON.parse(fs.readFileSync(a.replace(/public.*/, "src/datos/plano.json"), "utf8")),
  VENTA = puestos && new Set(puestos.map((p) => p.producto)); // los adornos no se ven de cerca
const T = fs
  .readdirSync(de)
  .filter((f) => f.endsWith(".png") && (!VENTA || VENTA.has(f.replace(/_(albedo|nra)\.png$/, ""))));
async function una(f) {
  const { data, info } = await sharp(`${de}/${f}`).raw().toBuffer({ resolveWithObject: true }),
    L = info.width,
    K = info.height,
    n = L * K,
    rgb = Buffer.alloc(n * 3),
    al = Buffer.alloc(n);
  for (let i = 0; i < n; i++) {
    rgb[i * 3] = data[i * 4];
    rgb[i * 3 + 1] = data[i * 4 + 1];
    rgb[i * 3 + 2] = data[i * 4 + 2];
    al[i] = data[i * 4 + 3];
  }
  const nra = f.includes("_nra");
  for (const [lado, otro, dir] of [
    [L, K, ""],
    [L / 2, K / 2, "/m"],
  ]) {
    const arriba = await sharp(rgb, { raw: { width: L, height: K, channels: 3 } })
        .resize(lado, otro, { kernel: "lanczos3" })
        .raw()
        .toBuffer(),
      abajo = await sharp(al, { raw: { width: L, height: K, channels: 1 } })
        .resize(lado, otro, { kernel: "lanczos3" })
        .toColourspace("b-w")
        .raw()
        .toBuffer(),
      M = lado * otro,
      t = Buffer.alloc(M * 6);
    arriba.copy(t);
    for (let i = 0; i < M; i++) t[M * 3 + i * 3] = t[M * 3 + i * 3 + 1] = t[M * 3 + i * 3 + 2] = abajo[i];
    const s = sharp(t, { raw: { width: lado, height: otro * 2, channels: 3 } }),
      r = await s
        .clone()
        .avif({ quality: nra ? 62 : 66, chromaSubsampling: "4:4:4", effort: 4 })
        .toFile(`${a}${dir}/${f.replace(".png", ".avif")}`);
    if (dir) {
      totM += r.size;
      await s
        .webp({ quality: nra ? 88 : 86, smartSubsample: true, effort: 5 })
        .toFile(`${a}${dir}/${f.replace(".png", ".webp")}`);
    } else tot += r.size;
  }
}
const cola = [...T];
await Promise.all(
  Array.from({ length: +(process.env.PROCESOS || 3) }, async () => {
    for (let f; (f = cola.shift());) await una(f);
  }),
);
console.log(
  T.length,
  "imágenes:",
  (tot / 1024 / T.length).toFixed(0),
  "KB de media,",
  (totM / 1024 / T.length).toFixed(0),
  "KB la ligera",
);
