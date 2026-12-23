// TESTES DE USO: um navegador de verdade percorre o app como uma pessoa faria,
// no modo mock (sem Supabase). Rode com: npm run test:uso
// O arquivo termina em .uso.ts para o Vitest não tentar rodá-lo.
import { defineConfig, devices } from "@playwright/test";

const PORTA = 3105;

export default defineConfig({
  testDir: "testes/uso",
  testMatch: "**/*.uso.ts",
  outputDir: "testes/uso/resultados",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env.CI,
  // sem repetir sozinho: um teste que falha às vezes é um defeito a investigar
  retries: 0,
  workers: 2,
  reporter: [["list"], ["html", { outputFolder: "testes/uso/relatorio", open: "never" }]],
  use: {
    baseURL: `http://localhost:${PORTA}`,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "computador", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 768 } } },
    { name: "celular", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `node node_modules/next/dist/bin/next start -p ${PORTA}`,
    env: { CDE_MOCK: "1" },
    url: `http://localhost:${PORTA}/mock`,
    // sempre um servidor novo, com os dados de exemplo intactos
    reuseExistingServer: false,
  },
});
