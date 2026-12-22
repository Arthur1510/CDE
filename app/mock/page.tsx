import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { COOKIE_USUARIO_MOCK, modoMock, USUARIOS_MOCK } from "@/infra/memoria/mock";
import { Button } from "@/components/ui/button";
import { entrarComoAction, restaurarDadosMockAction } from "./actions";

// Página do modo mock: escolha com qual usuário entrar. Só existe com CDE_MOCK=1.
export default function MockPage() {
  if (!modoMock) notFound();

  return (
    <main className="min-h-screen mx-auto max-w-3xl p-6 md:p-10 flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <span className="self-start text-xs font-semibold uppercase tracking-wide rounded bg-amber-100 text-amber-900 px-2 py-1">
          Modo mock · sem Supabase
        </span>
        <h1 className="text-2xl font-bold">Entrar como…</h1>
        <p className="text-sm text-muted-foreground">
          Os dados ficam em memória enquanto o servidor estiver rodando. Reiniciar o{" "}
          <code>npm run dev:mock</code> ou clicar em &quot;Restaurar dados de exemplo&quot; volta ao
          cenário inicial.
        </p>
      </div>

      <Suspense>
        <UsuarioAtual />
      </Suspense>

      <ul className="divide-y border rounded-lg">
        {USUARIOS_MOCK.map((usuario) => (
          <li key={usuario.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex flex-col gap-0.5 min-w-0 flex-1">
              <span className="font-medium">{usuario.nome}</span>
              <span className="text-xs text-muted-foreground">{usuario.email}</span>
              <span className="text-sm text-muted-foreground mt-1">{usuario.perfil}</span>
            </div>
            <form action={entrarComoAction.bind(null, usuario.id)}>
              <Button type="submit" size="sm">
                Entrar como {usuario.nome?.split(" ")[0]}
              </Button>
            </form>
          </li>
        ))}
      </ul>

      <form action={restaurarDadosMockAction}>
        <Button type="submit" variant="outline" size="sm">
          Restaurar dados de exemplo
        </Button>
      </form>
    </main>
  );
}

async function UsuarioAtual() {
  const id = (await cookies()).get(COOKIE_USUARIO_MOCK)?.value;
  const atual = USUARIOS_MOCK.find((u) => u.id === id);
  if (!atual) return null;
  return (
    <p className="text-sm">
      Você está como <strong>{atual.nome}</strong>.
    </p>
  );
}
