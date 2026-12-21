// PORTAS (interfaces) de persistência do módulo Projeto.
// O domínio e os casos de uso só conhecem estas interfaces;
// a implementação concreta mora em infra/ (hoje, Supabase).

import type { Membro } from "./membro";
import type { DadosNovoProjeto, DadosProjeto, Projeto, ProjetoComPapel } from "./projeto";

export interface ProjetoRepositorio {
  /** Projetos da organização dos quais o usuário participa. */
  listarDoUsuario(organizacaoId: string, usuarioId: string): Promise<ProjetoComPapel[]>;
  buscarPorId(id: string): Promise<Projeto | null>;
  /** Lança ErroConflito se o código já existir na organização. Quem cria vira Administrador. */
  criar(organizacaoId: string, dados: DadosNovoProjeto): Promise<Projeto>;
  atualizar(id: string, dados: DadosProjeto): Promise<void>;
}

export interface MembroRepositorio {
  listar(projetoId: string): Promise<Membro[]>;
  /** Adiciona o usuário com esse e-mail ou troca o papel, se já for membro. */
  definirPorEmail(projetoId: string, email: string, papelId: string): Promise<void>;
  remover(projetoId: string, usuarioId: string): Promise<void>;
}
