import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
export default defineConfig({
  resolve: { alias: { "@motor": fileURLToPath(new URL("./motor/src", import.meta.url)) } },
  test: { include: ["*/pruebas/**/*.test.ts"], environment: "node", testTimeout: 30_000 },
});
