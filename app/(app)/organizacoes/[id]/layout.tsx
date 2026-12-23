import { Suspense } from "react";
import { navegacaoDaOrganizacao } from "@/aplicacao/navegacao/casos-de-uso";
import { ContextoDoServidor } from "@/components/casca/contexto-do-servidor";
import { deps } from "@/infra/container";

type Props = { params: Promise<{ id: string }>; children: React.ReactNode };

// Avisa a casca de que estamos dentro da organização, para o menu lateral
// mostrar os itens certos.
export default function OrganizacaoLayout({ params, children }: Props) {
  return (
    <>
      <Suspense>
        <ContextoDoServidor buscar={async () => navegacaoDaOrganizacao(await deps(), (await params).id)} />
      </Suspense>
      {children}
    </>
  );
}
