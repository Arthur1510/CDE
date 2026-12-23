import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { listarPapeis } from "@/aplicacao/permissao/casos-de-uso";
import { ErroNaoEncontrado } from "@/dominio/compartilhado/erros";
import { catalogoPorGrupo } from "@/dominio/permissao/catalogo";
import { ehAdministrador, permissoesEfetivas, type Papel } from "@/dominio/permissao/papel";
import { deps } from "@/infra/container";
import { FormAcao } from "@/components/form-acao";
import { Recolhivel } from "@/components/recolhivel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { excluirPapelAction, salvarPapelAction } from "../../actions";

type Props = { params: Promise<{ id: string }> };

export default function PapeisPage({ params }: Props) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Carregando…</p>}>
      <Papeis params={params} />
    </Suspense>
  );
}

async function carregar(id: string) {
  try {
    return await listarPapeis(await deps(), id);
  } catch (erro) {
    if (erro instanceof ErroNaoEncontrado) notFound();
    throw erro;
  }
}

async function Papeis({ params }: Props) {
  const { id } = await params;
  const { papeis, possoEditar } = await carregar(id);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href={`/organizacoes/${id}`} className="text-sm text-muted-foreground hover:underline">
          ← Organização
        </Link>
        <h1 className="text-2xl font-bold mt-3">Papéis e permissões</h1>
        <p className="text-sm text-muted-foreground max-w-2xl">
          Um papel é um conjunto de permissões. Os papéis valem para todos os projetos da
          organização; em cada projeto, cada membro recebe um papel.
        </p>
      </div>

      {papeis.map((papel) => (
        <CartaoPapel key={papel.id} organizacaoId={id} papel={papel} possoEditar={possoEditar} />
      ))}

      {possoEditar && (
        <Recolhivel titulo="Novo papel">
          <FormAcao
            action={salvarPapelAction.bind(null, id, null)}
            className="flex flex-col gap-4"
          >
            <CamposPapel />
            <Button type="submit" className="self-start">
              Criar papel
            </Button>
          </FormAcao>
        </Recolhivel>
      )}
    </div>
  );
}

function CartaoPapel({
  organizacaoId,
  papel,
  possoEditar,
}: {
  organizacaoId: string;
  papel: Papel;
  possoEditar: boolean;
}) {
  const editavel = possoEditar && !ehAdministrador(papel);

  return (
    <section className="border rounded-lg p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="font-semibold">{papel.nome}</h2>
          {papel.chaveSistema && <Badge variant="secondary">padrão</Badge>}
        </div>
        {possoEditar && !papel.chaveSistema && (
          <FormAcao
            action={excluirPapelAction.bind(null, organizacaoId, papel.id)}
            className="flex flex-col items-end"
          >
            <Button type="submit" variant="ghost" size="sm">
              Excluir papel
            </Button>
          </FormAcao>
        )}
      </div>

      {editavel ? (
        <>
          {papel.descricao && <p className="text-sm text-muted-foreground">{papel.descricao}</p>}
          <Recolhivel titulo="Editar papel">
            <FormAcao
              action={salvarPapelAction.bind(null, organizacaoId, papel.id)}
              className="flex flex-col gap-4"
            >
              <CamposPapel papel={papel} />
              <Button type="submit" variant="outline" className="self-start">
                Salvar alterações
              </Button>
            </FormAcao>
          </Recolhivel>
        </>
      ) : (
        <>
          {papel.descricao && <p className="text-sm text-muted-foreground">{papel.descricao}</p>}
          <ListaPermissoes papel={papel} />
        </>
      )}
    </section>
  );
}

/** Campos do formulário de papel: nome, descrição e as permissões do catálogo. */
function CamposPapel({ papel }: { papel?: Papel }) {
  const prefixo = papel?.id ?? "novo";
  return (
    <>
      <div className="flex flex-wrap gap-3">
        <div className="grid gap-1.5 w-56">
          <Label htmlFor={`${prefixo}-nome`}>Nome</Label>
          <Input
            id={`${prefixo}-nome`}
            name="nome"
            defaultValue={papel?.nome}
            placeholder="Coordenador BIM"
            required
          />
        </div>
        <div className="grid gap-1.5 flex-1 min-w-56">
          <Label htmlFor={`${prefixo}-descricao`}>Descrição</Label>
          <Input id={`${prefixo}-descricao`} name="descricao" defaultValue={papel?.descricao ?? ""} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {catalogoPorGrupo().map(({ grupo, permissoes }) => (
          <fieldset key={grupo} className="flex flex-col gap-2">
            <legend className="text-xs font-semibold uppercase text-muted-foreground mb-1">
              {grupo}
            </legend>
            {permissoes.map((p) => (
              <label key={p.chave} className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  name="permissoes"
                  value={p.chave}
                  defaultChecked={papel?.permissoes.includes(p.chave)}
                  className="mt-0.5 size-4 shrink-0 accent-primary"
                />
                {p.descricao}
              </label>
            ))}
          </fieldset>
        ))}
      </div>
    </>
  );
}

function ListaPermissoes({ papel }: { papel: Papel }) {
  const efetivas = permissoesEfetivas(papel);
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {catalogoPorGrupo().map(({ grupo, permissoes }) => (
        <div key={grupo} className="flex flex-col gap-1">
          <p className="text-xs font-semibold uppercase text-muted-foreground mb-1">{grupo}</p>
          {permissoes.map((p) => {
            const tem = efetivas.includes(p.chave);
            return (
              <p key={p.chave} className={tem ? "text-sm" : "text-sm text-muted-foreground/50 line-through"}>
                {tem ? "✓" : "✗"} {p.descricao}
              </p>
            );
          })}
        </div>
      ))}
    </div>
  );
}
