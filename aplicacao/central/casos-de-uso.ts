// CASOS DE USO da central de acesso.

import { podeDefinirPrimeiroAdmin } from "@/dominio/central/central";
import { ErroConflito, ErroNaoEncontrado, ErroPermissao } from "@/dominio/compartilhado/erros";
import { normalizarEmail } from "@/dominio/compartilhado/usuario";
import { validarNomeOrganizacao } from "@/dominio/organizacao/organizacao";
import { exigirUsuario, type Deps } from "../dependencias";

/** Para o menu: mostra ou esconde a Central. */
export async function souDaCentral(deps: Deps): Promise<boolean> {
  return (await deps.sessao.usuarioAtualId()) !== null && deps.central.souDaCentral();
}

async function exigirCentral(deps: Deps): Promise<void> {
  await exigirUsuario(deps.sessao);
  if (!(await deps.central.souDaCentral())) {
    throw new ErroPermissao("Apenas a Central pode fazer isso.");
  }
}

async function buscar(deps: Deps, organizacaoId: string) {
  const org = (await deps.central.listarOrganizacoes()).find((o) => o.id === organizacaoId);
  if (!org) throw new ErroNaoEncontrado("Organização não encontrada.");
  return org;
}

export async function listarOrganizacoesDaCentral(deps: Deps) {
  await exigirCentral(deps);
  return deps.central.listarOrganizacoes();
}

export async function criarOrganizacao(deps: Deps, entrada: { nome: string; emailAdmin: string }) {
  await exigirCentral(deps);
  return deps.central.criarOrganizacao(
    validarNomeOrganizacao(entrada.nome),
    normalizarEmail(entrada.emailAdmin),
  );
}

export async function definirPrimeiroAdmin(deps: Deps, organizacaoId: string, emailBruto: string) {
  await exigirCentral(deps);
  const email = normalizarEmail(emailBruto);
  if (!podeDefinirPrimeiroAdmin(await buscar(deps, organizacaoId))) {
    throw new ErroConflito("Esta organização já tem administrador. Só ele pode convidar outras pessoas.");
  }
  await deps.central.definirPrimeiroAdmin(organizacaoId, email);
}

/** Suspender não apaga nada: tira o acesso até reativar. */
export async function definirSuspensao(deps: Deps, organizacaoId: string, suspensa: boolean) {
  await exigirCentral(deps);
  await buscar(deps, organizacaoId);
  await deps.central.definirSuspensao(organizacaoId, suspensa);
}
