import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { obterOrganizacao } from "@/aplicacao/organizacao/casos-de-uso";
import { ErroNaoEncontrado } from "@/dominio/compartilhado/erros";
import { nomeDeExibicao } from "@/dominio/compartilhado/usuario";
import { PAPEIS_ORGANIZACAO } from "@/dominio/organizacao/organizacao";
import { deps } from "@/infra/container";
import { FormAcao } from "@/components/form-acao";
import { SelectNativo } from "@/components/select-nativo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  cancelarConviteAction,
  criarProjetoAction,
  definirMembroOrganizacaoAction,
  removerMembroOrganizacaoAction,
} from "../actions";

type Props = { params: Promise<{ id: string }> };

export default function OrganizacaoPage({ params }: Props) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Carregando…</p>}>
      <Organizacao params={params} />
    </Suspense>
  );
}

async function carregar(id: string) {
  try {
    return await obterOrganizacao(await deps(), id);
  } catch (erro) {
    if (erro instanceof ErroNaoEncontrado) notFound();
    throw erro;
  }
}

async function Organizacao({ params }: Props) {
  const { id } = await params;
  const { organizacao, membros, convites, projetos, usuarioId, meuPapel, possoAdministrar, possoCriarProjeto } =
    await carregar(id);

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/organizacoes" className="text-sm text-muted-foreground hover:underline">
            ← Organizações
          </Link>
          <h1 className="text-2xl font-bold mt-3">{organizacao.nome}</h1>
          <p className="text-sm text-muted-foreground">Você é {meuPapel} desta organização.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href={`/organizacoes/${organizacao.id}/marca`}>Marca</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`/organizacoes/${organizacao.id}/papeis`}>Papéis e permissões</Link>
          </Button>
        </div>
      </div>

      {/* PROJETOS -------------------------------------------------- */}
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Projetos</h2>
        {projetos.length ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {projetos.map((projeto) => (
              <li key={projeto.id}>
                <Link
                  href={`/projetos/${projeto.id}`}
                  className="block border rounded-lg p-4 hover:bg-accent transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-muted-foreground">{projeto.codigo}</span>
                    <Badge variant="outline">{projeto.meuPapel.nome}</Badge>
                  </div>
                  <p className="font-medium mt-1">{projeto.nome}</p>
                  {projeto.descricao && (
                    <p className="text-sm text-muted-foreground line-clamp-2">{projeto.descricao}</p>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            Você não participa de nenhum projeto desta organização.
          </p>
        )}

        {possoCriarProjeto && (
          <div className="flex flex-col gap-3 border rounded-lg p-5">
            <h3 className="font-medium text-sm">Novo projeto</h3>
            <FormAcao
              action={criarProjetoAction.bind(null, organizacao.id)}
              className="flex flex-wrap items-end gap-3"
            >
              <div className="grid gap-1.5">
                <Label htmlFor="codigo">Código</Label>
                <Input id="codigo" name="codigo" placeholder="WCC-47-ALT" className="w-36 uppercase" required />
              </div>
              <div className="grid gap-1.5 flex-1 min-w-48">
                <Label htmlFor="nome">Nome</Label>
                <Input id="nome" name="nome" placeholder="Edifício Residencial Aurora" required />
              </div>
              <div className="grid gap-1.5 basis-full">
                <Label htmlFor="descricao">Descrição (opcional)</Label>
                <Input id="descricao" name="descricao" />
              </div>
              <Button type="submit">Criar projeto</Button>
            </FormAcao>
          </div>
        )}
      </section>

      {/* MEMBROS DA ORGANIZAÇÃO ------------------------------------- */}
      <section className="flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-semibold">Membros da organização</h2>
          <p className="text-sm text-muted-foreground">
            admin: gerencia tudo · membro: cria projetos · convidado: só acessa os projetos para os
            quais foi chamado
          </p>
        </div>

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
                <Badge variant={membro.papel === "admin" ? "default" : "outline"}>{membro.papel}</Badge>
                {(possoAdministrar || membro.usuarioId === usuarioId) && (
                  <FormAcao
                    action={removerMembroOrganizacaoAction.bind(null, organizacao.id, membro.usuarioId)}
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

        {convites.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="font-medium text-sm">Convites pendentes</h3>
            <p className="text-sm text-muted-foreground">
              O CDE ainda não envia o convite: avise cada pessoa para criar a conta com este mesmo
              e-mail. Ela entra na organização ao confirmar o cadastro.
            </p>
            <ul className="divide-y border rounded-lg">
              {convites.map((convite) => (
                <li key={convite.id} className="flex items-center justify-between gap-3 p-3">
                  <p className="text-sm font-medium break-all">{convite.email}</p>
                  <div className="flex items-center gap-3">
                    <Badge variant="outline">{convite.papel}</Badge>
                    <FormAcao
                      action={cancelarConviteAction.bind(null, organizacao.id, convite.id)}
                      className="flex flex-col items-end"
                    >
                      <Button type="submit" variant="ghost" size="sm" aria-label={`Cancelar convite de ${convite.email}`}>
                        Cancelar
                      </Button>
                    </FormAcao>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {possoAdministrar && (
          <div className="border rounded-lg p-5 flex flex-col gap-3">
            <h3 className="font-medium text-sm">Convidar ou alterar papel na organização</h3>
            <FormAcao
              action={definirMembroOrganizacaoAction.bind(null, organizacao.id)}
              className="flex flex-wrap items-end gap-3"
            >
              <div className="grid gap-1.5 flex-1 min-w-56">
                <Label htmlFor="email">E-mail (quem não tem conta fica com o convite pendente)</Label>
                <Input id="email" name="email" type="email" required />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="papel">Papel</Label>
                <SelectNativo id="papel" name="papel" defaultValue="membro">
                  {PAPEIS_ORGANIZACAO.map((papel) => (
                    <option key={papel} value={papel}>
                      {papel}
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
