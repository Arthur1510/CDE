import { LogoMarca } from "@/components/logo-marca";
import { MARCA_PADRAO } from "@/config/marca";

/**
 * Moldura das telas de conta (entrar, cadastrar, senha…): a marca à esquerda
 * e o conteúdo à direita. Em telas menores, a marca vira uma faixa no topo.
 */
export function MolduraConta({
  titulo,
  descricao,
  children,
}: {
  titulo: string;
  descricao?: string;
  children?: React.ReactNode;
}) {
  const { cores, nome } = MARCA_PADRAO;
  return (
    <div className="flex min-h-dvh flex-col bg-background lg:grid lg:grid-cols-2">
      <header
        className="flex items-center px-6 py-5 text-white lg:flex-col lg:items-start lg:justify-between lg:p-12"
        style={{ background: `linear-gradient(160deg, ${cores.primaria}, ${cores.fundoEscuro})` }}
      >
        <LogoMarca altura={44} sempreNegativa />
        <div className="hidden max-w-md lg:block">
          <p className="font-titulos text-3xl font-semibold leading-tight">Ambiente comum de dados</p>
          <p className="mt-4 text-white/80">
            Documentos, revisões e equipes de cada projeto num só lugar, seguindo a ISO 19650.
          </p>
        </div>
        <p className="hidden text-sm text-white/70 lg:block">{nome}</p>
      </header>

      <main className="flex flex-1 items-start justify-center px-6 py-10 lg:items-center">
        <div className="flex w-full max-w-sm flex-col gap-6">
          <div>
            <h1 className="font-titulos text-2xl font-semibold">{titulo}</h1>
            {descricao && <p className="mt-2 text-sm text-muted-foreground">{descricao}</p>}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
