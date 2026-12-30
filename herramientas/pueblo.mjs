// La luz del pueblo del vivero, en dos pasos con Blender (arte/vivero/pueblo.py) en medio:
//   node herramientas/pueblo.mjs sacar T      -> T/pueblo_*.f32 y .u8: las mismas caras que levanta la web
//   python arte/vivero/pueblo.py T            -> T/pueblo_luz.u8
//   node herramientas/pueblo.mjs guardar T    -> vivero/public/recursos/pueblo_luz.bin
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import { createServer } from "vite";
const [paso, T] = process.argv.slice(2),
  raiz = fileURLToPath(new URL("..", import.meta.url));
if (paso === "sacar") {
  const s = await createServer({
      root: raiz,
      configFile: false,
      logLevel: "error",
      server: { middlewareMode: true, watch: null, hmr: false },
      optimizeDeps: { noDiscovery: true },
      resolve: { alias: { "@motor": `${raiz}motor/src` } },
    }),
    { levantar } = await s.ssrLoadModule("/vivero/src/escena/pueblo.ts"),
    { pos, col, puntas } = levantar(false).calle.crudo();
  await s.close();
  fs.mkdirSync(T, { recursive: true });
  fs.writeFileSync(`${T}/pueblo_pos.f32`, new Float32Array(pos));
  fs.writeFileSync(`${T}/pueblo_col.f32`, new Float32Array(col));
  fs.writeFileSync(`${T}/pueblo_puntas.u8`, new Uint8Array(puntas));
  console.log("puntas", pos.length / 3, "caras", puntas.length);
} else {
  const b = zlib.gzipSync(fs.readFileSync(`${T}/pueblo_luz.u8`), { level: 9 });
  fs.writeFileSync(`${raiz}vivero/public/recursos/pueblo_luz.bin`, b);
  console.log("pueblo_luz.bin", Math.round(b.length / 1024), "KB");
}
