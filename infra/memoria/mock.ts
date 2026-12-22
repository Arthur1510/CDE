// MODO MOCK: o app inteiro roda com o banco em memória, sem Supabase.
// Ligue com "npm run dev:mock" (define CDE_MOCK=1). O usuário "logado" é
// escolhido na página /mock e guardado num cookie.

import "server-only";
import { criarBancoComSemente, USUARIOS_MOCK } from "./semente";

export { COOKIE_USUARIO_MOCK, modoMock } from "./config";
export { USUARIOS_MOCK };

type Banco = Awaited<ReturnType<typeof criarBancoComSemente>>;

// Fica em globalThis para sobreviver ao hot reload do "next dev"
// (os módulos são recarregados, mas o processo continua o mesmo).
const global = globalThis as typeof globalThis & { __cdeBancoMock?: Promise<Banco> };

/** O banco do modo mock: criado (com a semente) na primeira chamada. */
export function bancoMock(): Promise<Banco> {
  global.__cdeBancoMock ??= criarBancoComSemente();
  return global.__cdeBancoMock;
}

/** Volta aos dados de exemplo, descartando o que foi feito na sessão. */
export function restaurarBancoMock(): void {
  global.__cdeBancoMock = criarBancoComSemente();
}

export function usuarioMock(id: string | undefined) {
  return USUARIOS_MOCK.find((u) => u.id === id) ?? null;
}
