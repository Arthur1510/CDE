// CASOS DE USO das equipes do projeto.
// Montar equipes é parte de "gerenciar membros": usa a permissão membros.gerenciar.

import { ErroNaoEncontrado, ErroPermissao } from "@/dominio/compartilhado/erros";
import {
  garantirQuePodeEntrarNaEquipe,
  validarDadosEquipe,
  validarNomeEquipe,
} from "@/dominio/equipe/equipe";
import { temPermissao } from "@/dominio/permissao/papel";
import { contextoNoProjeto, type Deps } from "../dependencias";

async function exigirGerenciarEquipes(deps: Deps, projetoId: string) {
  const contexto = await contextoNoProjeto(deps, projetoId);
  if (!temPermissao(contexto.meuPapel, "membros.gerenciar")) {
    throw new ErroPermissao("Você não tem permissão para gerenciar as equipes deste projeto.");
  }
  return contexto;
}

async function buscarEquipe(deps: Deps, projetoId: string, equipeId: string) {
  const equipe = (await deps.equipes.listar(projetoId)).find((e) => e.id === equipeId);
  if (!equipe) throw new ErroNaoEncontrado("Equipe não encontrada.");
  return equipe;
}

export async function criarEquipe(
  deps: Deps,
  projetoId: string,
  entrada: { codigo: string; nome: string },
) {
  await exigirGerenciarEquipes(deps, projetoId);
  return deps.equipes.criar(projetoId, validarDadosEquipe(entrada));
}

export async function renomearEquipe(
  deps: Deps,
  projetoId: string,
  equipeId: string,
  entrada: { nome: string },
) {
  await exigirGerenciarEquipes(deps, projetoId);
  await buscarEquipe(deps, projetoId, equipeId);
  await deps.equipes.renomear(equipeId, validarNomeEquipe(entrada.nome));
}

export async function excluirEquipe(deps: Deps, projetoId: string, equipeId: string) {
  await exigirGerenciarEquipes(deps, projetoId);
  await buscarEquipe(deps, projetoId, equipeId);
  await deps.equipes.excluir(equipeId);
}

export async function adicionarMembroEquipe(
  deps: Deps,
  projetoId: string,
  equipeId: string,
  usuarioId: string,
) {
  const { membros } = await exigirGerenciarEquipes(deps, projetoId);
  const equipe = await buscarEquipe(deps, projetoId, equipeId);
  garantirQuePodeEntrarNaEquipe(equipe, membros, usuarioId);
  await deps.equipes.adicionarMembro(projetoId, equipeId, usuarioId);
}

/** Quem gerencia membros tira qualquer um; cada pessoa pode sair sozinha. */
export async function removerMembroEquipe(
  deps: Deps,
  projetoId: string,
  equipeId: string,
  usuarioAlvoId: string,
) {
  const { usuarioId, meuPapel } = await contextoNoProjeto(deps, projetoId);
  if (!temPermissao(meuPapel, "membros.gerenciar") && usuarioAlvoId !== usuarioId) {
    throw new ErroPermissao("Você não tem permissão para gerenciar as equipes deste projeto.");
  }
  await buscarEquipe(deps, projetoId, equipeId);
  await deps.equipes.removerMembro(equipeId, usuarioAlvoId);
}
