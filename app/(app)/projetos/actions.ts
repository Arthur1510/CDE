"use server";

// CAMADA DE APRESENTAÇÃO: as actions só "traduzem" entre a web e a aplicação.
//   FormData  →  caso de uso  →  { erro } / revalidar / redirecionar
// Nenhuma regra de negócio e nenhum acesso a banco aqui.
// (Criar projeto fica em organizacoes/actions.ts: o projeto nasce dentro de uma organização.)

import { revalidatePath } from "next/cache";
import {
  adicionarMembroEquipe,
  criarEquipe,
  excluirEquipe,
  removerMembroEquipe,
  renomearEquipe,
} from "@/aplicacao/equipe/casos-de-uso";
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

  revalidatePath(`/projetos/${projetoId}`, "layout");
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

  revalidatePath(`/projetos/${projetoId}`, "layout");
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

  revalidatePath(`/projetos/${projetoId}`, "layout");
  return { erro: null };
}

// EQUIPES -------------------------------------------------------------

/** Roda um caso de uso do projeto e devolve o estado do formulário. */
async function executar(projetoId: string, acao: () => Promise<unknown>): Promise<EstadoForm> {
  try {
    await acao();
  } catch (erro) {
    return erroParaEstado(erro);
  }
  revalidatePath(`/projetos/${projetoId}`, "layout");
  return { erro: null };
}

export async function criarEquipeAction(
  projetoId: string,
  _estado: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  return executar(projetoId, async () =>
    criarEquipe(await deps(), projetoId, {
      codigo: campo(formData, "codigo"),
      nome: campo(formData, "nome"),
    }),
  );
}

export async function renomearEquipeAction(
  projetoId: string,
  equipeId: string,
  _estado: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  return executar(projetoId, async () =>
    renomearEquipe(await deps(), projetoId, equipeId, { nome: campo(formData, "nome") }),
  );
}

export async function excluirEquipeAction(projetoId: string, equipeId: string): Promise<EstadoForm> {
  return executar(projetoId, async () => excluirEquipe(await deps(), projetoId, equipeId));
}

export async function adicionarMembroEquipeAction(
  projetoId: string,
  equipeId: string,
  _estado: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  return executar(projetoId, async () =>
    adicionarMembroEquipe(await deps(), projetoId, equipeId, campo(formData, "usuarioId")),
  );
}

export async function removerMembroEquipeAction(
  projetoId: string,
  equipeId: string,
  usuarioId: string,
): Promise<EstadoForm> {
  return executar(projetoId, async () =>
    removerMembroEquipe(await deps(), projetoId, equipeId, usuarioId),
  );
}
