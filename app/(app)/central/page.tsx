import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { listarOrganizacoesDaCentral } from "@/aplicacao/central/casos-de-uso";
import { PainelCentral } from "@/components/central/painel";
import { ErroPermissao } from "@/dominio/compartilhado/erros";
import { deps } from "@/infra/container";

export const metadata: Metadata = { title: "Central de acesso" };

export default function CentralPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Carregando…</p>}>
      <Central />
    </Suspense>
  );
}

// Quem não é da Central vê "não encontrado", como se a tela não existisse.
async function carregar() {
  try {
    return await listarOrganizacoesDaCentral(await deps());
  } catch (erro) {
    if (erro instanceof ErroPermissao) notFound();
    throw erro;
  }
}

async function Central() {
  return <PainelCentral organizacoes={await carregar()} />;
}
