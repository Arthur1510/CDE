// PROVA DE CONCEITO: a mesma página do projeto (membros e equipes) com o
// Trimble Modus, atrás do adaptador @/components/modus. Mesmos casos de uso
// e mesmas Server Actions da página atual: só a apresentação muda.

import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { obterProjeto } from "@/aplicacao/projeto/casos-de-uso";
import { ErroNaoEncontrado } from "@/dominio/compartilhado/erros";
import { nomeDeExibicao } from "@/dominio/compartilhado/usuario";
import { ehAdministrador } from "@/dominio/permissao/papel";
import { deps } from "@/infra/container";
import {
  Botao,
  CampoTexto,
  Cartao,
  Etiqueta,
  FormularioAcao,
  Selecao,
  Tabela,
  TemaModus,
} from "@/components/modus";
import { adicionarMembroEquipeAction, criarEquipeAction, definirMembroAction } from "../../actions";
import { removerMembroEscolhidoAction } from "./actions";

type Props = { params: Promise<{ id: string }> };

export default function ProjetoModusPage({ params }: Props) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Carregando…</p>}>
      <ProjetoModus params={params} />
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

async function ProjetoModus({ params }: Props) {
  const { id } = await params;
  const { projeto, membros, equipes, usuarioId, meuPapel, possoGerenciarMembros, papeisDisponiveis } =
    await carregar(id);
  const leitor = papeisDisponiveis.find((p) => p.chaveSistema === "leitor");

  return (
    <TemaModus>
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          <Link href={`/projetos/${projeto.id}`} className="text-sm text-muted-foreground hover:underline">
            ← Versão atual desta página
          </Link>
          <div className="flex items-center gap-2">
            <Etiqueta>{projeto.codigo}</Etiqueta>
            <Etiqueta destaque>Seu papel: {meuPapel.nome}</Etiqueta>
          </div>
          <h1 className="text-2xl font-bold">{projeto.nome}</h1>
          {projeto.descricao && <p className="text-muted-foreground">{projeto.descricao}</p>}
        </div>

        {/* MEMBROS -------------------------------------------------- */}
        <Cartao>
          <h2 className="text-lg font-semibold">Membros</h2>
          <Tabela
            legenda="Membros do projeto"
            colunas={[
              { chave: "nome", titulo: "Pessoa", largura: "40%" },
              { chave: "email", titulo: "E-mail", largura: "35%" },
              { chave: "papel", titulo: "Papel", largura: "25%" },
            ]}
            linhas={membros.map((m) => ({
              nome: nomeDeExibicao(m) + (m.usuarioId === usuarioId ? " (você)" : ""),
              email: m.email,
              papel: m.papel.nome + (ehAdministrador(m.papel) ? " ★" : ""),
            }))}
          />

          {possoGerenciarMembros && (
            <div className="grid gap-6 md:grid-cols-2 pt-2">
              <FormularioAcao
                action={definirMembroAction.bind(null, projeto.id)}
                className="flex flex-col gap-3"
              >
                <h3 className="font-medium text-sm">Adicionar ou alterar papel</h3>
                <CampoTexto nome="email" rotulo="E-mail (a pessoa já precisa ter conta)" tipo="email" obrigatorio />
                <Selecao
                  nome="papelId"
                  rotulo="Papel"
                  valorInicial={leitor?.id}
                  opcoes={papeisDisponiveis.map((p) => ({ valor: p.id, rotulo: p.nome }))}
                />
                <div>
                  <Botao tipo="submit">Salvar</Botao>
                </div>
              </FormularioAcao>

              <FormularioAcao
                action={removerMembroEscolhidoAction.bind(null, projeto.id)}
                className="flex flex-col gap-3"
              >
                <h3 className="font-medium text-sm">Remover do projeto</h3>
                <Selecao
                  nome="usuarioId"
                  rotulo="Pessoa"
                  opcoes={membros.map((m) => ({ valor: m.usuarioId, rotulo: nomeDeExibicao(m) }))}
                />
                <div>
                  <Botao tipo="submit" cor="perigo" variante="contorno">
                    Remover
                  </Botao>
                </div>
              </FormularioAcao>
            </div>
          )}
        </Cartao>

        {/* EQUIPES -------------------------------------------------- */}
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">Equipes</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {equipes.map((equipe) => {
              const foraDaEquipe = membros.filter(
                (m) => !equipe.membros.some((em) => em.usuarioId === m.usuarioId),
              );
              return (
                <Cartao key={equipe.id}>
                  <div className="flex items-center gap-2">
                    <Etiqueta destaque>{equipe.codigo}</Etiqueta>
                    <span className="font-medium">{equipe.nome}</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {equipe.membros.length ? (
                      equipe.membros.map((p) => <Etiqueta key={p.usuarioId}>{nomeDeExibicao(p)}</Etiqueta>)
                    ) : (
                      <span className="text-sm text-muted-foreground">Ninguém ainda.</span>
                    )}
                  </div>
                  {possoGerenciarMembros && foraDaEquipe.length > 0 && (
                    <FormularioAcao
                      action={adicionarMembroEquipeAction.bind(null, projeto.id, equipe.id)}
                      className="flex flex-col gap-2"
                    >
                      <Selecao
                        nome="usuarioId"
                        rotulo="Adicionar à equipe"
                        opcoes={foraDaEquipe.map((m) => ({ valor: m.usuarioId, rotulo: nomeDeExibicao(m) }))}
                      />
                      <div>
                        <Botao tipo="submit" variante="contorno" tamanho="sm">
                          Adicionar
                        </Botao>
                      </div>
                    </FormularioAcao>
                  )}
                </Cartao>
              );
            })}
          </div>

          {possoGerenciarMembros && (
            <Cartao>
              <h3 className="font-medium text-sm">Nova equipe</h3>
              <FormularioAcao
                action={criarEquipeAction.bind(null, projeto.id)}
                className="grid gap-3 md:grid-cols-[10rem_1fr_auto] items-end"
              >
                <CampoTexto nome="codigo" rotulo="Código" placeholder="ARQ" obrigatorio />
                <CampoTexto nome="nome" rotulo="Nome" placeholder="Arquitetura" obrigatorio />
                <div>
                  <Botao tipo="submit">Criar equipe</Botao>
                </div>
              </FormularioAcao>
            </Cartao>
          )}
        </div>
      </div>
    </TemaModus>
  );
}
