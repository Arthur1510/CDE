// Inicia o Vitest corrigindo a letra do drive no Windows.
// Bug do Vitest: se a pasta for aberta como "c:\..." (minúsculo, comum no
// VS Code), ele carrega o próprio código duas vezes e falha com
// "Vitest failed to find the runner". Aqui reiniciamos com "C:\...".
import { spawnSync } from "node:child_process";
import path from "node:path";

let cwd = process.cwd();
if (process.platform === "win32" && /^[a-z]:/.test(cwd)) {
  cwd = cwd[0].toUpperCase() + cwd.slice(1);
}

const bin = path.join(cwd, "node_modules", "vitest", "vitest.mjs");
const { status } = spawnSync(process.execPath, [bin, ...process.argv.slice(2)], {
  cwd,
  stdio: "inherit",
});
process.exit(status ?? 1);
