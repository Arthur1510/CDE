import type { DadosEquipe, Equipe } from "./equipe";

// PORTA de persistência das equipes de um projeto.
export interface EquipeRepositorio {
  /** Equipes do projeto, ordenadas pelo código, cada uma com seus membros. */
  listar(projetoId: string): Promise<Equipe[]>;
  /** Lança ErroConflito se o código já existir no projeto. */
  criar(projetoId: string, dados: DadosEquipe): Promise<Equipe>;
  /** Só o nome muda: o código vira originador nos documentos e é fixo. */
  renomear(equipeId: string, nome: string): Promise<void>;
  excluir(equipeId: string): Promise<void>;
  adicionarMembro(projetoId: string, equipeId: string, usuarioId: string): Promise<void>;
  removerMembro(equipeId: string, usuarioId: string): Promise<void>;
}
