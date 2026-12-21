"use server";

// Actions finas: FormData → caso de uso → { erro } / revalidar / redirecionar.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  criarOrganizacao,
  definirMembroOrganizacao,
  removerMembroOrganizacao,
} from "@/aplicacao/organizacao/casos-de-uso";
import { criarPapel, editarPapel, excluirPapel } from "@/aplicacao/permissao/casos-de-uso";
import { criarProjeto } from "@/aplicacao/projeto/casos-de-uso";
import { deps } from "@/infra/container";
import { campo, erroParaEstado, lista, type EstadoForm } from "@/lib/form";

export async function criarOrganizacaoAction(
  _estado: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  let id: string;
  try {
    ({ id } = await criarOrganizacao(await deps(), { nome: campo(formData, "nome") }));
  } catch (erro) {
    return erroParaEstado(erro);
  }
  revalidatePath("/organizacoes");
  // redirect() funciona lançando uma exceção especial: fica FORA do try/catch
  redirect(`/organizacoes/${id}`);
}

export async function criarProjetoAction(
  organizacaoId: string,
  _estado: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  let id: string;
  try {
    ({ id } = await criarProjeto(await deps(), organizacaoId, {
      codigo: campo(formData, "codigo"),
      nome: campo(formData, "nome"),
      descricao: campo(formData, "descricao"),
    }));
  } catch (erro) {
    return erroParaEstado(erro);
  }
  revalidatePath(`/organizacoes/${organizacaoId}`);
  redirect(`/projetos/${id}`);
}

export async function definirMembroOrganizacaoAction(
  organizacaoId: string,
  _estado: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  try {
    await definirMembroOrganizacao(await deps(), organizacaoId, {
      email: campo(formData, "email"),
      papel: campo(formData, "papel"),
    });
  } catch (erro) {
    return erroParaEstado(erro);
  }
  revalidatePath(`/organizacoes/${organizacaoId}`);
  return { erro: null };
}

export async function removerMembroOrganizacaoAction(
  organizacaoId: string,
  usuarioId: string,
): Promise<EstadoForm> {
  try {
    await removerMembroOrganizacao(await deps(), organizacaoId, usuarioId);
  } catch (erro) {
    return erroParaEstado(erro);
  }
  revalidatePath(`/organizacoes/${organizacaoId}`);
  return { erro: null };
}

export async function salvarPapelAction(
  organizacaoId: string,
  papelId: string | null,
  _estado: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  const entrada = {
    nome: campo(formData, "nome"),
    descricao: campo(formData, "descricao"),
    permissoes: lista(formData, "permissoes"),
  };
  try {
    const d = await deps();
    if (papelId) await editarPapel(d, organizacaoId, papelId, entrada);
    else await criarPapel(d, organizacaoId, entrada);
  } catch (erro) {
    return erroParaEstado(erro);
  }
  revalidatePath(`/organizacoes/${organizacaoId}/papeis`);
  return { erro: null };
}

export async function excluirPapelAction(
  organizacaoId: string,
  papelId: string,
): Promise<EstadoForm> {
  try {
    await excluirPapel(await deps(), organizacaoId, papelId);
  } catch (erro) {
    return erroParaEstado(erro);
  }
  revalidatePath(`/organizacoes/${organizacaoId}/papeis`);
  return { erro: null };
}
