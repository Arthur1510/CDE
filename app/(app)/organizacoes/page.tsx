import Link from "next/link";
import { Suspense } from "react";
import { listarMinhasOrganizacoes } from "@/aplicacao/organizacao/casos-de-uso";
import { deps } from "@/infra/container";
import { Badge } from "@/components/ui/badge";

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
    </div>
  );
}

async function ListaOrganizacoes() {
  const organizacoes = await listarMinhasOrganizacoes(await deps());

  if (!organizacoes.length) {
    return (
      <p className="text-sm text-muted-foreground">
        Você ainda não participa de nenhuma organização. Peça um convite ao administrador da sua empresa,
        informando o e-mail desta conta.
      </p>
    );
  }

  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {organizacoes.map((org) => (
        <li key={org.id}>
          {org.suspensa ? (
            <div className="flex items-center justify-between gap-2 border rounded-lg p-4">
              <div>
                <p className="font-medium">{org.nome}</p>
                <p className="text-sm text-muted-foreground">
                  O acesso está suspenso. Seus dados continuam guardados.
                </p>
              </div>
              <Badge variant="destructive">Suspensa</Badge>
            </div>
          ) : (
            <Link
              href={`/organizacoes/${org.id}`}
              className="flex items-center justify-between gap-2 border rounded-lg p-4 hover:bg-accent transition-colors"
            >
              <span className="font-medium">{org.nome}</span>
              <Badge variant="outline">{org.meuPapel}</Badge>
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}
