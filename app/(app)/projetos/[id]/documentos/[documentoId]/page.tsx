import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { obterDocumento } from "@/aplicacao/documento/casos-de-uso";
import { ErroNaoEncontrado } from "@/dominio/compartilhado/erros";
import { nomeDeExibicao } from "@/dominio/compartilhado/usuario";
import { ROTULO_ESTADO, revisaoAtual, rotuloRevisao } from "@/dominio/documento/documento";
import { deps } from "@/infra/container";
import { SeloEstado } from "@/components/estado-documento";
import { FormAcao } from "@/components/form-acao";
import { Button } from "@/components/ui/button";
import { formatarData, formatarTamanho, urlDaRevisao } from "@/lib/formatar";
import { avancarEstadoAction } from "../actions";
import { BotaoBaixarCompactado } from "../botao-baixar";
import { FormularioEnvio } from "../formulario-envio";

type Props = { params: Promise<{ id: string; documentoId: string }> };

export default function DocumentoPage({ params }: Props) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Carregando…</p>}>
      <Documento params={params} />
    </Suspense>
  );
}

async function carregar(id: string, documentoId: string) {
  try {
    return await obterDocumento(await deps(), id, documentoId);
  } catch (erro) {
    if (erro instanceof ErroNaoEncontrado) notFound();
    throw erro;
  }
}

async function Documento({ params }: Props) {
  const { id, documentoId } = await params;
  const { projeto, documento, equipe, caminho, transicao, possoEnviarRevisao } = await carregar(id, documentoId);

  const pastaDoDocumento = caminho.at(-1);
  const voltar = `/projetos/${projeto.id}/documentos${pastaDoDocumento ? `?pasta=${pastaDoDocumento.id}` : ""}`;
  // da mais nova para a mais antiga
  const revisoes = [...documento.revisoes].reverse();

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link href={voltar} className="text-sm text-muted-foreground hover:underline">
          ← {["Raiz", ...caminho.map((p) => p.nome)].join(" / ")}
        </Link>
        <h1 className="text-2xl font-bold mt-3">{documento.nome}</h1>
        <div className="flex flex-wrap items-center gap-4 mt-2 text-sm">
          <SeloEstado estado={documento.estado} />
          <span>
            Revisão atual: <span className="font-mono">{rotuloRevisao(revisaoAtual(documento).numero)}</span>
          </span>
          {equipe && (
            <span>
              Equipe originadora: <span className="font-mono">{equipe.codigo}</span> · {equipe.nome}
            </span>
          )}
        </div>
      </div>

      {/* FLUXO ISO 19650 ------------------------------------------------- */}
      <section className="border rounded-lg p-5 flex flex-col gap-3">
        <h2 className="font-semibold">Estado</h2>
        <p className="text-sm text-muted-foreground">
          Em progresso → Compartilhado → Publicado. Uma revisão nova volta o documento para “Em progresso”.
        </p>
        {transicao ? (
          transicao.permitido ? (
            <FormAcao action={avancarEstadoAction.bind(null, projeto.id, documento.id)} className="flex flex-col items-start gap-2">
              <Button type="submit">
                {transicao.destino === "compartilhado" ? "Compartilhar" : "Publicar"} (levar para “
                {ROTULO_ESTADO[transicao.destino]}”)
              </Button>
            </FormAcao>
          ) : (
            <p className="text-sm">
              Próximo estado: {ROTULO_ESTADO[transicao.destino]}. <span className="text-muted-foreground">{transicao.motivo}</span>
            </p>
          )
        ) : (
          <p className="text-sm">Publicado: este é o estado final.</p>
        )}
      </section>

      {/* REVISÕES -------------------------------------------------------- */}
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Revisões</h2>
        <ul className="divide-y border rounded-lg">
          {revisoes.map((revisao) => (
            <li key={revisao.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
              <div>
                <p className="font-medium">
                  <span className="font-mono">{rotuloRevisao(revisao.numero)}</span> · {revisao.nomeArquivo}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatarTamanho(revisao.tamanho)} · {nomeDeExibicao(revisao.enviadoPor)} · {formatarData(revisao.enviadoEm)}
                </p>
              </div>
              <div className="flex gap-2">
                {revisao.compactado ? (
                  <BotaoBaixarCompactado urlDoLink={`${urlDaRevisao(documento.id, revisao.numero)}?link=1`} />
                ) : (
                  <>
                    <Button asChild variant="outline" size="sm">
                      <a href={urlDaRevisao(documento.id, revisao.numero)} target="_blank" rel="noreferrer">
                        Abrir
                      </a>
                    </Button>
                    <Button asChild variant="ghost" size="sm">
                      <a href={urlDaRevisao(documento.id, revisao.numero, true)}>Baixar</a>
                    </Button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>

        {possoEnviarRevisao ? (
          <div className="border rounded-lg p-5">
            <FormularioEnvio
              projetoId={projeto.id}
              alvo={{ tipo: "revisao", documentoId: documento.id }}
              rotulo="Nova revisão (mesmo tipo de arquivo)"
              botao="Enviar revisão"
            />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Só quem é da equipe originadora (e pode enviar documentos) envia revisões.
          </p>
        )}
      </section>
    </div>
  );
}
