// CASOS DE USO do módulo Projeto: cada função é uma ação do usuário.
// Orquestram regras do domínio + repositórios. Não conhecem Supabase,
// Next, HTML nem FormData: recebem dados simples e devolvem dados simples.

import { ErroPermissao, ErroValidacao } from "@/dominio/compartilhado/erros";
import { normalizarEmail } from "@/dominio/compartilhado/usuario";
import { podeCriarProjeto } from "@/dominio/organizacao/organizacao";
import { temPermissao } from "@/dominio/permissao/papel";
import { garantirQueRestaAdministrador } from "@/dominio/projeto/membro";
import { validarDadosProjeto, validarNovoProjeto } from "@/dominio/projeto/projeto";
import { contextoNaOrganizacao, contextoNoProjeto, type Deps } from "../dependencias";

export async function criarProjeto(
  deps: Deps,
  organizacaoId: string,
  entrada: { codigo: string; nome: string; descricao?: string },
) {
  const { meuPapel } = await contextoNaOrganizacao(deps, organizacaoId);
  if (!podeCriarProjeto(meuPapel)) {
    throw new ErroPermissao("Convidados não podem criar projetos nesta organização.");
  }
  return deps.projetos.criar(organizacaoId, validarNovoProjeto(entrada));
}

export async function obterProjeto(deps: Deps, projetoId: string) {
  const { usuarioId, projeto, membros, meuPapel } = await contextoNoProjeto(deps, projetoId);
  const possoGerenciarMembros = temPermissao(meuPapel, "membros.gerenciar");

  return {
    projeto,
    membros,
    equipes: await deps.equipes.listar(projetoId),
    usuarioId,
    meuPapel,
    possoConfigurar: temPermissao(meuPapel, "projeto.configurar"),
    possoGerenciarMembros,
    // os papéis da organização só interessam a quem vai atribuí-los
    papeisDisponiveis: possoGerenciarMembros
      ? await deps.papeis.listar(projeto.organizacaoId)
      : [],
  };
}

export async function editarProjeto(
  deps: Deps,
  projetoId: string,
  entrada: { nome: string; descricao?: string },
) {
  const { meuPapel } = await contextoNoProjeto(deps, projetoId);
  if (!temPermissao(meuPapel, "projeto.configurar")) {
    throw new ErroPermissao("Você não tem permissão para editar este projeto.");
  }
  await deps.projetos.atualizar(projetoId, validarDadosProjeto(entrada));
}

export async function definirMembro(
  deps: Deps,
  projetoId: string,
  entrada: { email: string; papelId: string },
) {
  const { projeto, membros, meuPapel } = await contextoNoProjeto(deps, projetoId);
  if (!temPermissao(meuPapel, "membros.gerenciar")) {
    throw new ErroPermissao("Você não tem permissão para gerenciar membros deste projeto.");
  }

  const papel = (await deps.papeis.listar(projeto.organizacaoId)).find(
    (p) => p.id === entrada.papelId,
  );
  if (!papel) throw new ErroValidacao("Papel inválido.");

  const email = normalizarEmail(entrada.email);
  const existente = membros.find((m) => m.email.toLowerCase() === email);
  if (existente) garantirQueRestaAdministrador(membros, existente.usuarioId, papel);

  await deps.membros.definirPorEmail(projetoId, email, papel.id);
}

export async function removerMembro(deps: Deps, projetoId: string, usuarioAlvoId: string) {
  const { usuarioId, membros, meuPapel } = await contextoNoProjeto(deps, projetoId);
  const saindoSozinho = usuarioAlvoId === usuarioId;
  if (!temPermissao(meuPapel, "membros.gerenciar") && !saindoSozinho) {
    throw new ErroPermissao("Você não tem permissão para remover membros deste projeto.");
  }
  garantirQueRestaAdministrador(membros, usuarioAlvoId, null);
  await deps.membros.remover(projetoId, usuarioAlvoId);
}
