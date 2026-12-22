"use server";

import { revalidatePath } from "next/cache";
import { enviarLogo, removerLogo, salvarMarca } from "@/aplicacao/organizacao/marca";
import { ErroValidacao } from "@/dominio/compartilhado/erros";
import { deps } from "@/infra/container";
import { campo, erroParaEstado, type EstadoForm } from "@/lib/form";

async function executar(organizacaoId: string, acao: () => Promise<unknown>): Promise<EstadoForm> {
  try {
    await acao();
  } catch (erro) {
    return erroParaEstado(erro);
  }
  revalidatePath(`/organizacoes/${organizacaoId}`, "layout");
  return { erro: null };
}

export async function salvarMarcaAction(
  organizacaoId: string,
  _estado: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  return executar(organizacaoId, async () =>
    salvarMarca(await deps(), organizacaoId, {
      nome: campo(formData, "nome"),
      // a cor só vale se "usar cor própria" estiver marcado
      corPrimaria: formData.has("usarCor") ? campo(formData, "corPrimaria") : null,
    }),
  );
}

export async function enviarLogoAction(
  organizacaoId: string,
  _estado: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  return executar(organizacaoId, async () => {
    const arquivo = formData.get("arquivo");
    if (!(arquivo instanceof File) || arquivo.size === 0) throw new ErroValidacao("Escolha um arquivo.");
    await enviarLogo(await deps(), organizacaoId, {
      nome: arquivo.name,
      conteudo: new Uint8Array(await arquivo.arrayBuffer()),
    });
  });
}

export async function removerLogoAction(organizacaoId: string): Promise<EstadoForm> {
  return executar(organizacaoId, async () => removerLogo(await deps(), organizacaoId));
}
