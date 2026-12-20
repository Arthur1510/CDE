import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { FormAcao } from "@/components/form-acao";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { criarProjeto } from "./actions";

// A página em si é estática; só a lista (que lê a sessão) espera o servidor.
export default function ProjetosPage() {
  return (
    <div className="flex flex-col gap-10">
      <div>
        <h1 className="text-2xl font-bold">Projetos</h1>
        <p className="text-sm text-muted-foreground">
          Projetos dos quais você participa.
        </p>
      </div>

      <Suspense fallback={<p className="text-sm text-muted-foreground">Carregando…</p>}>
        <ListaProjetos />
      </Suspense>

      <section className="flex flex-col gap-3 border rounded-lg p-5">
        <h2 className="font-semibold">Novo projeto</h2>
        <FormAcao action={criarProjeto} className="flex flex-wrap items-end gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="code">Código</Label>
            <Input id="code" name="code" placeholder="EDF01" className="w-28 uppercase" required />
          </div>
          <div className="grid gap-1.5 flex-1 min-w-48">
            <Label htmlFor="name">Nome</Label>
            <Input id="name" name="name" placeholder="Edifício Residencial Aurora" required />
          </div>
          <div className="grid gap-1.5 basis-full">
            <Label htmlFor="description">Descrição (opcional)</Label>
            <Input id="description" name="description" />
          </div>
          <Button type="submit">Criar projeto</Button>
        </FormAcao>
      </section>
    </div>
  );
}

async function ListaProjetos() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();

  // Buscamos pelo lado da tabela de membros: assim já vem o MEU papel
  // em cada projeto. "project:projects(...)" faz o join pela foreign key.
  const { data, error } = await supabase
    .from("project_members")
    .select("role, project:projects(id, code, name, description)")
    .eq("user_id", auth?.claims.sub ?? "");

  if (error) return <p className="text-sm text-red-500">{error.message}</p>;
  if (!data?.length) {
    return <p className="text-sm text-muted-foreground">Você ainda não participa de nenhum projeto.</p>;
  }

  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {data.map(({ role, project }) => (
        <li key={project.id}>
          <Link
            href={`/projetos/${project.id}`}
            className="block border rounded-lg p-4 hover:bg-accent transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs text-muted-foreground">{project.code}</span>
              <Badge variant="outline">{role}</Badge>
            </div>
            <p className="font-medium mt-1">{project.name}</p>
            {project.description && (
              <p className="text-sm text-muted-foreground line-clamp-2">{project.description}</p>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
