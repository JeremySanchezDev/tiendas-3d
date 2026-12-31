// Comprime imágenes a KTX2 (Basis Universal). Uso: node ktx.mjs trabajos.json  ->  [{e, s, modo, lado, alto?, mip?, calidad?, rdo?}]
// modo: color (ETC1S), colorA (ETC1S con alfa), fino (UASTC sRGB), finoA (UASTC sRGB con alfa), datos (UASTC lineal). Reparte el trabajo en varios procesos.
import { encodeToKTX2 } from "ktx2-encoder";
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
export async function ktx({ e, s, modo, lado, alto, mip = true, calidad = 190, rdo = 1.6 }) {
  let im = sharp(e, { limitInputPixels: false });
  const alfa = modo === "colorA" || modo === "finoA" || modo === "datos";
  if (lado) {
    // cada canal se reduce por separado: el alfa aquí es un dato, no transparencia
    const { data, info } = await im.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const n = info.width * info.height,
      h = alto ?? lado,
      sal = Buffer.alloc(lado * h * 4, 255);
    for (let c = 0; c < (alfa ? 4 : 3); c++) {
      const p = Buffer.alloc(n);
      for (let i = 0; i < n; i++) p[i] = data[i * 4 + c];
      const q = await sharp(p, { raw: { width: info.width, height: info.height, channels: 1 } })
        .resize(lado, h, { kernel: "lanczos3", fit: "fill" })
        .toColourspace("b-w")
        .raw()
        .toBuffer();
      for (let i = 0; i < lado * h; i++) sal[i * 4 + c] = q[i];
    }
    im = sharp(sal, { raw: { width: lado, height: h, channels: 4 } });
  }
  const { data, info } = await (alfa ? im.ensureAlpha() : im.removeAlpha().ensureAlpha())
    .raw()
    .toBuffer({ resolveWithObject: true });
  const imageDecoder = async () => ({ data: new Uint8Array(data), width: info.width, height: info.height });
  const color = modo !== "datos",
    etc = modo === "color" || modo === "colorA";
  const r = await encodeToKTX2(new Uint8Array(4), {
    imageDecoder,
    generateMipmap: mip,
    isPerceptual: color,
    isSetKTX2SRGBTransferFunc: color,
    isKTX2File: true,
    ...(etc
      ? { isUASTC: false, qualityLevel: calidad, compressionLevel: 2 }
      : { isUASTC: true, uastcLDRQualityLevel: 1, needSupercompression: true, enableRDO: true, rdoQualityLevel: rdo }),
  });
  fs.mkdirSync(path.dirname(s), { recursive: true });
  fs.writeFileSync(s, r);
  return r.length;
}
const yo = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]).toLowerCase() === path.resolve(yo).toLowerCase()) {
  if (process.send) {
    process.on("message", async (t) => {
      const a = Date.now();
      try {
        process.send({ s: t.s, kb: Math.round((await ktx(t)) / 1024), ms: Date.now() - a });
      } catch (x) {
        process.send({ s: t.s, error: String(x) });
      }
    });
  } else {
    const T = JSON.parse(fs.readFileSync(process.argv[2], "utf8")).filter(
      (t) => !fs.existsSync(t.s) || fs.statSync(t.s).mtimeMs < fs.statSync(t.e).mtimeMs || process.argv[3] === "todo",
    );
    let k = 0,
      vivos = 0,
      tot = 0;
    console.log(T.length, "texturas");
    const da = (h) => {
      if (k < T.length) h.send(T[k++]);
      else {
        h.kill();
        if (--vivos === 0) console.log("total", tot, "KB");
      }
    };
    for (let i = 0; i < Math.min(+(process.env.PROCESOS ?? 6), T.length); i++) {
      const h = fork(yo, [], { stdio: ["ignore", "ignore", "ignore", "ipc"] });
      vivos++;
      h.on("message", (m) => {
        tot += m.kb ?? 0;
        console.log(path.relative(process.cwd(), m.s), m.error ?? `${m.kb} KB ${m.ms} ms`);
        da(h);
      });
      da(h);
    }
  }
}
