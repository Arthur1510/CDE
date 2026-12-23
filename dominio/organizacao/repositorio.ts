import type { Marca } from "./marca";
import type {
  Convite,
  MembroOrganizacao,
  Organizacao,
  OrganizacaoComPapel,
  PapelOrganizacao,
} from "./organizacao";

// PORTA de persistência das organizações.
export interface OrganizacaoRepositorio {
  listarDoUsuario(usuarioId: string): Promise<OrganizacaoComPapel[]>;
  buscarPorId(id: string): Promise<Organizacao | null>;
  listarMembros(organizacaoId: string): Promise<MembroOrganizacao[]>;
  /**
   * Quem já tem conta entra na hora. Quem não tem fica convidado, e entra ao
   * confirmar o cadastro com este e-mail.
   */
  definirMembroPorEmail(organizacaoId: string, email: string, papel: PapelOrganizacao): Promise<void>;
  listarConvites(organizacaoId: string): Promise<Convite[]>;
  cancelarConvite(organizacaoId: string, conviteId: string): Promise<void>;
  /** Quem sai da organização sai também de todos os projetos dela. */
  removerMembro(organizacaoId: string, usuarioId: string): Promise<void>;
  obterMarca(organizacaoId: string): Promise<Marca>;
  salvarMarca(organizacaoId: string, marca: Marca): Promise<void>;
}
