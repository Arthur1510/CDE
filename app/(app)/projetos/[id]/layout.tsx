import { Suspense } from "react";
import { navegacaoDoProjeto } from "@/aplicacao/navegacao/casos-de-uso";
import { ContextoDoServidor } from "@/components/casca/contexto-do-servidor";
import { deps } from "@/infra/container";

type Props = { params: Promise<{ id: string }>; children: React.ReactNode };

// Avisa a casca de que estamos dentro do projeto, para o menu lateral
// mostrar os itens certos.
export default function ProjetoLayout({ params, children }: Props) {
  return (
    <>
      <Suspense>
        <ContextoDoServidor buscar={async () => navegacaoDoProjeto(await deps(), (await params).id)} />
      </Suspense>
      {children}
    </>
  );
}
