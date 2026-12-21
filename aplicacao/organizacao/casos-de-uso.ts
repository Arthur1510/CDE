// CASOS DE USO da Organização.

import { ErroNaoEncontrado, ErroPermissao, ErroValidacao } from "@/dominio/compartilhado/erros";
import { normalizarEmail } from "@/dominio/compartilhado/usuario";
import {
  ehPapelOrganizacao,
  garantirQueRestaAdminOrganizacao,
  podeAdministrarOrganizacao,
  podeCriarProjeto,
  validarNomeOrganizacao,
} from "@/dominio/organizacao/organizacao";
import { contextoNaOrganizacao, exigirUsuario, type Deps } from "../dependencias";

export async function listarMinhasOrganizacoes(deps: Deps) {
  const usuarioId = await exigirUsuario(deps.sessao);
  return deps.organizacoes.listarDoUsuario(usuarioId);
}

export async function criarOrganizacao(deps: Deps, entrada: { nome: string }) {
  await exigirUsuario(deps.sessao);
  return deps.organizacoes.criar(validarNomeOrganizacao(entrada.nome));
}

export async function obterOrganizacao(deps: Deps, organizacaoId: string) {
  const { usuarioId, membros, meuPapel } = await contextoNaOrganizacao(deps, organizacaoId);
  const [organizacao, projetos] = await Promise.all([
    deps.organizacoes.buscarPorId(organizacaoId),
    deps.projetos.listarDoUsuario(organizacaoId, usuarioId),
  ]);
  if (!organizacao) throw new ErroNaoEncontrado("Organização não encontrada.");

  return {
    organizacao,
    membros,
    projetos,
    usuarioId,
    meuPapel,
    possoAdministrar: podeAdministrarOrganizacao(meuPapel),
    possoCriarProjeto: podeCriarProjeto(meuPapel),
  };
}

export async function definirMembroOrganizacao(
  deps: Deps,
  organizacaoId: string,
  entrada: { email: string; papel: string },
) {
  const { membros, meuPapel } = await contextoNaOrganizacao(deps, organizacaoId);
  if (!podeAdministrarOrganizacao(meuPapel)) {
    throw new ErroPermissao("Apenas administradores podem gerenciar membros da organização.");
  }
  if (!ehPapelOrganizacao(entrada.papel)) throw new ErroValidacao("Papel inválido.");

  const email = normalizarEmail(entrada.email);
  const existente = membros.find((m) => m.email.toLowerCase() === email);
  if (existente) garantirQueRestaAdminOrganizacao(membros, existente.usuarioId, entrada.papel);

  await deps.organizacoes.definirMembroPorEmail(organizacaoId, email, entrada.papel);
}

export async function removerMembroOrganizacao(
  deps: Deps,
  organizacaoId: string,
  usuarioAlvoId: string,
) {
  const { usuarioId, membros, meuPapel } = await contextoNaOrganizacao(deps, organizacaoId);
  const saindoSozinho = usuarioAlvoId === usuarioId;
  if (!podeAdministrarOrganizacao(meuPapel) && !saindoSozinho) {
    throw new ErroPermissao("Apenas administradores podem remover membros da organização.");
  }
  garantirQueRestaAdminOrganizacao(membros, usuarioAlvoId, null);
  await deps.organizacoes.removerMembro(organizacaoId, usuarioAlvoId);
}
