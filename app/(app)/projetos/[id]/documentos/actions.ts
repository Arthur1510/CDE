"use server";

// Actions dos documentos: tela → caso de uso → { erro } / revalidar.
// Os arquivos não passam por aqui: vão do navegador direto ao armazenamento.

import { revalidatePath } from "next/cache";
import {
  avancarEstado,
  concluirEnvio,
  criarPasta,
  descartarEnvio,
  excluirPasta,
  prepararEnvio,
  renomearPasta,
  type AlvoDoEnvio,
  type ArquivoEnviado,
  type ArquivoEscolhido,
} from "@/aplicacao/documento/casos-de-uso";
import { deps } from "@/infra/container";
import { erroParaEstado, type EstadoForm } from "@/lib/form";

async function executar(projetoId: string, acao: () => Promise<unknown>): Promise<EstadoForm> {
  try {
    await acao();
  } catch (erro) {
    return erroParaEstado(erro);
  }
  revalidatePath(`/projetos/${projetoId}`, "layout");
  return { erro: null };
}

export async function criarPastaAction(projetoId: string, paiId: string | null, nome: string): Promise<EstadoForm> {
  return executar(projetoId, async () => criarPasta(await deps(), projetoId, { paiId, nome }));
}

export async function renomearPastaAction(projetoId: string, pastaId: string, nome: string): Promise<EstadoForm> {
  return executar(projetoId, async () => renomearPasta(await deps(), projetoId, pastaId, { nome }));
}

export async function excluirPastaAction(projetoId: string, pastaId: string): Promise<EstadoForm> {
  try {
    await excluirPasta(await deps(), projetoId, pastaId);
  } catch (erro) {
    return erroParaEstado(erro);
  }
  // sem revalidar: a pasta aberta deixou de existir, e a tela já vai para a de cima
  return { erro: null };
}

// ENVIO DE ARQUIVOS: chamadas pelo formulario-envio.tsx, uma por passo.

export async function prepararEnvioAction(
  projetoId: string,
  alvo: AlvoDoEnvio,
  arquivo: ArquivoEscolhido,
): Promise<{ erro: string } | ({ erro: null } & Awaited<ReturnType<typeof prepararEnvio>>)> {
  try {
    return { erro: null, ...(await prepararEnvio(await deps(), projetoId, alvo, arquivo)) };
  } catch (erro) {
    return { erro: erroParaEstado(erro).erro! };
  }
}

export async function concluirEnvioAction(
  projetoId: string,
  alvo: AlvoDoEnvio,
  arquivo: ArquivoEnviado,
): Promise<EstadoForm> {
  return executar(projetoId, async () => concluirEnvio(await deps(), projetoId, alvo, arquivo));
}

/** Limpeza depois de um envio cancelado: se falhar, não há o que a pessoa fazer. */
export async function descartarEnvioAction(projetoId: string, caminho: string): Promise<void> {
  try {
    await descartarEnvio(await deps(), projetoId, caminho);
  } catch (erro) {
    console.error(erro);
  }
}

export async function avancarEstadoAction(projetoId: string, documentoId: string): Promise<EstadoForm> {
  return executar(projetoId, async () => avancarEstado(await deps(), projetoId, documentoId));
}
