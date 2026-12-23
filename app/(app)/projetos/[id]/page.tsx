import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { obterProjeto } from "@/aplicacao/projeto/casos-de-uso";
import { ErroNaoEncontrado } from "@/dominio/compartilhado/erros";
import { nomeDeExibicao } from "@/dominio/compartilhado/usuario";
import { ehAdministrador } from "@/dominio/permissao/papel";
import { deps } from "@/infra/container";
import { FormAcao } from "@/components/form-acao";
import { Recolhivel } from "@/components/recolhivel";
import { RolarParaAncora } from "@/components/rolar-para-ancora";
import { SelectNativo } from "@/components/select-nativo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  adicionarMembroEquipeAction,
  criarEquipeAction,
  definirMembroAction,
  editarProjetoAction,
  excluirEquipeAction,
  removerMembroAction,
  removerMembroEquipeAction,
  renomearEquipeAction,
} from "../actions";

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
    equipes,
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
        <Button asChild className="mt-4">
          <Link href={`/projetos/${projeto.id}/documentos`}>Documentos do projeto</Link>
        </Button>
      </div>

      {possoConfigurar && (
        <Recolhivel titulo="Editar dados do projeto">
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
        </Recolhivel>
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
          <Recolhivel titulo="Adicionar ou alterar papel de membro">
            <p className="text-xs text-muted-foreground">
              Quem não é da organização entra como convidado. Quem ainda não tem conta precisa antes de um
              convite de um administrador da organização. Os papéis são definidos em{" "}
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
                <Label htmlFor="email">E-mail</Label>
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
          </Recolhivel>
        )}
      </section>

      {/* EQUIPES ---------------------------------------------------- */}
      <section id="equipes" className="flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-semibold">Equipes</h2>
          <p className="text-sm text-muted-foreground">
            Cada equipe produz documentos. O código dela (ex.: ARQ) é o originador no código dos
            documentos e não muda depois de criado.
          </p>
        </div>

        {equipes.length === 0 && (
          <p className="text-sm text-muted-foreground">Este projeto ainda não tem equipes.</p>
        )}

        {equipes.map((equipe) => {
          const foraDaEquipe = membros.filter(
            (m) => !equipe.membros.some((em) => em.usuarioId === m.usuarioId),
          );
          return (
            <div key={equipe.id} className="border rounded-lg p-4 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs bg-muted rounded px-2 py-0.5">{equipe.codigo}</span>
                  <span className="font-medium">{equipe.nome}</span>
                </div>
                {possoGerenciarMembros && (
                  <FormAcao
                    action={excluirEquipeAction.bind(null, projeto.id, equipe.id)}
                    className="flex flex-col items-end"
                  >
                    <Button type="submit" variant="ghost" size="sm">
                      Excluir equipe
                    </Button>
                  </FormAcao>
                )}
              </div>

              {equipe.membros.length ? (
                <ul className="divide-y border rounded-md">
                  {equipe.membros.map((pessoa) => (
                    <li key={pessoa.usuarioId} className="flex items-center justify-between gap-3 px-3 py-2">
                      <span className="text-sm">
                        {nomeDeExibicao(pessoa)}
                        {pessoa.usuarioId === usuarioId && (
                          <span className="text-muted-foreground"> (você)</span>
                        )}
                      </span>
                      {(possoGerenciarMembros || pessoa.usuarioId === usuarioId) && (
                        <FormAcao
                          action={removerMembroEquipeAction.bind(null, projeto.id, equipe.id, pessoa.usuarioId)}
                          className="flex flex-col items-end"
                        >
                          <Button type="submit" variant="ghost" size="sm">
                            {pessoa.usuarioId === usuarioId ? "Sair" : "Tirar"}
                          </Button>
                        </FormAcao>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Ninguém nesta equipe ainda.</p>
              )}

              {possoGerenciarMembros && (
                <Recolhivel titulo="Gerenciar equipe">
                  <div className="flex flex-wrap gap-3">
                    {foraDaEquipe.length > 0 && (
                      <FormAcao
                        action={adicionarMembroEquipeAction.bind(null, projeto.id, equipe.id)}
                        className="flex flex-wrap items-end gap-2"
                      >
                        <div className="grid gap-1.5">
                          <Label htmlFor={`add-${equipe.id}`}>Adicionar membro do projeto</Label>
                          <SelectNativo id={`add-${equipe.id}`} name="usuarioId">
                            {foraDaEquipe.map((m) => (
                              <option key={m.usuarioId} value={m.usuarioId}>
                                {nomeDeExibicao(m)}
                              </option>
                            ))}
                          </SelectNativo>
                        </div>
                        <Button type="submit" variant="outline">
                          Adicionar
                        </Button>
                      </FormAcao>
                    )}
                    <FormAcao
                      action={renomearEquipeAction.bind(null, projeto.id, equipe.id)}
                      className="flex flex-wrap items-end gap-2"
                    >
                      <div className="grid gap-1.5">
                        <Label htmlFor={`nome-${equipe.id}`}>Nome</Label>
                        <Input id={`nome-${equipe.id}`} name="nome" defaultValue={equipe.nome} required />
                      </div>
                      <Button type="submit" variant="outline">
                        Renomear
                      </Button>
                    </FormAcao>
                  </div>
                </Recolhivel>
              )}
            </div>
          );
        })}

        {possoGerenciarMembros && (
          <Recolhivel titulo="Nova equipe" aberto={equipes.length === 0}>
            <FormAcao
              action={criarEquipeAction.bind(null, projeto.id)}
              className="flex flex-wrap items-end gap-3"
            >
              <div className="grid gap-1.5">
                <Label htmlFor="equipe-codigo">Código</Label>
                <Input id="equipe-codigo" name="codigo" placeholder="ARQ" className="w-28 uppercase" required />
              </div>
              <div className="grid gap-1.5 flex-1 min-w-48">
                <Label htmlFor="equipe-nome">Nome</Label>
                <Input id="equipe-nome" name="nome" placeholder="Arquitetura" required />
              </div>
              <Button type="submit">Criar equipe</Button>
            </FormAcao>
          </Recolhivel>
        )}
      </section>
      <RolarParaAncora />
    </div>
  );
}
