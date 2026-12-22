// Sobe o "next dev" no MODO MOCK: banco em memória, usuários de exemplo,
// nenhuma conexão com o Supabase. Funciona igual no Windows, Linux e macOS
// (definir variável na linha do npm script não funciona no cmd do Windows).
import { spawn } from "node:child_process";
import path from "node:path";

const bin = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
const filho = spawn(process.execPath, [bin, "dev", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: { ...process.env, CDE_MOCK: "1" },
});
filho.on("exit", (codigo) => process.exit(codigo ?? 0));
