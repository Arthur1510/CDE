// CASOS DE USO dos documentos do projeto: pastas, envio de arquivos,
// revisões e a passagem pelos estados da ISO 19650.

import { ErroConflito, ErroNaoEncontrado, ErroPermissao } from "@/dominio/compartilhado/erros";
import {
  ESTADOS_DOCUMENTO,
  extensao,
  formatoDoArquivo,
  garantirNomeDeDocumentoLivre,
  motivoParaNaoEnviar,
  nomeDoDocumento,
  podeVerDocumento,
  proximaTransicao,
  revisaoAtual,
  tipoDeVisualizacao,
  tipoMimeSeguro,
  validarArquivo,
  type Ator,
  type Documento,
} from "@/dominio/documento/documento";
import { caminhoDaPasta, garantirNomeLivre, subpastas, validarNomePasta } from "@/dominio/documento/pasta";
import { equipesDoUsuario } from "@/dominio/equipe/equipe";
import { temPermissao } from "@/dominio/permissao/papel";
import { contextoNoProjeto, type Deps } from "../dependencias";

/** Um arquivo recebido da tela, já em bytes (o caso de uso não conhece File nem FormData). */
export type ArquivoRecebido = { nome: string; conteudo: Uint8Array };

/** Quem sou eu no projeto, mais as equipes de que participo. */
async function contextoDocumentos(deps: Deps, projetoId: string) {
  const contexto = await contextoNoProjeto(deps, projetoId);
  const equipes = await deps.equipes.listar(projetoId);
  const minhasEquipes = equipesDoUsuario(equipes, contexto.usuarioId);
  const ator: Ator = { papel: contexto.meuPapel, equipesIds: minhasEquipes.map((e) => e.id) };
  return { ...contexto, equipes, minhasEquipes, ator };
}

async function buscarPasta(deps: Deps, projetoId: string, pastaId: string | null) {
  const pastas = await deps.pastas.listar(projetoId);
  if (pastaId && !pastas.some((p) => p.id === pastaId)) throw new ErroNaoEncontrado("Pasta não encontrada.");
  return pastas;
}

/** O documento, se existir neste projeto E o ator puder vê-lo (senão, "não encontrado"). */
async function buscarDocumentoVisivel(deps: Deps, projetoId: string, documentoId: string, ator: Ator) {
  const documento = await deps.documentos.buscarPorId(documentoId);
  if (!documento || documento.projetoId !== projetoId || !podeVerDocumento(documento, ator)) {
    throw new ErroNaoEncontrado("Documento não encontrado.");
  }
  return documento;
}

function exigirOrganizarPastas(ator: Ator) {
  if (!temPermissao(ator.papel, "documento.enviar")) {
    throw new ErroPermissao("Você não tem permissão para organizar as pastas deste projeto.");
  }
}

// CONSULTAS ------------------------------------------------------------------

/** Tudo o que o explorador de arquivos mostra para uma pasta (null = raiz). */
export async function navegarDocumentos(deps: Deps, projetoId: string, pastaId: string | null) {
  const { projeto, meuPapel, equipes, minhasEquipes, ator } = await contextoDocumentos(deps, projetoId);
  const [pastas, todos] = await Promise.all([buscarPasta(deps, projetoId, pastaId), deps.documentos.listar(projetoId)]);
  const visiveis = todos.filter((d) => podeVerDocumento(d, ator));

  return {
    projeto,
    meuPapel,
    pastas,
    caminho: caminhoDaPasta(pastas, pastaId),
    subpastas: subpastas(pastas, pastaId),
    documentos: visiveis
      .filter((d) => d.pastaId === pastaId)
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    equipes,
    minhasEquipes,
    possoEnviar: temPermissao(meuPapel, "documento.enviar") && minhasEquipes.length > 0,
    possoOrganizarPastas: temPermissao(meuPapel, "documento.enviar"),
  };
}

/** Números do projeto para a visão geral: o que vejo em cada estado e o que espera por mim. */
export async function resumoDocumentos(deps: Deps, projetoId: string) {
  const { ator, equipes, minhasEquipes, meuPapel } = await contextoDocumentos(deps, projetoId);
  const visiveis = (await deps.documentos.listar(projetoId)).filter((d) => podeVerDocumento(d, ator));
  const maisRecenteAntes = (a: Documento, b: Documento) =>
    revisaoAtual(b).enviadoEm.localeCompare(revisaoAtual(a).enviadoEm);

  return {
    total: visiveis.length,
    porEstado: Object.fromEntries(
      ESTADOS_DOCUMENTO.map((e) => [e, visiveis.filter((d) => d.estado === e).length]),
    ) as Record<(typeof ESTADOS_DOCUMENTO)[number], number>,
    /** Documentos que eu posso levar ao próximo estado agora. */
    aguardandoMinhaAcao: visiveis.filter((d) => proximaTransicao(d, ator)?.permitido).sort(maisRecenteAntes),
    recentes: [...visiveis].sort(maisRecenteAntes).slice(0, 5),
    equipes,
    minhasEquipes,
    meuPapel,
  };
}

/** Um documento aberto no visualizador, na revisão pedida (ou na mais nova). */
export async function obterDocumento(deps: Deps, projetoId: string, documentoId: string, numeroRevisao?: number) {
  const { projeto, equipes, ator } = await contextoDocumentos(deps, projetoId);
  const documento = await buscarDocumentoVisivel(deps, projetoId, documentoId, ator);
  const revisao =
    numeroRevisao === undefined
      ? revisaoAtual(documento)
      : documento.revisoes.find((r) => r.numero === numeroRevisao);
  if (!revisao) throw new ErroNaoEncontrado("Revisão não encontrada.");

  const formato = formatoDoArquivo(revisao.nomeArquivo);
  const pastas = await deps.pastas.listar(projetoId);

  return {
    projeto,
    documento,
    revisao,
    ehRevisaoAtual: revisao.id === revisaoAtual(documento).id,
    equipe: equipes.find((e) => e.id === documento.equipeId) ?? null,
    caminho: caminhoDaPasta(pastas, documento.pastaId),
    formato,
    visualizacao: tipoDeVisualizacao(formato),
    transicao: proximaTransicao(documento, ator),
    possoEnviarRevisao: motivoParaNaoEnviar(documento.equipeId, ator) === null,
  };
}

/** Os bytes de uma revisão, para o navegador baixar ou o visualizador abrir. */
export async function lerArquivoDaRevisao(deps: Deps, documentoId: string, numero: number) {
  const documento = await deps.documentos.buscarPorId(documentoId);
  if (!documento) throw new ErroNaoEncontrado("Documento não encontrado.");
  // confere que sou do projeto e posso ver o documento (o projeto vem do próprio documento)
  const { ator } = await contextoDocumentos(deps, documento.projetoId);
  await buscarDocumentoVisivel(deps, documento.projetoId, documentoId, ator);

  const revisao = documento.revisoes.find((r) => r.numero === numero);
  if (!revisao) throw new ErroNaoEncontrado("Revisão não encontrada.");
  const conteudo = await deps.arquivos.ler(revisao.caminho);
  if (!conteudo) throw new ErroNaoEncontrado("Arquivo não encontrado.");

  return { conteudo, nomeArquivo: revisao.nomeArquivo, tipoMime: tipoMimeSeguro(revisao.nomeArquivo) };
}

// PASTAS ---------------------------------------------------------------------

export async function criarPasta(deps: Deps, projetoId: string, entrada: { paiId: string | null; nome: string }) {
  const { ator } = await contextoDocumentos(deps, projetoId);
  exigirOrganizarPastas(ator);
  const pastas = await buscarPasta(deps, projetoId, entrada.paiId);
  const nome = validarNomePasta(entrada.nome);
  garantirNomeLivre(pastas, entrada.paiId, nome);
  return deps.pastas.criar(projetoId, entrada.paiId, nome);
}

export async function renomearPasta(deps: Deps, projetoId: string, pastaId: string, entrada: { nome: string }) {
  const { ator } = await contextoDocumentos(deps, projetoId);
  exigirOrganizarPastas(ator);
  const pastas = await buscarPasta(deps, projetoId, pastaId);
  const pasta = pastas.find((p) => p.id === pastaId)!;
  const nome = validarNomePasta(entrada.nome);
  garantirNomeLivre(pastas, pasta.paiId, nome, pastaId);
  await deps.pastas.renomear(pastaId, nome);
}

export async function excluirPasta(deps: Deps, projetoId: string, pastaId: string) {
  const { ator } = await contextoDocumentos(deps, projetoId);
  exigirOrganizarPastas(ator);
  const pastas = await buscarPasta(deps, projetoId, pastaId);
  // documentos que eu não vejo (Em progresso de outra equipe) também contam:
  // no Supabase, quem barra nesse caso é a chave estrangeira
  const documentos = await deps.documentos.listar(projetoId);
  if (pastas.some((p) => p.paiId === pastaId) || documentos.some((d) => d.pastaId === pastaId)) {
    throw new ErroConflito("Só é possível excluir pastas vazias.");
  }
  await deps.pastas.excluir(pastaId);
}

// ARQUIVOS -------------------------------------------------------------------

/** Guarda os bytes e devolve os dados da revisão. Se o passo seguinte falhar, apague com deps.arquivos.remover. */
async function guardarArquivo(deps: Deps, projetoId: string, usuarioId: string, arquivo: ArquivoRecebido) {
  const nomeArquivo = validarArquivo({ nome: arquivo.nome, tamanho: arquivo.conteudo.byteLength });
  const tipoMime = tipoMimeSeguro(nomeArquivo);
  // o nome original fica no banco; no armazenamento, um nome sem acentos nem espaços
  const ext = extensao(nomeArquivo);
  const caminho = `${projetoId}/${crypto.randomUUID()}${ext ? `.${ext}` : ""}`;
  await deps.arquivos.salvar(caminho, arquivo.conteudo, tipoMime);
  return { nomeArquivo, tipoMime, tamanho: arquivo.conteudo.byteLength, caminho, enviadoPorId: usuarioId };
}

/** Envia um arquivo novo: vira um documento Em progresso, com a revisão R01. */
export async function enviarDocumento(
  deps: Deps,
  projetoId: string,
  entrada: { pastaId: string | null; equipeId: string; arquivo: ArquivoRecebido },
): Promise<Documento> {
  const { usuarioId, equipes, ator } = await contextoDocumentos(deps, projetoId);
  if (!equipes.some((e) => e.id === entrada.equipeId)) throw new ErroNaoEncontrado("Equipe não encontrada.");
  const motivo = motivoParaNaoEnviar(entrada.equipeId, ator);
  if (motivo) throw new ErroPermissao(motivo);
  await buscarPasta(deps, projetoId, entrada.pastaId);

  const nomeArquivo = validarArquivo({ nome: entrada.arquivo.nome, tamanho: entrada.arquivo.conteudo.byteLength });
  const nome = nomeDoDocumento(nomeArquivo);
  garantirNomeDeDocumentoLivre(await deps.documentos.listar(projetoId), entrada.pastaId, nome);

  const revisao = await guardarArquivo(deps, projetoId, usuarioId, entrada.arquivo);
  try {
    return await deps.documentos.criar(
      { projetoId, pastaId: entrada.pastaId, equipeId: entrada.equipeId, nome },
      revisao,
    );
  } catch (erro) {
    await deps.arquivos.remover(revisao.caminho);
    throw erro;
  }
}

/** Envia uma nova revisão: mesmo formato de arquivo, e o documento volta para Em progresso. */
export async function enviarRevisao(deps: Deps, projetoId: string, documentoId: string, arquivo: ArquivoRecebido) {
  const { usuarioId, ator } = await contextoDocumentos(deps, projetoId);
  const documento = await buscarDocumentoVisivel(deps, projetoId, documentoId, ator);
  const motivo = motivoParaNaoEnviar(documento.equipeId, ator);
  if (motivo) throw new ErroPermissao(motivo);

  const nomeArquivo = validarArquivo({ nome: arquivo.nome, tamanho: arquivo.conteudo.byteLength });
  const esperada = extensao(revisaoAtual(documento).nomeArquivo);
  if (extensao(nomeArquivo) !== esperada) {
    throw new ErroConflito(`A nova revisão deve ser do mesmo tipo do documento (.${esperada}).`);
  }

  const revisao = await guardarArquivo(deps, projetoId, usuarioId, arquivo);
  try {
    return await deps.documentos.adicionarRevisao(documentoId, revisao);
  } catch (erro) {
    await deps.arquivos.remover(revisao.caminho);
    throw erro;
  }
}

/** Leva o documento ao próximo estado: Em progresso → Compartilhado → Publicado. */
export async function avancarEstado(deps: Deps, projetoId: string, documentoId: string) {
  const { ator } = await contextoDocumentos(deps, projetoId);
  const documento = await buscarDocumentoVisivel(deps, projetoId, documentoId, ator);
  const transicao = proximaTransicao(documento, ator);
  if (!transicao) throw new ErroConflito("O documento já está publicado.");
  if (!transicao.permitido) throw new ErroPermissao(transicao.motivo!);
  await deps.documentos.mudarEstado(documentoId, transicao.destino);
  return transicao.destino;
}
