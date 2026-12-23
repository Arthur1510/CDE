// CASOS DE USO dos documentos do projeto: pastas, envio de arquivos,
// revisões e a passagem pelos estados da ISO 19650.

import { ErroConflito, ErroNaoEncontrado, ErroPermissao, ErroValidacao } from "@/dominio/compartilhado/erros";
import {
  caminhoValido,
  deveCompactar,
  ESTADOS_DOCUMENTO,
  extensao,
  formatoDoArquivo,
  garantirNomeDeDocumentoLivre,
  motivoParaNaoEnviar,
  nomeDoDocumento,
  novoCaminho,
  podeVerDocumento,
  proximaTransicao,
  revisaoAtual,
  tipoDeVisualizacao,
  tipoMimeSeguro,
  validarArquivo,
  validarTamanhoGuardado,
  type Ator,
  type DadosRevisao,
  type Documento,
} from "@/dominio/documento/documento";
import { caminhoDaPasta, garantirNomeLivre, PASTA_COM_CONTEUDO, pastasEmOrdem, validarNomePasta } from "@/dominio/documento/pasta";
import { equipesDoUsuario } from "@/dominio/equipe/equipe";
import { temPermissao } from "@/dominio/permissao/papel";
import { contextoNoProjeto, type Deps } from "../dependencias";

/** O arquivo que a pessoa escolheu. Os bytes não passam por aqui. */
export type ArquivoEscolhido = { nome: string; tamanho: number };

/** O que o navegador enviou ao armazenamento, no caminho dado por prepararEnvio. */
export type ArquivoEnviado = ArquivoEscolhido & { caminho: string; compactado: boolean };

/** Para onde o arquivo vai: um documento novo ou a próxima revisão de um que já existe. */
export type AlvoDoEnvio =
  | { tipo: "documento"; pastaId: string | null; equipeId: string }
  | { tipo: "revisao"; documentoId: string };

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

/**
 * Tudo o que a tela de documentos mostra. Com uma pasta aberta, traz os
 * documentos dela e das pastas de dentro; sem pasta (null), os do projeto todo.
 */
export async function navegarDocumentos(deps: Deps, projetoId: string, pastaId: string | null) {
  const { projeto, meuPapel, equipes, minhasEquipes, ator } = await contextoDocumentos(deps, projetoId);
  const [pastas, todos] = await Promise.all([buscarPasta(deps, projetoId, pastaId), deps.documentos.listar(projetoId)]);
  const mostradas = new Set([pastaId, ...pastasEmOrdem(pastas, pastaId).map((p) => p.id)]);
  const possoOrganizarPastas = temPermissao(meuPapel, "documento.enviar");

  return {
    projeto,
    pastas,
    caminho: caminhoDaPasta(pastas, pastaId),
    documentos: todos
      .filter((d) => mostradas.has(d.pastaId) && podeVerDocumento(d, ator))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    equipes,
    minhasEquipes,
    /** Por que não posso enviar: falta a permissão no papel ou falta estar numa equipe. */
    impedimentoDeEnvio: !possoOrganizarPastas
      ? ("papel" as const)
      : minhasEquipes.length === 0
        ? ("equipe" as const)
        : null,
    possoOrganizarPastas,
    possoGerenciarEquipes: temPermissao(meuPapel, "membros.gerenciar"),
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
  const { projeto, membros, equipes, ator } = await contextoDocumentos(deps, projetoId);
  const documento = await buscarDocumentoVisivel(deps, projetoId, documentoId, ator);
  const revisao =
    numeroRevisao === undefined
      ? revisaoAtual(documento)
      : documento.revisoes.find((r) => r.numero === numeroRevisao);
  if (!revisao) throw new ErroNaoEncontrado("Revisão não encontrada.");

  const transicao = proximaTransicao(documento, ator);
  // quem pode dar o próximo passo: a mesma regra, aplicada a cada membro
  const quemPode = membros
    .filter((m) => {
      const equipesIds = equipesDoUsuario(equipes, m.usuarioId).map((e) => e.id);
      return proximaTransicao(documento, { papel: m.papel, equipesIds })?.permitido;
    })
    .map(({ usuarioId, nome, email }) => ({ usuarioId, nome, email }));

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
    transicao: transicao && { ...transicao, quemPode },
    possoEnviarRevisao: motivoParaNaoEnviar(documento.equipeId, ator) === null,
  };
}

/**
 * De onde baixar o arquivo de uma revisão. O endereço vale poucos minutos e
 * só é criado depois de conferir que a pessoa pode ver o documento.
 */
export async function linkDaRevisao(deps: Deps, documentoId: string, numero: number, baixar: boolean) {
  const documento = await deps.documentos.buscarPorId(documentoId);
  if (!documento) throw new ErroNaoEncontrado("Documento não encontrado.");
  // confere que sou do projeto e posso ver o documento (o projeto vem do próprio documento)
  const { ator } = await contextoDocumentos(deps, documento.projetoId);
  await buscarDocumentoVisivel(deps, documento.projetoId, documentoId, ator);

  const revisao = documento.revisoes.find((r) => r.numero === numero);
  if (!revisao) throw new ErroNaoEncontrado("Revisão não encontrada.");
  // compactado não abre direto no navegador: sempre baixa, com ".gz" no nome
  const { compactado, nomeArquivo } = revisao;
  const baixarComo = compactado ? `${nomeArquivo}.gz` : baixar ? nomeArquivo : null;
  const url = await deps.arquivos.urlTemporaria(revisao.caminho, baixarComo);
  if (!url) throw new ErroNaoEncontrado("Arquivo não encontrado.");
  return { url, nomeArquivo, compactado };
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
    throw new ErroConflito(PASTA_COM_CONTEUDO);
  }
  await deps.pastas.excluir(pastaId);
}

// ENVIO DE ARQUIVOS ----------------------------------------------------------
// Em três passos, porque o arquivo vai do navegador direto ao armazenamento:
//   1. prepararEnvio: confere tudo e diz para onde mandar;
//   2. o navegador envia (infra/navegador/envio.ts);
//   3. concluirEnvio: confere DE NOVO (o tempo passou, e o que volta do
//      navegador pode ter sido adulterado) e só então registra a revisão.

/** As regras de um envio, iguais nos passos 1 e 3. Devolve o nome limpo do arquivo. */
async function conferirEnvio(deps: Deps, projetoId: string, alvo: AlvoDoEnvio, arquivo: ArquivoEscolhido) {
  const { usuarioId, equipes, ator } = await contextoDocumentos(deps, projetoId);

  if (alvo.tipo === "documento") {
    if (!equipes.some((e) => e.id === alvo.equipeId)) throw new ErroNaoEncontrado("Equipe não encontrada.");
    const motivo = motivoParaNaoEnviar(alvo.equipeId, ator);
    if (motivo) throw new ErroPermissao(motivo);
    await buscarPasta(deps, projetoId, alvo.pastaId);
    const nomeArquivo = validarArquivo(arquivo);
    garantirNomeDeDocumentoLivre(
      await deps.documentos.listar(projetoId),
      alvo.pastaId,
      nomeDoDocumento(nomeArquivo),
    );
    return { usuarioId, nomeArquivo };
  }

  const documento = await buscarDocumentoVisivel(deps, projetoId, alvo.documentoId, ator);
  const motivo = motivoParaNaoEnviar(documento.equipeId, ator);
  if (motivo) throw new ErroPermissao(motivo);
  const nomeArquivo = validarArquivo(arquivo);
  const esperada = extensao(revisaoAtual(documento).nomeArquivo);
  if (extensao(nomeArquivo) !== esperada) {
    throw new ErroConflito(`A nova revisão deve ser do mesmo tipo do documento (.${esperada}).`);
  }
  return { usuarioId, nomeArquivo };
}

/** Passo 1: a pessoa pode enviar este arquivo? Se sim, para onde. */
export async function prepararEnvio(deps: Deps, projetoId: string, alvo: AlvoDoEnvio, arquivo: ArquivoEscolhido) {
  const { nomeArquivo } = await conferirEnvio(deps, projetoId, alvo, arquivo);
  const caminho = novoCaminho(projetoId, nomeArquivo);
  return { caminho, destino: deps.arquivos.destinoDoEnvio(caminho) };
}

/**
 * Passo 3: o arquivo chegou? Vira um documento Em progresso (R01) ou a
 * próxima revisão, e nesse caso o documento volta para Em progresso.
 */
export async function concluirEnvio(
  deps: Deps,
  projetoId: string,
  alvo: AlvoDoEnvio,
  arquivo: ArquivoEnviado,
): Promise<Documento> {
  await exigirCaminhoLivre(deps, projetoId, arquivo.caminho);
  try {
    const { usuarioId, nomeArquivo } = await conferirEnvio(deps, projetoId, alvo, arquivo);
    if (arquivo.compactado && !deveCompactar(nomeArquivo)) {
      throw new ErroValidacao("Este tipo de arquivo não é compactado.");
    }
    const tamanhoGuardado = await deps.arquivos.tamanhoGuardado(arquivo.caminho);
    if (tamanhoGuardado === null) throw new ErroNaoEncontrado("O arquivo não chegou ao armazenamento. Envie de novo.");
    validarTamanhoGuardado(tamanhoGuardado, arquivo.compactado);

    const revisao: DadosRevisao = {
      nomeArquivo,
      tipoMime: tipoMimeSeguro(nomeArquivo),
      // sem compactação, vale o tamanho medido, não o que o navegador informou
      tamanho: arquivo.compactado ? arquivo.tamanho : tamanhoGuardado,
      compactado: arquivo.compactado,
      tamanhoGuardado,
      caminho: arquivo.caminho,
      enviadoPorId: usuarioId,
    };
    if (alvo.tipo === "documento") {
      const { pastaId, equipeId } = alvo;
      return await deps.documentos.criar({ projetoId, pastaId, equipeId, nome: nomeDoDocumento(nomeArquivo) }, revisao);
    }
    await deps.documentos.adicionarRevisao(alvo.documentoId, revisao);
    return (await deps.documentos.buscarPorId(alvo.documentoId))!;
  } catch (erro) {
    // não virou revisão: não deixa o arquivo ocupando espaço
    await deps.arquivos.remover(arquivo.caminho);
    throw erro;
  }
}

/** O envio falhou ou foi cancelado no navegador: apaga o que tiver chegado. */
export async function descartarEnvio(deps: Deps, projetoId: string, caminho: string): Promise<void> {
  await exigirCaminhoLivre(deps, projetoId, caminho);
  await deps.arquivos.remover(caminho);
}

/** O caminho é deste projeto e nenhuma revisão o usa (o banco também confere). */
async function exigirCaminhoLivre(deps: Deps, projetoId: string, caminho: string) {
  await contextoNoProjeto(deps, projetoId);
  if (!caminhoValido(projetoId, caminho)) throw new ErroValidacao("Envio inválido. Envie o arquivo de novo.");
  const documentos = await deps.documentos.listar(projetoId);
  if (documentos.some((d) => d.revisoes.some((r) => r.caminho === caminho))) {
    throw new ErroConflito("Este arquivo já foi registrado.");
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
