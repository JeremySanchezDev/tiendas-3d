import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin, type UserConfig } from "vite";

/** `virtual:pesos`: cuánto pesa cada archivo que se baja al abrir. Con eso la barra de carga avanza por bytes y no por archivos. */
const pesos = (carpeta: string): Plugin => {
  const id = "\0virtual:pesos",
    leer = (): Record<string, number> =>
      Object.fromEntries(
        ["", "tex/", "tex/m/"].flatMap((c) =>
          fs
            .readdirSync(path.join(carpeta, c), { withFileTypes: true })
            .filter((f) => f.isFile())
            .map((f) => [c + f.name, fs.statSync(path.join(carpeta, c, f.name)).size]),
        ),
      );
  return {
    name: "pesos",
    resolveId: (q) => (q === "virtual:pesos" ? id : undefined),
    load: (q) => (q === id ? `export default ${JSON.stringify(leer())}` : undefined),
  };
};
/** El motor de física trae su binario escrito como texto dentro del código: pesa un tercio más y hay que descifrarlo entero antes de usarlo. Aquí se le da el archivo original, que el navegador va preparando mientras baja. */
const fisicaAparte = (): Plugin => ({
  name: "fisica-aparte",
  transform: {
    filter: { id: /rapier3d-compat[\\/]dist[\\/]rapier\.mjs/ },
    handler(codigo, id) {
      const suelto = codigo.replace(/\w+\.toByteArray\("AGFz[^"]+"\)\.buffer/, "BINARIO");
      if (suelto === codigo) {
        this.warn("La física cambió de forma: se queda con el binario dentro del código.");
        return null;
      }
      return {
        code: `import BINARIO from ${JSON.stringify(path.join(path.dirname(id.split("?")[0]!), "rapier_wasm3d_bg.wasm").replaceAll("\\", "/") + "?url")};${suelto}`,
        map: null,
      };
    },
  },
});
/** Configuración compartida por las dos tiendas. */
export const tienda = (nombre: string, puerto: number): UserConfig =>
  defineConfig({
    root: fileURLToPath(new URL(`./${nombre}`, import.meta.url)),
    base: "./",
    // cada tienda con la suya: si las dos se abren a la vez, compartirla las hace pisarse
    cacheDir: fileURLToPath(new URL(`./node_modules/.vite/${nombre}`, import.meta.url)),
    plugins: [react(), fisicaAparte(), pesos(fileURLToPath(new URL(`./${nombre}/public/recursos`, import.meta.url)))],
    resolve: { alias: { "@motor": fileURLToPath(new URL("./motor/src", import.meta.url)) } },
    optimizeDeps: { exclude: ["@dimforge/rapier3d-compat"] },
    server: { port: puerto, host: "127.0.0.1", fs: { allow: [fileURLToPath(new URL(".", import.meta.url))] } },
    preview: { port: puerto + 100, host: "127.0.0.1" },
    build: {
      target: "es2022",
      outDir: fileURLToPath(new URL(`./salida/${nombre}`, import.meta.url)),
      emptyOutDir: true,
      // la tienda y, si ya lo tiene, su sistema de ventas en una página aparte
      rolldownOptions: {
        input: [`./${nombre}/index.html`, `./${nombre}/ventas/index.html`]
          .map((f) => fileURLToPath(new URL(f, import.meta.url)))
          .filter((f) => fs.existsSync(f)),
      },
      assetsInlineLimit: 0,
      chunkSizeWarningLimit: 2600,
      reportCompressedSize: true,
    },
  }) as UserConfig;
