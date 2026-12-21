"use server";

// CAMADA DE APRESENTAÇÃO: as actions só "traduzem" entre a web e a aplicação.
//   FormData  →  caso de uso  →  { erro } / revalidar / redirecionar
// Nenhuma regra de negócio e nenhum acesso a banco aqui.
// (Criar projeto fica em organizacoes/actions.ts: o projeto nasce dentro de uma organização.)

import { revalidatePath } from "next/cache";
import { definirMembro, editarProjeto, removerMembro } from "@/aplicacao/projeto/casos-de-uso";
import { deps } from "@/infra/container";
import { campo, erroParaEstado, type EstadoForm } from "@/lib/form";

export async function editarProjetoAction(
  projetoId: string,
  _estado: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  try {
    await editarProjeto(await deps(), projetoId, {
      nome: campo(formData, "nome"),
      descricao: campo(formData, "descricao"),
    });
  } catch (erro) {
    return erroParaEstado(erro);
  }

  revalidatePath(`/projetos/${projetoId}`);
  return { erro: null };
}

export async function definirMembroAction(
  projetoId: string,
  _estado: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  try {
    await definirMembro(await deps(), projetoId, {
      email: campo(formData, "email"),
      papelId: campo(formData, "papelId"),
    });
  } catch (erro) {
    return erroParaEstado(erro);
  }

  revalidatePath(`/projetos/${projetoId}`);
  return { erro: null };
}

export async function removerMembroAction(
  projetoId: string,
  usuarioId: string,
): Promise<EstadoForm> {
  try {
    await removerMembro(await deps(), projetoId, usuarioId);
  } catch (erro) {
    return erroParaEstado(erro);
  }

  revalidatePath(`/projetos/${projetoId}`);
  return { erro: null };
}
