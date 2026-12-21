import type { PostgrestError } from "@supabase/supabase-js";
import {
  ErroConflito,
  ErroNaoEncontrado,
  ErroPermissao,
} from "@/dominio/compartilhado/erros";

/**
 * Traduz erros do Postgres/Supabase para erros do domínio.
 * Assim nenhuma camada de cima precisa saber o que é "23505".
 */
export function traduzirErro(
  erro: PostgrestError,
  mensagens: { duplicado?: string; emUso?: string } = {},
): Error {
  switch (erro.code) {
    case "23505": // unique_violation
      return new ErroConflito(mensagens.duplicado ?? "Já existe um registro com esses dados.");
    case "23503": // foreign_key_violation (ex.: excluir algo que ainda é usado)
      return new ErroConflito(mensagens.emUso ?? "Este registro está em uso e não pode ser excluído.");
    case "42501": // insufficient_privilege (RLS bloqueou um insert)
      return new ErroPermissao("Você não tem permissão para esta operação.");
    case "22P02": // invalid_text_representation (ex.: id que não é UUID)
      return new ErroNaoEncontrado("Registro não encontrado.");
    case "P0001": // raise exception dentro de uma função/trigger nossa
      return new ErroConflito(erro.message);
    default:
      return new Error(`Erro no banco de dados: ${erro.message}`);
  }
}

/** RLS não gera erro em update/delete bloqueado: só afeta 0 linhas. */
export function exigirLinhasAfetadas(count: number | null): void {
  if (count === 0) {
    throw new ErroPermissao("Você não tem permissão para esta operação.");
  }
}
