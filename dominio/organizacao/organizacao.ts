import { ErroConflito, ErroValidacao } from "../compartilhado/erros";
import type { Pessoa } from "../compartilhado/usuario";

/**
 * Papel de alguém NA ORGANIZAÇÃO (fixo, diferente dos papéis de projeto):
 *   admin     → gerencia membros, papéis e projetos da organização
 *   membro    → pode criar projetos
 *   convidado → só participa dos projetos para os quais foi chamado
 */
export const PAPEIS_ORGANIZACAO = ["admin", "membro", "convidado"] as const;

export type PapelOrganizacao = (typeof PAPEIS_ORGANIZACAO)[number];

export function ehPapelOrganizacao(valor: string): valor is PapelOrganizacao {
  return (PAPEIS_ORGANIZACAO as readonly string[]).includes(valor);
}

/** suspensa: a Central tirou o acesso. Nada foi apagado, e volta ao reativar. */
export type Organizacao = { id: string; nome: string; suspensa: boolean };

export type OrganizacaoComPapel = Organizacao & { meuPapel: PapelOrganizacao };

export type MembroOrganizacao = Pessoa & { papel: PapelOrganizacao };

/** Alguém convidado que ainda não criou (e confirmou) a conta. */
export type Convite = { id: string; email: string; papel: PapelOrganizacao };

export function validarNomeOrganizacao(bruto: string): string {
  const nome = bruto.trim();
  if (nome.length < 2 || nome.length > 120) {
    throw new ErroValidacao("O nome da organização deve ter entre 2 e 120 caracteres.");
  }
  return nome;
}

export function podeAdministrarOrganizacao(papel: PapelOrganizacao | null): boolean {
  return papel === "admin";
}

export function podeCriarProjeto(papel: PapelOrganizacao | null): boolean {
  return papel === "admin" || papel === "membro";
}

/** Regra: a organização nunca fica sem admin. novoPapel = null significa remoção. */
export function garantirQueRestaAdminOrganizacao(
  membros: MembroOrganizacao[],
  usuarioId: string,
  novoPapel: PapelOrganizacao | null,
): void {
  const alvo = membros.find((m) => m.usuarioId === usuarioId);
  if (!alvo || alvo.papel !== "admin" || novoPapel === "admin") return;

  if (!membros.some((m) => m.papel === "admin" && m.usuarioId !== usuarioId)) {
    throw new ErroConflito("A organização precisa ter pelo menos um administrador.");
  }
}
