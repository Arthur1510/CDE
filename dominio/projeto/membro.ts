import { ErroConflito } from "../compartilhado/erros";
import type { Pessoa } from "../compartilhado/usuario";
import { ehAdministrador, type Papel } from "../permissao/papel";

export type Membro = Pessoa & { papel: Papel };

export function papelDe(membros: Membro[], usuarioId: string | null): Papel | null {
  return membros.find((m) => m.usuarioId === usuarioId)?.papel ?? null;
}

/**
 * Regra: o projeto nunca pode ficar sem um Administrador.
 * novoPapel = null significa que o membro será removido.
 */
export function garantirQueRestaAdministrador(
  membros: Membro[],
  usuarioId: string,
  novoPapel: Papel | null,
): void {
  const alvo = membros.find((m) => m.usuarioId === usuarioId);
  if (!alvo || !ehAdministrador(alvo.papel)) return;
  if (novoPapel && ehAdministrador(novoPapel)) return;

  if (!membros.some((m) => ehAdministrador(m.papel) && m.usuarioId !== usuarioId)) {
    throw new ErroConflito("O projeto precisa ter pelo menos um Administrador.");
  }
}
