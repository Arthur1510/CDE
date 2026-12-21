// CASOS DE USO dos papéis configuráveis.

import { ErroNaoEncontrado, ErroPermissao } from "@/dominio/compartilhado/erros";
import { podeAdministrarOrganizacao } from "@/dominio/organizacao/organizacao";
import {
  garantirPapelEditavel,
  garantirPapelExcluivel,
  validarDadosPapel,
} from "@/dominio/permissao/papel";
import { contextoNaOrganizacao, type Deps } from "../dependencias";

async function exigirAdmin(deps: Deps, organizacaoId: string) {
  const contexto = await contextoNaOrganizacao(deps, organizacaoId);
  if (!podeAdministrarOrganizacao(contexto.meuPapel)) {
    throw new ErroPermissao("Apenas administradores da organização podem gerenciar papéis.");
  }
  return contexto;
}

async function buscarPapel(deps: Deps, organizacaoId: string, papelId: string) {
  const papel = (await deps.papeis.listar(organizacaoId)).find((p) => p.id === papelId);
  if (!papel) throw new ErroNaoEncontrado("Papel não encontrado.");
  return papel;
}

/** Qualquer membro da organização vê os papéis (para entender o que cada um pode). */
export async function listarPapeis(deps: Deps, organizacaoId: string) {
  const { meuPapel } = await contextoNaOrganizacao(deps, organizacaoId);
  return {
    papeis: await deps.papeis.listar(organizacaoId),
    possoEditar: podeAdministrarOrganizacao(meuPapel),
  };
}

export async function criarPapel(
  deps: Deps,
  organizacaoId: string,
  entrada: { nome: string; descricao?: string; permissoes: string[] },
) {
  await exigirAdmin(deps, organizacaoId);
  return deps.papeis.salvar(organizacaoId, null, validarDadosPapel(entrada));
}

export async function editarPapel(
  deps: Deps,
  organizacaoId: string,
  papelId: string,
  entrada: { nome: string; descricao?: string; permissoes: string[] },
) {
  await exigirAdmin(deps, organizacaoId);
  garantirPapelEditavel(await buscarPapel(deps, organizacaoId, papelId));
  await deps.papeis.salvar(organizacaoId, papelId, validarDadosPapel(entrada));
}

export async function excluirPapel(deps: Deps, organizacaoId: string, papelId: string) {
  await exigirAdmin(deps, organizacaoId);
  garantirPapelExcluivel(await buscarPapel(deps, organizacaoId, papelId));
  await deps.papeis.excluir(papelId);
}
