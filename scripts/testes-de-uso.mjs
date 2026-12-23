// Testes de uso: faz o build no modo mock e roda o Playwright.
//   npm run test:uso                     tudo
//   npm run test:uso -- documentos       só os arquivos com esse nome
//   npm run test:uso -- --sem-build …    aproveita o último build
import { spawnSync } from "node:child_process";
import path from "node:path";

const raiz = process.cwd();
const rodar = (bin, args) => {
  const { status } = spawnSync(process.execPath, [path.join(raiz, "node_modules", bin), ...args], {
    stdio: "inherit",
    env: { ...process.env, CDE_MOCK: "1" },
  });
  if (status !== 0) process.exit(status ?? 1);
};

const args = process.argv.slice(2).filter((a) => a !== "--sem-build");
if (!process.argv.includes("--sem-build")) rodar("next/dist/bin/next", ["build"]);
rodar("@playwright/test/cli.js", ["test", ...args]);
