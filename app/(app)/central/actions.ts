"use server";

import { revalidatePath } from "next/cache";
import { criarOrganizacao, definirPrimeiroAdmin, definirSuspensao } from "@/aplicacao/central/casos-de-uso";
import type { Deps } from "@/aplicacao/dependencias";
import { deps } from "@/infra/container";
import { erroParaEstado, type EstadoForm } from "@/lib/form";

async function executar(acao: (d: Deps) => Promise<unknown>): Promise<EstadoForm> {
  try {
    await acao(await deps());
  } catch (erro) {
    return erroParaEstado(erro);
  }
  // A suspensão muda o que aparece em todo o app, não só nesta tela.
  revalidatePath("/", "layout");
  return { erro: null };
}

// String() porque uma Server Action é um endereço público: o tipo do
// TypeScript não garante o que chega de fora.
export async function criarOrganizacaoAction(nome: string, emailAdmin: string) {
  return executar((d) => criarOrganizacao(d, { nome: String(nome), emailAdmin: String(emailAdmin) }));
}

export async function definirPrimeiroAdminAction(organizacaoId: string, email: string) {
  return executar((d) => definirPrimeiroAdmin(d, String(organizacaoId), String(email)));
}

export async function definirSuspensaoAction(organizacaoId: string, suspensa: boolean) {
  return executar((d) => definirSuspensao(d, String(organizacaoId), suspensa === true));
}
