import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { obterProjeto } from "@/aplicacao/projeto/casos-de-uso";
import { ErroNaoEncontrado } from "@/dominio/compartilhado/erros";
import { nomeDeExibicao } from "@/dominio/compartilhado/usuario";
import { ehAdministrador } from "@/dominio/permissao/papel";
import { deps } from "@/infra/container";
import { FormAcao } from "@/components/form-acao";
import { SelectNativo } from "@/components/select-nativo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { definirMembroAction, editarProjetoAction, removerMembroAction } from "../actions";

// [id] na pasta = rota dinâmica: /projetos/qualquer-coisa.
// O valor chega em "params", que é uma Promise nesta versão do Next.
type Props = { params: Promise<{ id: string }> };

export default function ProjetoPage({ params }: Props) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Carregando…</p>}>
      <Projeto params={params} />
    </Suspense>
  );
}

async function carregar(id: string) {
  try {
    return await obterProjeto(await deps(), id);
  } catch (erro) {
    if (erro instanceof ErroNaoEncontrado) notFound();
    throw erro;
  }
}

async function Projeto({ params }: Props) {
  const { id } = await params;
  const {
    projeto,
    membros,
    usuarioId,
    meuPapel,
    possoConfigurar,
    possoGerenciarMembros,
    papeisDisponiveis,
  } = await carregar(id);

  const papelPadrao = papeisDisponiveis.find((p) => p.chaveSistema === "leitor");

  return (
    <div className="flex flex-col gap-10">
      <div>
        <Link
          href={`/organizacoes/${projeto.organizacaoId}`}
          className="text-sm text-muted-foreground hover:underline"
        >
          ← Organização
        </Link>
        <p className="font-mono text-sm text-muted-foreground mt-3">{projeto.codigo}</p>
        <h1 className="text-2xl font-bold">{projeto.nome}</h1>
        {projeto.descricao && <p className="text-muted-foreground">{projeto.descricao}</p>}
        <p className="text-sm text-muted-foreground mt-2">
          Seu papel neste projeto: <Badge variant="outline">{meuPapel.nome}</Badge>
        </p>
      </div>

      {possoConfigurar && (
        <section className="flex flex-col gap-3 border rounded-lg p-5">
          <h2 className="font-semibold">Dados do projeto</h2>
          <FormAcao
            action={editarProjetoAction.bind(null, projeto.id)}
            className="flex flex-wrap items-end gap-3"
          >
            <div className="grid gap-1.5 flex-1 min-w-48">
              <Label htmlFor="edit-nome">Nome</Label>
              <Input id="edit-nome" name="nome" defaultValue={projeto.nome} required />
            </div>
            <div className="grid gap-1.5 basis-full">
              <Label htmlFor="edit-descricao">Descrição</Label>
              <Input id="edit-descricao" name="descricao" defaultValue={projeto.descricao ?? ""} />
            </div>
            <Button type="submit">Salvar alterações</Button>
          </FormAcao>
        </section>
      )}

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Membros</h2>

        <ul className="divide-y border rounded-lg">
          {membros.map((membro) => (
            <li key={membro.usuarioId} className="flex items-center justify-between gap-3 p-3">
              <div>
                <p className="text-sm font-medium">
                  {nomeDeExibicao(membro)}
                  {membro.usuarioId === usuarioId && (
                    <span className="text-muted-foreground"> (você)</span>
                  )}
                </p>
                {membro.nome && <p className="text-xs text-muted-foreground">{membro.email}</p>}
              </div>
              <div className="flex items-center gap-3">
                <Badge variant={ehAdministrador(membro.papel) ? "default" : "outline"}>
                  {membro.papel.nome}
                </Badge>
                {(possoGerenciarMembros || membro.usuarioId === usuarioId) && (
                  <FormAcao
                    action={removerMembroAction.bind(null, projeto.id, membro.usuarioId)}
                    className="flex flex-col items-end"
                  >
                    <Button type="submit" variant="ghost" size="sm">
                      {membro.usuarioId === usuarioId ? "Sair" : "Remover"}
                    </Button>
                  </FormAcao>
                )}
              </div>
            </li>
          ))}
        </ul>

        {possoGerenciarMembros && (
          <div className="border rounded-lg p-5 flex flex-col gap-3">
            <h3 className="font-medium text-sm">Adicionar ou alterar papel de membro</h3>
            <p className="text-xs text-muted-foreground">
              Quem não é da organização entra como convidado. Os papéis são definidos em{" "}
              <Link
                href={`/organizacoes/${projeto.organizacaoId}/papeis`}
                className="underline underline-offset-2"
              >
                Papéis e permissões
              </Link>
              .
            </p>
            <FormAcao
              action={definirMembroAction.bind(null, projeto.id)}
              className="flex flex-wrap items-end gap-3"
            >
              <div className="grid gap-1.5 flex-1 min-w-56">
                <Label htmlFor="email">E-mail (a pessoa já precisa ter conta)</Label>
                <Input id="email" name="email" type="email" required />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="papelId">Papel</Label>
                <SelectNativo id="papelId" name="papelId" defaultValue={papelPadrao?.id}>
                  {papeisDisponiveis.map((papel) => (
                    <option key={papel.id} value={papel.id}>
                      {papel.nome}
                    </option>
                  ))}
                </SelectNativo>
              </div>
              <Button type="submit">Salvar</Button>
            </FormAcao>
          </div>
        )}
      </section>
    </div>
  );
}
