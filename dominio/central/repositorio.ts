import type { OrganizacaoNaCentral } from "./central";

// PORTA da central de acesso.
export interface CentralRepositorio {
  /** O usuário logado faz parte da Central? */
  souDaCentral(): Promise<boolean>;
  listarOrganizacoes(): Promise<OrganizacaoNaCentral[]>;
  /** Cria com os 3 papéis padrão. Quem cria não vira membro: o administrador é o do e-mail. */
  criarOrganizacao(nome: string, emailAdmin: string): Promise<{ id: string }>;
  /** Substitui o convite de administrador que ainda não foi aceito. */
  definirPrimeiroAdmin(organizacaoId: string, email: string): Promise<void>;
  definirSuspensao(organizacaoId: string, suspensa: boolean): Promise<void>;
}
