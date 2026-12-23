import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Rode os testes com "npm test" (usa scripts/vitest.mjs, que contorna
// um bug do Vitest no Windows).
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  test: {
    include: ["lib/**/*.test.ts", "dominio/**/*.test.ts", "aplicacao/**/*.test.ts", "infra/memoria/**/*.test.ts"],
  },
});
