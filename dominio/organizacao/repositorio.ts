import type { Marca } from "./marca";
import type {
  MembroOrganizacao,
  Organizacao,
  OrganizacaoComPapel,
  PapelOrganizacao,
} from "./organizacao";

// PORTA de persistência das organizações.
export interface OrganizacaoRepositorio {
  listarDoUsuario(usuarioId: string): Promise<OrganizacaoComPapel[]>;
  buscarPorId(id: string): Promise<Organizacao | null>;
  /** Quem cria vira admin, e a organização ganha os 3 papéis padrão. */
  criar(nome: string): Promise<Organizacao>;
  listarMembros(organizacaoId: string): Promise<MembroOrganizacao[]>;
  definirMembroPorEmail(organizacaoId: string, email: string, papel: PapelOrganizacao): Promise<void>;
  /** Quem sai da organização sai também de todos os projetos dela. */
  removerMembro(organizacaoId: string, usuarioId: string): Promise<void>;
  obterMarca(organizacaoId: string): Promise<Marca>;
  salvarMarca(organizacaoId: string, marca: Marca): Promise<void>;
}
