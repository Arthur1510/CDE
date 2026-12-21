import type { DadosPapel, Papel } from "./papel";

// PORTA de persistência dos papéis de uma organização.
export interface PapelRepositorio {
  listar(organizacaoId: string): Promise<Papel[]>;
  /** Cria (papelId = null) ou atualiza um papel. Devolve o id. Lança ErroConflito se o nome já existir. */
  salvar(organizacaoId: string, papelId: string | null, dados: DadosPapel): Promise<string>;
  /** Lança ErroConflito se o papel estiver em uso. */
  excluir(papelId: string): Promise<void>;
}
