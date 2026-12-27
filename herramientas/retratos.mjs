// Convierte los retratos de Blender (PNG con transparencia) en WebP ligeros para el catálogo. node retratos.mjs carpeta_png carpeta_webp ancho [hoja.png]
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
const [entra, sale, ancho = "320", hoja] = process.argv.slice(2);
fs.mkdirSync(sale, { recursive: true });
const L = fs.readdirSync(entra).filter((f) => f.endsWith(".png") && !f.startsWith("_"));
let suma = 0;
/** La sombra se desvanece antes del borde: si no, el corte dibuja un rectángulo dentro de la tarjeta. La planta no se toca. */
async function lee(f) {
  const {
    data: D,
    info: { width: W, height: H },
  } = await sharp(path.join(entra, f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const s = (x) => {
    x = Math.min(1, Math.max(0, x));
    return x * x * (3 - 2 * x);
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4,
        a = D[i + 3];
      if (a && a < 255 && Math.max(D[i], D[i + 1], D[i + 2]) < 12)
        D[i + 3] = Math.round(
          a * s(Math.min(x, W - 1 - x) / (W * 0.26)) * s((H - 1 - y) / (H * 0.16)) * s(y / (H * 0.3)),
        );
    }
  for (let i = 0; i < D.length; i += 4) {
    const r = D[i],
      g = D[i + 1],
      b = D[i + 2];
    if (!D[i + 3] || Math.max(r, g, b) < 12) continue;
    const l = 0.3 * r + 0.59 * g + 0.11 * b;
    [r, g, b].forEach((c, k) => {
      const x = Math.min(1, Math.max(0, (l + (c - l) * 1.3) / 255));
      D[i + k] = Math.round(255 * (x + (x - 0.5) * x * (1 - x) * 0.9));
    });
  } // algo más de color y contraste, como en la tienda
  return sharp(D, { raw: { width: W, height: H, channels: 4 } })
    .png()
    .toBuffer();
}
const M = new Map(await Promise.all(L.map(async (f) => [f, await lee(f)])));
await Promise.all(
  L.map(async (f) => {
    const d = path.join(sale, f.replace(".png", ".webp"));
    await sharp(M.get(f))
      .resize({ width: +ancho })
      .webp({ quality: 84, alphaQuality: 88, effort: 6, smartSubsample: true })
      .toFile(d);
    suma += fs.statSync(d).size;
  }),
);
console.log(L.length, "retratos,", Math.round(suma / 1024), "KB en total");
if (hoja) {
  const N = 6,
    w = 240,
    h = 270;
  await sharp({ create: { width: N * w, height: Math.ceil(L.length / N) * h, channels: 3, background: "#e6f0ea" } })
    .composite(
      await Promise.all(
        L.map(async (f, i) => ({
          input: await sharp(M.get(f)).resize(w, h, { fit: "contain", background: "#0000" }).toBuffer(),
          left: (i % N) * w,
          top: Math.floor(i / N) * h,
        })),
      ),
    )
    .png()
    .toFile(hoja);
}
