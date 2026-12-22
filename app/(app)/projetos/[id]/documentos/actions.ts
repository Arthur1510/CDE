"use server";

// Actions dos documentos: FormData → caso de uso → { erro } / revalidar.
// O arquivo chega como File (campo "arquivo") e vira bytes aqui; os casos
// de uso não conhecem File nem FormData.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  avancarEstado,
  criarPasta,
  enviarDocumento,
  enviarRevisao,
  excluirPasta,
  renomearPasta,
} from "@/aplicacao/documento/casos-de-uso";
import { ErroValidacao } from "@/dominio/compartilhado/erros";
import { deps } from "@/infra/container";
import { campo, erroParaEstado, type EstadoForm } from "@/lib/form";

async function arquivoDoFormulario(formData: FormData) {
  const arquivo = formData.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) throw new ErroValidacao("Escolha um arquivo.");
  return { nome: arquivo.name, conteudo: new Uint8Array(await arquivo.arrayBuffer()) };
}

async function executar(projetoId: string, acao: () => Promise<unknown>): Promise<EstadoForm> {
  try {
    await acao();
  } catch (erro) {
    return erroParaEstado(erro);
  }
  revalidatePath(`/projetos/${projetoId}`, "layout");
  return { erro: null };
}

export async function criarPastaAction(
  projetoId: string,
  paiId: string | null,
  _estado: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  return executar(projetoId, async () =>
    criarPasta(await deps(), projetoId, { paiId, nome: campo(formData, "nome") }),
  );
}

export async function renomearPastaAction(
  projetoId: string,
  pastaId: string,
  _estado: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  return executar(projetoId, async () =>
    renomearPasta(await deps(), projetoId, pastaId, { nome: campo(formData, "nome") }),
  );
}

export async function excluirPastaAction(
  projetoId: string,
  pastaId: string,
  paiId: string | null,
): Promise<EstadoForm> {
  const estado = await executar(projetoId, async () => excluirPasta(await deps(), projetoId, pastaId));
  if (estado.erro) return estado;
  // a pasta aberta deixou de existir: volta para a de cima
  redirect(`/projetos/${projetoId}/documentos${paiId ? `?pasta=${paiId}` : ""}`);
}

export async function enviarDocumentoAction(
  projetoId: string,
  pastaId: string | null,
  _estado: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  return executar(projetoId, async () =>
    enviarDocumento(await deps(), projetoId, {
      pastaId,
      equipeId: campo(formData, "equipeId"),
      arquivo: await arquivoDoFormulario(formData),
    }),
  );
}

export async function enviarRevisaoAction(
  projetoId: string,
  documentoId: string,
  _estado: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  return executar(projetoId, async () =>
    enviarRevisao(await deps(), projetoId, documentoId, await arquivoDoFormulario(formData)),
  );
}

export async function avancarEstadoAction(projetoId: string, documentoId: string): Promise<EstadoForm> {
  return executar(projetoId, async () => avancarEstado(await deps(), projetoId, documentoId));
}
