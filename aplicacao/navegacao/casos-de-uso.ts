// CASOS DE USO da navegação: só o necessário para montar o menu lateral
// (em que organização e em que projeto a pessoa está). As páginas continuam
// buscando os próprios dados, com as próprias checagens de permissão.

import { ErroNaoEncontrado } from "@/dominio/compartilhado/erros";
import { contextoNoProjeto, exigirUsuario, type Deps } from "../dependencias";

export type ContextoNavegacao = {
  /** null quando a pessoa participa do projeto sem ser membro da organização. */
  organizacao: { id: string; nome: string } | null;
  projeto: { id: string; codigo: string; nome: string } | null;
};

async function minhaOrganizacao(deps: Deps, organizacaoId: string) {
  const usuarioId = await exigirUsuario(deps.sessao);
  const org = (await deps.organizacoes.listarDoUsuario(usuarioId)).find((o) => o.id === organizacaoId && !o.suspensa);
  return org ? { id: org.id, nome: org.nome } : null;
}

export async function navegacaoDaOrganizacao(deps: Deps, organizacaoId: string): Promise<ContextoNavegacao> {
  const organizacao = await minhaOrganizacao(deps, organizacaoId);
  if (!organizacao) throw new ErroNaoEncontrado("Organização não encontrada.");
  return { organizacao, projeto: null };
}

export async function navegacaoDoProjeto(deps: Deps, projetoId: string): Promise<ContextoNavegacao> {
  const { projeto } = await contextoNoProjeto(deps, projetoId);
  return {
    organizacao: await minhaOrganizacao(deps, projeto.organizacaoId),
    projeto: { id: projeto.id, codigo: projeto.codigo, nome: projeto.nome },
  };
}
