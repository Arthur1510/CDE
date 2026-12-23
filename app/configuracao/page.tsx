import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MolduraConta } from "@/components/conta/moldura";
import { modoMock } from "@/infra/memoria/config";
import { hasEnvVars } from "@/lib/utils";

export const metadata: Metadata = { title: "Falta configurar" };

// O proxy.ts mostra esta página no lugar de qualquer outra enquanto faltar a
// configuração do Supabase, em vez de deixar o app quebrar com erro técnico.
export default function ConfiguracaoPage() {
  if (modoMock || hasEnvVars) notFound();

  return (
    <MolduraConta
      titulo="Falta configurar o Supabase"
      descricao="O app não encontrou o endereço e a chave do banco de dados."
    >
      <ol className="flex list-decimal flex-col gap-3 pl-5 text-sm">
        <li>
          Na raiz do projeto, copie <code>.env.example</code> para <code>.env.local</code>.
        </li>
        <li>Preencha os dois valores com a URL e a chave publishable do seu projeto no Supabase.</li>
        <li>
          Reinicie o servidor com <code>npm run dev</code>.
        </li>
      </ol>
      <p className="rounded-md border p-4 text-sm">
        Para usar o app sem Supabase, com dados de exemplo, rode <code>npm run dev:mock</code>.
      </p>
    </MolduraConta>
  );
}
