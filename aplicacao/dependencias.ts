import { ErroNaoAutenticado, ErroNaoEncontrado } from "@/dominio/compartilhado/erros";
import type { CentralRepositorio } from "@/dominio/central/repositorio";
import type { Sessao } from "@/dominio/compartilhado/sessao";
import type {
  ArmazenamentoArquivos,
  ArmazenamentoDocumentos,
  DocumentoRepositorio,
  PastaRepositorio,
} from "@/dominio/documento/repositorio";
import type { EquipeRepositorio } from "@/dominio/equipe/repositorio";
import type { MembroOrganizacao, PapelOrganizacao } from "@/dominio/organizacao/organizacao";
import type { OrganizacaoRepositorio } from "@/dominio/organizacao/repositorio";
import type { Papel } from "@/dominio/permissao/papel";
import type { PapelRepositorio } from "@/dominio/permissao/repositorio";
import { papelDe, type Membro } from "@/dominio/projeto/membro";
import type { Projeto } from "@/dominio/projeto/projeto";
import type { MembroRepositorio, ProjetoRepositorio } from "@/dominio/projeto/repositorios";

/** Tudo de que os casos de uso precisam. Injetado de fora (infra/container.ts). */
export type Deps = {
  sessao: Sessao;
  central: CentralRepositorio;
  organizacoes: OrganizacaoRepositorio;
  papeis: PapelRepositorio;
  projetos: ProjetoRepositorio;
  membros: MembroRepositorio;
  equipes: EquipeRepositorio;
  pastas: PastaRepositorio;
  documentos: DocumentoRepositorio;
  /** Arquivos das revisões dos documentos. */
  arquivos: ArmazenamentoDocumentos;
  /** Logos das organizações (separado: outras regras de acesso). */
  logos: ArmazenamentoArquivos;
};

export async function exigirUsuario(sessao: Sessao): Promise<string> {
  const id = await sessao.usuarioAtualId();
  if (!id) throw new ErroNaoAutenticado();
  return id;
}

/** Suspensa pela Central: ninguém entra, nem os administradores. */
async function exigirAtiva(deps: Deps, organizacaoId: string): Promise<void> {
  const organizacao = await deps.organizacoes.buscarPorId(organizacaoId);
  if (organizacao?.suspensa) {
    throw new ErroNaoEncontrado("O acesso a esta organização está suspenso.");
  }
}

/**
 * Quem sou eu nesta organização. Quem não é membro recebe "não encontrado",
 * para não revelar que a organização existe.
 */
export async function contextoNaOrganizacao(
  deps: Deps,
  organizacaoId: string,
): Promise<{ usuarioId: string; membros: MembroOrganizacao[]; meuPapel: PapelOrganizacao }> {
  const usuarioId = await exigirUsuario(deps.sessao);
  const [membros] = await Promise.all([
    deps.organizacoes.listarMembros(organizacaoId),
    exigirAtiva(deps, organizacaoId),
  ]);
  const meuPapel = membros.find((m) => m.usuarioId === usuarioId)?.papel;
  if (!meuPapel) throw new ErroNaoEncontrado("Organização não encontrada.");
  return { usuarioId, membros, meuPapel };
}

/** Quem sou eu neste projeto (mesma lógica de "não encontrado"). */
export async function contextoNoProjeto(
  deps: Deps,
  projetoId: string,
): Promise<{ usuarioId: string; projeto: Projeto; membros: Membro[]; meuPapel: Papel }> {
  const usuarioId = await exigirUsuario(deps.sessao);
  const [projeto, membros] = await Promise.all([
    deps.projetos.buscarPorId(projetoId),
    deps.membros.listar(projetoId),
  ]);
  const meuPapel = papelDe(membros, usuarioId);
  if (!projeto || !meuPapel) throw new ErroNaoEncontrado("Projeto não encontrado.");
  await exigirAtiva(deps, projeto.organizacaoId);
  return { usuarioId, projeto, membros, meuPapel };
}
