// CASOS DE USO da marca da organização (white-label).
// Todos os membros (inclusive convidados) veem a marca; só admins a alteram.

import { ErroNaoEncontrado, ErroPermissao } from "@/dominio/compartilhado/erros";
import { podeAdministrarOrganizacao } from "@/dominio/organizacao/organizacao";
import { validarDadosMarca, validarLogo } from "@/dominio/organizacao/marca";
import { contextoNaOrganizacao, type Deps } from "../dependencias";

async function exigirAdmin(deps: Deps, organizacaoId: string) {
  const contexto = await contextoNaOrganizacao(deps, organizacaoId);
  if (!podeAdministrarOrganizacao(contexto.meuPapel)) {
    throw new ErroPermissao("Apenas administradores podem alterar a marca da organização.");
  }
  return contexto;
}

export async function obterMarca(deps: Deps, organizacaoId: string) {
  const { meuPapel } = await contextoNaOrganizacao(deps, organizacaoId);
  return {
    marca: await deps.organizacoes.obterMarca(organizacaoId),
    possoAlterar: podeAdministrarOrganizacao(meuPapel),
  };
}

export async function salvarMarca(
  deps: Deps,
  organizacaoId: string,
  entrada: { nome?: string | null; corPrimaria?: string | null },
) {
  await exigirAdmin(deps, organizacaoId);
  const atual = await deps.organizacoes.obterMarca(organizacaoId);
  await deps.organizacoes.salvarMarca(organizacaoId, { ...atual, ...validarDadosMarca(entrada) });
}

/** Troca o logo: guarda o arquivo novo, aponta a marca para ele e apaga o antigo. */
export async function enviarLogo(
  deps: Deps,
  organizacaoId: string,
  arquivo: { nome: string; conteudo: Uint8Array },
) {
  await exigirAdmin(deps, organizacaoId);
  const tipoMime = validarLogo({ nome: arquivo.nome, tamanho: arquivo.conteudo.byteLength });
  const ext = arquivo.nome.slice(arquivo.nome.lastIndexOf(".") + 1).toLowerCase();
  const caminho = `${organizacaoId}/logo-${crypto.randomUUID()}.${ext}`;

  const atual = await deps.organizacoes.obterMarca(organizacaoId);
  await deps.logos.salvar(caminho, arquivo.conteudo, tipoMime);
  try {
    await deps.organizacoes.salvarMarca(organizacaoId, { ...atual, logo: { caminho, tipoMime } });
  } catch (erro) {
    await deps.logos.remover(caminho);
    throw erro;
  }
  if (atual.logo) await deps.logos.remover(atual.logo.caminho);
}

export async function removerLogo(deps: Deps, organizacaoId: string) {
  await exigirAdmin(deps, organizacaoId);
  const atual = await deps.organizacoes.obterMarca(organizacaoId);
  if (!atual.logo) return;
  await deps.organizacoes.salvarMarca(organizacaoId, { ...atual, logo: null });
  await deps.logos.remover(atual.logo.caminho);
}

export async function lerLogo(deps: Deps, organizacaoId: string) {
  const { marca } = await obterMarca(deps, organizacaoId);
  const conteudo = marca.logo ? await deps.logos.ler(marca.logo.caminho) : null;
  if (!marca.logo || !conteudo) throw new ErroNaoEncontrado("Esta organização não tem logo.");
  return { conteudo, tipoMime: marca.logo.tipoMime };
}
