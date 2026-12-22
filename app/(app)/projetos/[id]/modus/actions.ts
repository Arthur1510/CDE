"use server";

// Action extra da prova de conceito Modus: a tabela do Modus não aceita
// botões nas células, então "remover" escolhe a pessoa num select.

import { revalidatePath } from "next/cache";
import { removerMembro } from "@/aplicacao/projeto/casos-de-uso";
import { deps } from "@/infra/container";
import { campo, erroParaEstado, type EstadoForm } from "@/lib/form";

export async function removerMembroEscolhidoAction(
  projetoId: string,
  _estado: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  try {
    await removerMembro(await deps(), projetoId, campo(formData, "usuarioId"));
  } catch (erro) {
    return erroParaEstado(erro);
  }
  revalidatePath(`/projetos/${projetoId}`, "layout");
  return { erro: null };
}
