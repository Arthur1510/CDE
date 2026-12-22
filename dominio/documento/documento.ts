import { ErroConflito, ErroValidacao } from "../compartilhado/erros";
import type { Pessoa } from "../compartilhado/usuario";
import type { Papel } from "../permissao/papel";
import { temPermissao } from "../permissao/papel";

/**
 * ESTADOS DO DOCUMENTO no ambiente comum de dados (ISO 19650):
 *   wip           → Em progresso: só a equipe que produz enxerga
 *   compartilhado → liberado para as outras equipes coordenarem
 *   publicado     → aprovado para uso (construção, contratação…)
 * Toda revisão nova volta o documento para "Em progresso".
 * (O estado "Arquivado" da norma fica para depois.)
 */
export const ESTADOS_DOCUMENTO = ["wip", "compartilhado", "publicado"] as const;
export type EstadoDocumento = (typeof ESTADOS_DOCUMENTO)[number];

export const ROTULO_ESTADO: Record<EstadoDocumento, string> = {
  wip: "Em progresso",
  compartilhado: "Compartilhado",
  publicado: "Publicado",
};

/** Uma versão do arquivo. O número cresce a cada envio: 1, 2, 3… */
export type Revisao = {
  id: string;
  documentoId: string;
  numero: number;
  nomeArquivo: string;
  tipoMime: string;
  tamanho: number;
  /** Onde o arquivo está no armazenamento (a infraestrutura decide o formato). */
  caminho: string;
  enviadoPor: Pessoa;
  enviadoEm: string; // ISO 8601
};

/**
 * DOCUMENTO: um "container de informação" com nome, estado, a equipe que
 * o produz (originadora) e a lista de revisões (da mais antiga à mais nova).
 */
export type Documento = {
  id: string;
  projetoId: string;
  pastaId: string | null;
  equipeId: string;
  nome: string;
  estado: EstadoDocumento;
  revisoes: Revisao[];
};

/** Dados de uma revisão nova, antes de o repositório dar id, número e data. */
export type DadosRevisao = {
  nomeArquivo: string;
  tipoMime: string;
  tamanho: number;
  caminho: string;
  enviadoPorId: string;
};

export function revisaoAtual(documento: Documento): Revisao {
  return documento.revisoes[documento.revisoes.length - 1];
}

/** Ex.: 3 → "R03". */
export function rotuloRevisao(numero: number): string {
  return `R${String(numero).padStart(2, "0")}`;
}

// ARQUIVOS -------------------------------------------------------------

/** 50 MB: o limite do corpo das Server Actions (next.config.ts) tem de ser maior. */
export const TAMANHO_MAXIMO_ARQUIVO = 50 * 1024 * 1024;

/** Como o arquivo pode ser aberto no navegador. */
export type FormatoArquivo = "pdf" | "imagem" | "ifc" | "outro";

const EXTENSOES: Record<string, FormatoArquivo> = {
  pdf: "pdf",
  png: "imagem",
  jpg: "imagem",
  jpeg: "imagem",
  webp: "imagem",
  ifc: "ifc",
};

export function extensao(nomeArquivo: string): string {
  const ponto = nomeArquivo.lastIndexOf(".");
  return ponto < 0 ? "" : nomeArquivo.slice(ponto + 1).toLowerCase();
}

export function formatoDoArquivo(nomeArquivo: string): FormatoArquivo {
  return EXTENSOES[extensao(nomeArquivo)] ?? "outro";
}

/** Qual visualizador abre o formato: 2D (pranchas, imagens), 3D (modelos) ou nenhum. */
export function tipoDeVisualizacao(formato: FormatoArquivo): "2d" | "3d" | null {
  if (formato === "pdf" || formato === "imagem") return "2d";
  if (formato === "ifc") return "3d";
  return null;
}

/** O tipo MIME que o servidor devolve ao baixar (não confiamos no que o navegador mandou). */
export function tipoMimeSeguro(nomeArquivo: string): string {
  switch (extensao(nomeArquivo)) {
    case "pdf":
      return "application/pdf";
    case "png":
      return "image/png";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "webp":
      return "image/webp";
    case "ifc":
      return "application/x-step";
    default:
      return "application/octet-stream";
  }
}

/** Valida o arquivo enviado e devolve o nome limpo (sem pastas no meio). */
export function validarArquivo(arquivo: { nome: string; tamanho: number }): string {
  // alguns navegadores mandam "C:\fakepath\planta.pdf"
  const nome = arquivo.nome.split(/[\\/]/).pop()!.trim();
  if (!nome) throw new ErroValidacao("Escolha um arquivo.");
  if (nome.length > 160) throw new ErroValidacao("O nome do arquivo pode ter no máximo 160 caracteres.");
  if (arquivo.tamanho === 0) throw new ErroValidacao("O arquivo está vazio.");
  if (arquivo.tamanho > TAMANHO_MAXIMO_ARQUIVO) {
    throw new ErroValidacao(`O arquivo passa do limite de ${TAMANHO_MAXIMO_ARQUIVO / 1024 / 1024} MB.`);
  }
  return nome;
}

/** O nome do documento nasce do arquivo, sem a extensão: "planta-baixa.pdf" → "planta-baixa". */
export function nomeDoDocumento(nomeArquivo: string): string {
  const ponto = nomeArquivo.lastIndexOf(".");
  return (ponto > 0 ? nomeArquivo.slice(0, ponto) : nomeArquivo).slice(0, 120);
}

/** Regra: na mesma pasta não há dois documentos com o mesmo nome; o certo é enviar uma revisão. */
export function garantirNomeDeDocumentoLivre(documentos: Documento[], pastaId: string | null, nome: string): void {
  if (documentos.some((d) => d.pastaId === pastaId && d.nome.toLowerCase() === nome.toLowerCase())) {
    throw new ErroConflito(`Já existe um documento "${nome}" nesta pasta. Envie o arquivo como nova revisão dele.`);
  }
}

// QUEM PODE O QUÊ --------------------------------------------------------

/** Quem sou eu em relação a um documento: meu papel no projeto e minhas equipes. */
export type Ator = { papel: Papel; equipesIds: string[] };

/**
 * Regra de visibilidade da ISO 19650: o que está Em progresso só é visto
 * pela equipe que o produz, ou por quem tem documento.ver_wip_outras_equipes.
 */
export function podeVerDocumento(documento: Documento, ator: Ator): boolean {
  return (
    documento.estado !== "wip" ||
    ator.equipesIds.includes(documento.equipeId) ||
    temPermissao(ator.papel, "documento.ver_wip_outras_equipes")
  );
}

/** Enviar (documento novo ou revisão) exige documento.enviar E ser da equipe originadora. */
export function motivoParaNaoEnviar(equipeId: string, ator: Ator): string | null {
  if (!temPermissao(ator.papel, "documento.enviar")) return "Você não tem permissão para enviar documentos.";
  if (!ator.equipesIds.includes(equipeId)) return "Só membros da equipe originadora enviam arquivos por ela.";
  return null;
}

/**
 * Para onde o documento pode ir agora, e se o ator pode levá-lo:
 *   Em progresso → Compartilhado: documento.compartilhar, sendo da equipe
 *   Compartilhado → Publicado:    documento.publicar (aprovação; de qualquer equipe)
 */
export function proximaTransicao(
  documento: Documento,
  ator: Ator,
): { destino: EstadoDocumento; permitido: boolean; motivo: string | null } | null {
  if (documento.estado === "wip") {
    const motivo = !temPermissao(ator.papel, "documento.compartilhar")
      ? "Você não tem permissão para compartilhar documentos."
      : !ator.equipesIds.includes(documento.equipeId)
        ? "Só a equipe originadora compartilha o próprio trabalho."
        : null;
    return { destino: "compartilhado", permitido: !motivo, motivo };
  }
  if (documento.estado === "compartilhado") {
    const motivo = temPermissao(ator.papel, "documento.publicar")
      ? null
      : "Você não tem permissão para publicar documentos.";
    return { destino: "publicado", permitido: !motivo, motivo };
  }
  return null;
}
