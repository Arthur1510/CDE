import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { navegarDocumentos } from "@/aplicacao/documento/casos-de-uso";
import { ErroNaoEncontrado } from "@/dominio/compartilhado/erros";
import { revisaoAtual, rotuloRevisao } from "@/dominio/documento/documento";
import { deps } from "@/infra/container";
import { SeloEstado } from "@/components/estado-documento";
import { FormAcao } from "@/components/form-acao";
import { SelectNativo } from "@/components/select-nativo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatarData, formatarTamanho } from "@/lib/formatar";
import {
  criarPastaAction,
  excluirPastaAction,
  renomearPastaAction,
} from "./actions";
import { FormularioEnvio } from "./formulario-envio";

// /projetos/<id>/documentos?pasta=<pastaId>  (sem ?pasta = a raiz do projeto)
type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pasta?: string }>;
};

export default function DocumentosPage(props: Props) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Carregando…</p>}>
      <Documentos {...props} />
    </Suspense>
  );
}

async function carregar(id: string, pastaId: string | null) {
  try {
    return await navegarDocumentos(await deps(), id, pastaId);
  } catch (erro) {
    if (erro instanceof ErroNaoEncontrado) notFound();
    throw erro;
  }
}

async function Documentos({ params, searchParams }: Props) {
  const { id } = await params;
  const pastaId = (await searchParams).pasta || null;
  const { projeto, caminho, subpastas, documentos, equipes, minhasEquipes, possoEnviar, possoOrganizarPastas } =
    await carregar(id, pastaId);

  const base = `/projetos/${projeto.id}/documentos`;
  const pastaAtual = caminho.at(-1) ?? null;
  const codigoDaEquipe = (equipeId: string) => equipes.find((e) => e.id === equipeId)?.codigo ?? "—";

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link href={`/projetos/${projeto.id}`} className="text-sm text-muted-foreground hover:underline">
          ← {projeto.codigo} · {projeto.nome}
        </Link>
        <h1 className="text-2xl font-bold mt-3">Documentos</h1>

        {/* Caminho até a pasta aberta */}
        <nav className="flex flex-wrap items-center gap-1 text-sm mt-2">
          <Link href={base} className="underline underline-offset-2">
            Raiz
          </Link>
          {caminho.map((pasta) => (
            <span key={pasta.id} className="flex items-center gap-1">
              <span className="text-muted-foreground">/</span>
              {pasta.id === pastaAtual?.id ? (
                <span className="font-medium">{pasta.nome}</span>
              ) : (
                <Link href={`${base}?pasta=${pasta.id}`} className="underline underline-offset-2">
                  {pasta.nome}
                </Link>
              )}
            </span>
          ))}
        </nav>
      </div>

      {/* CONTEÚDO DA PASTA ------------------------------------------- */}
      <section className="flex flex-col gap-3">
        {subpastas.length === 0 && documentos.length === 0 && (
          <p className="text-sm text-muted-foreground">Esta pasta está vazia.</p>
        )}

        {subpastas.length > 0 && (
          <ul className="divide-y border rounded-lg">
            {subpastas.map((pasta) => (
              <li key={pasta.id}>
                <Link href={`${base}?pasta=${pasta.id}`} className="block p-3 text-sm hover:bg-muted">
                  📁 {pasta.nome}
                </Link>
              </li>
            ))}
          </ul>
        )}

        {documentos.length > 0 && (
          <div className="border rounded-lg overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground border-b">
                <tr>
                  <th className="p-3 font-medium">Documento</th>
                  <th className="p-3 font-medium">Estado</th>
                  <th className="p-3 font-medium">Revisão</th>
                  <th className="p-3 font-medium">Equipe</th>
                  <th className="p-3 font-medium">Atualizado</th>
                  <th className="p-3 font-medium text-right">Tamanho</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {documentos.map((documento) => {
                  const atual = revisaoAtual(documento);
                  return (
                    <tr key={documento.id} className="hover:bg-muted">
                      <td className="p-3">
                        <Link href={`${base}/${documento.id}`} className="font-medium underline underline-offset-2">
                          {documento.nome}
                        </Link>
                      </td>
                      <td className="p-3">
                        <SeloEstado estado={documento.estado} />
                      </td>
                      <td className="p-3 font-mono">{rotuloRevisao(atual.numero)}</td>
                      <td className="p-3 font-mono">{codigoDaEquipe(documento.equipeId)}</td>
                      <td className="p-3 whitespace-nowrap">{formatarData(atual.enviadoEm)}</td>
                      <td className="p-3 text-right whitespace-nowrap">{formatarTamanho(atual.tamanho)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ENVIAR ARQUIVO ------------------------------------------------- */}
      <section className="border rounded-lg p-5 flex flex-col gap-3">
        <h2 className="font-semibold">Enviar arquivo para esta pasta</h2>
        {possoEnviar ? (
          <>
            {/* key: trocar de pasta cancela um envio em andamento e limpa o campo */}
            <FormularioEnvio
              key={pastaId}
              projetoId={projeto.id}
              alvo={{ tipo: "documento", pastaId }}
              rotulo="Arquivo (até 50 MB; IFC até 500 MB)"
              botao="Enviar"
            >
              <div className="grid gap-1.5">
                <Label htmlFor="equipeId">Equipe originadora</Label>
                <SelectNativo id="equipeId" name="equipeId">
                  {minhasEquipes.map((equipe) => (
                    <option key={equipe.id} value={equipe.id}>
                      {equipe.codigo} · {equipe.nome}
                    </option>
                  ))}
                </SelectNativo>
              </div>
            </FormularioEnvio>
            <p className="text-xs text-muted-foreground">
              O IFC é compactado antes do envio e precisa caber em 50 MB depois disso. O documento nasce “Em progresso” e
              só a sua equipe o vê até ser compartilhado.
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Para enviar, você precisa da permissão “enviar documentos” e participar de uma equipe do projeto.
          </p>
        )}
      </section>

      {/* PASTAS ------------------------------------------------------- */}
      {possoOrganizarPastas && (
        <section className="border rounded-lg p-5 flex flex-col gap-4">
          <h2 className="font-semibold">Pastas</h2>
          <FormAcao
            action={criarPastaAction.bind(null, projeto.id, pastaId)}
            className="flex flex-wrap items-end gap-3"
          >
            <div className="grid gap-1.5 flex-1 min-w-48">
              <Label htmlFor="nova-pasta">Nova pasta {pastaAtual ? `dentro de “${pastaAtual.nome}”` : "na raiz"}</Label>
              <Input id="nova-pasta" name="nome" required />
            </div>
            <Button type="submit" variant="outline">
              Criar pasta
            </Button>
          </FormAcao>

          {pastaAtual && (
            <div className="flex flex-wrap items-end gap-3">
              {/* key: ao renomear, o campo recomeça com o nome novo */}
              <FormAcao
                key={pastaAtual.nome}
                action={renomearPastaAction.bind(null, projeto.id, pastaAtual.id)}
                className="flex flex-wrap items-end gap-3"
              >
                <div className="grid gap-1.5">
                  <Label htmlFor="renomear-pasta">Nome desta pasta</Label>
                  <Input id="renomear-pasta" name="nome" defaultValue={pastaAtual.nome} required />
                </div>
                <Button type="submit" variant="outline">
                  Renomear
                </Button>
              </FormAcao>
              <FormAcao
                action={excluirPastaAction.bind(null, projeto.id, pastaAtual.id, pastaAtual.paiId)}
                className="flex flex-col"
              >
                <Button type="submit" variant="ghost">
                  Excluir pasta (só se estiver vazia)
                </Button>
              </FormAcao>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
