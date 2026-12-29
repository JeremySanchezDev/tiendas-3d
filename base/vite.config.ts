import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
const aqui = (r: string): string => fileURLToPath(new URL(r, import.meta.url));
/** Junta el servicio de ventas de cada tienda en un solo archivo. */
export default defineConfig({
  root: aqui("."),
  resolve: { alias: { "@motor": aqui("../motor/src") } },
  build: {
    target: "es2022",
    outDir: aqui("../salida/base"),
    emptyOutDir: true,
    minify: false,
    rollupOptions: {
      input: { "raiz-cuadrada": aqui("./raiz-cuadrada.ts"), "al-cubo": aqui("./al-cubo.ts") },
      preserveEntrySignatures: "strict",
      output: { format: "es", entryFileNames: "[name]/servicio.js", chunkFileNames: "comun/[name].js" },
    },
  },
});
