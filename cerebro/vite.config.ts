import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
const aqui = (r: string): string => fileURLToPath(new URL(r, import.meta.url));
/** Junta el servicio en un solo archivo. */
export default defineConfig({
  root: aqui("."),
  resolve: { alias: { "@motor": aqui("../motor/src") } },
  build: {
    target: "es2022",
    outDir: aqui("../salida/cerebro"),
    emptyOutDir: true,
    lib: { entry: aqui("./cerebro.ts"), formats: ["es"], fileName: () => "cerebro.js" },
  },
});
