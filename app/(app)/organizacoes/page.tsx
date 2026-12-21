import Link from "next/link";
import { Suspense } from "react";
import { listarMinhasOrganizacoes } from "@/aplicacao/organizacao/casos-de-uso";
import { deps } from "@/infra/container";
import { FormAcao } from "@/components/form-acao";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { criarOrganizacaoAction } from "./actions";

export default function OrganizacoesPage() {
  return (
    <div className="flex flex-col gap-10">
      <div>
        <h1 className="text-2xl font-bold">Organizações</h1>
        <p className="text-sm text-muted-foreground">
          Cada organização tem seus membros, papéis e projetos.
        </p>
      </div>

      <Suspense fallback={<p className="text-sm text-muted-foreground">Carregando…</p>}>
        <ListaOrganizacoes />
      </Suspense>

      <section className="flex flex-col gap-3 border rounded-lg p-5">
        <h2 className="font-semibold">Nova organização</h2>
        <FormAcao action={criarOrganizacaoAction} className="flex flex-wrap items-end gap-3">
          <div className="grid gap-1.5 flex-1 min-w-56">
            <Label htmlFor="nome">Nome</Label>
            <Input id="nome" name="nome" placeholder="Construtora Exemplo Ltda." required />
          </div>
          <Button type="submit">Criar organização</Button>
        </FormAcao>
      </section>
    </div>
  );
}

async function ListaOrganizacoes() {
  const organizacoes = await listarMinhasOrganizacoes(await deps());

  if (!organizacoes.length) {
    return (
      <p className="text-sm text-muted-foreground">
        Você ainda não participa de nenhuma organização. Crie uma abaixo.
      </p>
    );
  }

  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {organizacoes.map((org) => (
        <li key={org.id}>
          <Link
            href={`/organizacoes/${org.id}`}
            className="flex items-center justify-between gap-2 border rounded-lg p-4 hover:bg-accent transition-colors"
          >
            <span className="font-medium">{org.nome}</span>
            <Badge variant="outline">{org.meuPapel}</Badge>
          </Link>
        </li>
      ))}
    </ul>
  );
}
