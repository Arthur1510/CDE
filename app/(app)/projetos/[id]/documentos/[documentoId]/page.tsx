import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { obterDocumento } from "@/aplicacao/documento/casos-de-uso";
import { FichaDocumento } from "@/components/documentos/ficha";
import { ErroNaoEncontrado } from "@/dominio/compartilhado/erros";
import { deps } from "@/infra/container";

export const metadata: Metadata = { title: "Documento" };

type Props = { params: Promise<{ id: string; documentoId: string }> };

export default function DocumentoPage({ params }: Props) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Carregando…</p>}>
      <Documento params={params} />
    </Suspense>
  );
}

async function carregar(id: string, documentoId: string) {
  try {
    return await obterDocumento(await deps(), id, documentoId);
  } catch (erro) {
    if (erro instanceof ErroNaoEncontrado) notFound();
    throw erro;
  }
}

async function Documento({ params }: Props) {
  const { id, documentoId } = await params;
  return <FichaDocumento {...await carregar(id, documentoId)} />;
}
