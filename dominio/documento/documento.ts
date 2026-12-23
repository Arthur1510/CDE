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

/** O que cada estado significa para quem usa o CDE. */
export const EXPLICACAO_ESTADO: Record<EstadoDocumento, string> = {
  wip: "Em progresso: a equipe ainda está trabalhando. As outras equipes não veem, só a coordenação.",
  compartilhado: "Compartilhado: todos do projeto veem, para coordenar. Ainda não é para usar na obra.",
  publicado: "Publicado: aprovado para uso em contratação e obra.",
};

/** Uma versão do arquivo. O número cresce a cada envio: 1, 2, 3… */
export type Revisao = {
  id: string;
  documentoId: string;
  numero: number;
  nomeArquivo: string;
  tipoMime: string;
  /** Tamanho do arquivo original, em bytes. */
  tamanho: number;
  /** Guardado com gzip: quem baixa precisa descompactar. */
  compactado: boolean;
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
  compactado: boolean;
  /** Espaço ocupado no armazenamento (igual a tamanho, se não compactado). */
  tamanhoGuardado: number;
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

const MB = 1024 * 1024;

/** O que pode ser GUARDADO: o limite por arquivo do plano gratuito do Supabase. */
export const TAMANHO_MAXIMO_ARQUIVO = 50 * MB;

/**
 * O que pode ser ESCOLHIDO, quando o arquivo é compactado antes do envio.
 * O limite existe porque o navegador compacta e descompacta na memória.
 */
export const TAMANHO_MAXIMO_COMPACTAVEL = 500 * MB;

/** IFC é texto e encolhe várias vezes. PDF, imagens e DWG já vêm compactados. */
export function deveCompactar(nomeArquivo: string): boolean {
  return extensao(nomeArquivo) === "ifc";
}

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
  if (!Number.isSafeInteger(arquivo.tamanho) || arquivo.tamanho < 0) throw new ErroValidacao("Arquivo inválido.");
  if (arquivo.tamanho === 0) throw new ErroValidacao("O arquivo está vazio.");
  const limite = deveCompactar(nome) ? TAMANHO_MAXIMO_COMPACTAVEL : TAMANHO_MAXIMO_ARQUIVO;
  if (arquivo.tamanho > limite) {
    throw new ErroValidacao(`O arquivo passa do limite de ${limite / MB} MB.`);
  }
  return nome;
}

/** Segunda checagem, com o tamanho do que vai para o armazenamento. */
export function validarTamanhoGuardado(tamanho: number, compactado: boolean): void {
  if (tamanho === 0) throw new ErroValidacao("O arquivo chegou vazio. Envie de novo.");
  if (tamanho > TAMANHO_MAXIMO_ARQUIVO) {
    throw new ErroValidacao(
      compactado
        ? `Mesmo compactado, o arquivo passa do limite de ${TAMANHO_MAXIMO_ARQUIVO / MB} MB.`
        : `O arquivo passa do limite de ${TAMANHO_MAXIMO_ARQUIVO / MB} MB.`,
    );
  }
}

/**
 * Onde o arquivo fica no armazenamento: <projeto>/<código aleatório>.<ext>.
 * O nome original fica no banco; aqui, nada de acentos nem espaços.
 */
export function novoCaminho(projetoId: string, nomeArquivo: string): string {
  // só letras e números: a extensão vem do nome que a pessoa escolheu
  const ext = extensao(nomeArquivo).replace(/[^a-z0-9]/g, "");
  return `${projetoId}/${crypto.randomUUID()}${ext ? `.${ext}` : ""}`;
}

/** O caminho volta pelo navegador depois do envio: confere que é um dos nossos. */
export function caminhoValido(projetoId: string, caminho: string): boolean {
  const prefixo = `${projetoId}/`;
  return caminho.startsWith(prefixo) && /^[0-9a-f-]{36}(\.[a-z0-9]+)?$/.test(caminho.slice(prefixo.length));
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
