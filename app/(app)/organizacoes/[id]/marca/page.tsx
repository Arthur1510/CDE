import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { obterMarca } from "@/aplicacao/organizacao/marca";
import { ErroNaoEncontrado } from "@/dominio/compartilhado/erros";
import { TAMANHO_MAXIMO_LOGO } from "@/dominio/organizacao/marca";
import { MARCA_PADRAO } from "@/config/marca";
import { deps } from "@/infra/container";
import { FormAcao } from "@/components/form-acao";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { enviarLogoAction, removerLogoAction, salvarMarcaAction } from "./actions";

// Marca da organização (white-label). Por enquanto só os dados: a interface
// ainda não usa a cor nem o logo (isso vem quando definirmos o visual).
type Props = { params: Promise<{ id: string }> };

export default function MarcaPage({ params }: Props) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Carregando…</p>}>
      <MarcaDaOrganizacao params={params} />
    </Suspense>
  );
}

async function carregar(id: string) {
  try {
    return await obterMarca(await deps(), id);
  } catch (erro) {
    if (erro instanceof ErroNaoEncontrado) notFound();
    throw erro;
  }
}

async function MarcaDaOrganizacao({ params }: Props) {
  const { id } = await params;
  const { marca, possoAlterar } = await carregar(id);
  // o "v" muda a cada logo novo, então o navegador pode guardar a imagem em cache
  const logoUrl = marca.logo
    ? `/api/organizacoes/${id}/logo?v=${encodeURIComponent(marca.logo.caminho.split("/").pop() ?? "")}`
    : null;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link href={`/organizacoes/${id}`} className="text-sm text-muted-foreground hover:underline">
          ← Organização
        </Link>
        <h1 className="text-2xl font-bold mt-3">Marca</h1>
        <p className="text-sm text-muted-foreground">
          Nome, cor e logo que a organização usará no CDE. Campos vazios = padrão ({MARCA_PADRAO.nome}).
        </p>
      </div>

      <section className="border rounded-lg p-5 flex flex-wrap items-center gap-6 text-sm">
        <div className="flex items-center gap-3">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- imagem servida pela nossa rota, com controle de acesso
            <img src={logoUrl} alt="Logo" className="h-10 w-auto" />
          ) : (
            <span className="text-muted-foreground">Sem logo</span>
          )}
        </div>
        <div>
          Nome: <strong>{marca.nome ?? `${MARCA_PADRAO.nome} (padrão)`}</strong>
        </div>
        <div className="flex items-center gap-2">
          Cor:
          {marca.corPrimaria ? (
            <>
              <span className="size-5 rounded border" style={{ background: marca.corPrimaria }} />
              <span className="font-mono">{marca.corPrimaria}</span>
            </>
          ) : (
            <span className="text-muted-foreground">padrão</span>
          )}
        </div>
      </section>

      {possoAlterar ? (
        <>
          <section className="border rounded-lg p-5 flex flex-col gap-3">
            <h2 className="font-semibold">Nome e cor</h2>
            <FormAcao
              key={`${marca.nome}-${marca.corPrimaria}`}
              action={salvarMarcaAction.bind(null, id)}
              className="flex flex-wrap items-end gap-3"
            >
              <div className="grid gap-1.5 flex-1 min-w-48">
                <Label htmlFor="nome">Nome exibido (até 40 caracteres)</Label>
                <Input id="nome" name="nome" defaultValue={marca.nome ?? ""} placeholder={MARCA_PADRAO.nome} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="corPrimaria">Cor principal</Label>
                <Input
                  id="corPrimaria"
                  name="corPrimaria"
                  type="color"
                  defaultValue={marca.corPrimaria ?? MARCA_PADRAO.cores.primaria}
                  className="w-20 p-1"
                />
              </div>
              <label className="flex items-center gap-2 h-9 text-sm">
                <input type="checkbox" name="usarCor" defaultChecked={marca.corPrimaria !== null} />
                Usar cor própria
              </label>
              <Button type="submit">Salvar</Button>
            </FormAcao>
          </section>

          <section className="border rounded-lg p-5 flex flex-col gap-3">
            <h2 className="font-semibold">Logo</h2>
            <FormAcao action={enviarLogoAction.bind(null, id)} className="flex flex-wrap items-end gap-3">
              <div className="grid gap-1.5 flex-1 min-w-56">
                <Label htmlFor="arquivo">
                  PNG, JPG, WebP ou SVG, até {TAMANHO_MAXIMO_LOGO / 1024} KB
                </Label>
                <Input id="arquivo" name="arquivo" type="file" accept=".png,.jpg,.jpeg,.webp,.svg" required />
              </div>
              <Button type="submit">Enviar logo</Button>
            </FormAcao>
            {marca.logo && (
              <FormAcao action={removerLogoAction.bind(null, id)} className="flex flex-col items-start">
                <Button type="submit" variant="ghost">
                  Remover logo
                </Button>
              </FormAcao>
            )}
          </section>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Só administradores da organização alteram a marca.</p>
      )}
    </div>
  );
}
