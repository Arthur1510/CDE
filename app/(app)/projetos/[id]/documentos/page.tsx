import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { navegarDocumentos } from "@/aplicacao/documento/casos-de-uso";
import { ExploradorDocumentos } from "@/components/documentos/explorador";
import { ErroNaoEncontrado } from "@/dominio/compartilhado/erros";
import { deps } from "@/infra/container";

export const metadata: Metadata = { title: "Documentos" };

// /projetos/<id>/documentos?pasta=<pastaId>  (sem ?pasta = o projeto inteiro)
type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pasta?: string }>;
};

export default function DocumentosPage(props: Props) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Carregando…</p>}>
      <Documentos {...props} />
    </Suspense>
  );
}

async function carregar(id: string, pastaId: string | null) {
  try {
    return await navegarDocumentos(await deps(), id, pastaId);
  } catch (erro) {
    if (erro instanceof ErroNaoEncontrado) notFound();
    throw erro;
  }
}

async function Documentos({ params, searchParams }: Props) {
  const { id } = await params;
  const tela = await carregar(id, (await searchParams).pasta || null);
  return <ExploradorDocumentos {...tela} />;
}
