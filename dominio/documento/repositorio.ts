import type { DadosRevisao, Documento, EstadoDocumento, Revisao } from "./documento";
import type { Pasta } from "./pasta";

// PORTAS de persistência dos documentos do projeto.

export interface PastaRepositorio {
  /** Todas as pastas do projeto (a árvore é montada em memória). */
  listar(projetoId: string): Promise<Pasta[]>;
  /** Lança ErroConflito se já houver uma pasta com esse nome no mesmo lugar. */
  criar(projetoId: string, paiId: string | null, nome: string): Promise<Pasta>;
  renomear(pastaId: string, nome: string): Promise<void>;
  /** Lança ErroConflito se a pasta tiver subpastas ou documentos. */
  excluir(pastaId: string): Promise<void>;
}

export interface DocumentoRepositorio {
  /**
   * Todos os documentos do projeto que o banco deixar ver, com as revisões.
   * Prova de conceito: projetos grandes vão precisar de paginação por pasta.
   */
  listar(projetoId: string): Promise<Documento[]>;
  buscarPorId(documentoId: string): Promise<Documento | null>;
  /** Cria o documento (Em progresso) já com a revisão 1. */
  criar(
    dados: { projetoId: string; pastaId: string | null; equipeId: string; nome: string },
    revisao: DadosRevisao,
  ): Promise<Documento>;
  /** Acrescenta a próxima revisão e volta o documento para Em progresso. */
  adicionarRevisao(documentoId: string, revisao: DadosRevisao): Promise<Revisao>;
  mudarEstado(documentoId: string, estado: EstadoDocumento): Promise<void>;
}

/**
 * PORTA do armazenamento de arquivos (bytes). Hoje: memória (mock) ou
 * Supabase Storage. Quem decide o caminho é o caso de uso.
 */
export interface ArmazenamentoArquivos {
  salvar(caminho: string, conteudo: Uint8Array, tipoMime: string): Promise<void>;
  /** null se o arquivo não existir (ou o usuário não puder lê-lo). */
  ler(caminho: string): Promise<Uint8Array | null>;
  remover(caminho: string): Promise<void>;
}
