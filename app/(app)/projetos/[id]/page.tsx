import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { FormAcao } from "@/components/form-acao";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adicionarMembro, removerMembro } from "../actions";

// [id] na pasta = rota dinâmica: /projetos/qualquer-coisa.
// O valor chega em "params", que é uma Promise nesta versão do Next.
export default function ProjetoPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Carregando…</p>}>
      <Projeto params={params} />
    </Suspense>
  );
}

async function Projeto({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  // Três consultas em paralelo
  const [{ data: projeto }, { data: membros }, { data: auth }] = await Promise.all([
    supabase.from("projects").select("id, code, name, description").eq("id", id).maybeSingle(),
    supabase
      .from("project_members")
      .select("user_id, role, profile:profiles(email, full_name)")
      .eq("project_id", id)
      .order("added_at"),
    supabase.auth.getClaims(),
  ]);

  // Se o RLS esconder o projeto (não sou membro), ele simplesmente não vem
  if (!projeto) notFound();

  const meuId = auth?.claims.sub;
  const souAdmin = membros?.some((m) => m.user_id === meuId && m.role === "admin");

  return (
    <div className="flex flex-col gap-10">
      <div>
        <Link href="/projetos" className="text-sm text-muted-foreground hover:underline">
          ← Projetos
        </Link>
        <p className="font-mono text-sm text-muted-foreground mt-3">{projeto.code}</p>
        <h1 className="text-2xl font-bold">{projeto.name}</h1>
        {projeto.description && <p className="text-muted-foreground">{projeto.description}</p>}
      </div>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Membros</h2>

        <ul className="divide-y border rounded-lg">
          {membros?.map((m) => (
            <li key={m.user_id} className="flex items-center justify-between gap-3 p-3">
              <div>
                <p className="text-sm font-medium">
                  {m.profile?.full_name || m.profile?.email}
                  {m.user_id === meuId && <span className="text-muted-foreground"> (você)</span>}
                </p>
                {m.profile?.full_name && (
                  <p className="text-xs text-muted-foreground">{m.profile.email}</p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <Badge variant={m.role === "admin" ? "default" : "outline"}>{m.role}</Badge>
                {souAdmin && (
                  <FormAcao
                    action={removerMembro.bind(null, projeto.id, m.user_id)}
                    className="flex flex-col items-end"
                  >
                    <Button type="submit" variant="ghost" size="sm">
                      Remover
                    </Button>
                  </FormAcao>
                )}
              </div>
            </li>
          ))}
        </ul>

        {souAdmin && (
          <div className="border rounded-lg p-5 flex flex-col gap-3">
            <h3 className="font-medium text-sm">Adicionar ou alterar papel de membro</h3>
            <FormAcao
              action={adicionarMembro.bind(null, projeto.id)}
              className="flex flex-wrap items-end gap-3"
            >
              <div className="grid gap-1.5 flex-1 min-w-56">
                <Label htmlFor="email">E-mail (a pessoa já precisa ter conta)</Label>
                <Input id="email" name="email" type="email" required />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="role">Papel</Label>
                <select
                  id="role"
                  name="role"
                  defaultValue="leitor"
                  className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                >
                  <option value="leitor">leitor</option>
                  <option value="editor">editor</option>
                  <option value="admin">admin</option>
                </select>
              </div>
              <Button type="submit">Salvar</Button>
            </FormAcao>
          </div>
        )}
      </section>
    </div>
  );
}
