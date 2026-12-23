"use client";

// UM DOCUMENTO: em que estado está, o que falta para avançar e as revisões.

import {
  ModusWcAlert,
  ModusWcButton,
  ModusWcCard,
  ModusWcIcon,
  ModusWcStepper,
  ModusWcTable,
  ModusWcTypography,
} from "@trimble-oss/moduswebcomponents-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { avancarEstadoAction } from "@/app/(app)/projetos/[id]/documentos/actions";
import type { obterDocumento } from "@/aplicacao/documento/casos-de-uso";
import { useMontado } from "@/components/casca/navegador";
import { abrirDialogo, Dialogo } from "@/components/dialogo";
import { celulaBotao } from "@/components/modus/celulas";
import { nomeDeExibicao } from "@/dominio/compartilhado/usuario";
import {
  ESTADOS_DOCUMENTO,
  EXPLICACAO_ESTADO,
  extensao,
  revisaoAtual,
  ROTULO_ESTADO,
  rotuloRevisao,
  type Revisao,
} from "@/dominio/documento/documento";
import { baixarDescompactado } from "@/infra/navegador/envio";
import { formatarData, formatarTamanho, urlDaRevisao } from "@/lib/formatar";
import { DialogoEnvio } from "./dialogo-envio";

const AVANCAR = "dialogo-avancar";
const REVISAO = "dialogo-revisao";

type Props = Pick<
  Awaited<ReturnType<typeof obterDocumento>>,
  "projeto" | "documento" | "equipe" | "caminho" | "transicao" | "possoEnviarRevisao"
>;

export function FichaDocumento({ projeto, documento, equipe, caminho, transicao, possoEnviarRevisao }: Props) {
  const montado = useMontado();
  const [aviso, setAviso] = useState<string | null>(null);
  const [download, setDownload] = useState<{ texto: string; falhou: boolean } | null>(null);

  const colunas = useMemo(() => {
    async function baixar(revisao: Revisao) {
      if (!revisao.compactado) {
        window.location.assign(urlDaRevisao(documento.id, revisao.numero, true));
        return;
      }
      const { nomeArquivo } = revisao;
      setDownload({ texto: `Baixando ${nomeArquivo}…`, falhou: false });
      try {
        const resposta = await fetch(`${urlDaRevisao(documento.id, revisao.numero)}?link=1`);
        if (!resposta.ok) throw new Error(`Link recusado (${resposta.status})`);
        const { url } = (await resposta.json()) as { url: string };
        await baixarDescompactado(url, nomeArquivo, (f) =>
          setDownload({ texto: `Baixando ${nomeArquivo}: ${Math.floor(f * 100)}%`, falhou: false }),
        );
        setDownload(null);
      } catch (erro) {
        console.error(erro);
        setDownload({ texto: `Não foi possível baixar ${nomeArquivo}. Tente de novo.`, falhou: true });
      }
    }
    return [
      { id: "numero", accessor: "numero", header: "Revisão", cellRenderer: (v: unknown) => rotuloRevisao(Number(v)) },
      // antes das outras: no celular, Baixar precisa aparecer sem rolar a tabela
      {
        id: "acoes",
        accessor: "id",
        header: "Ações",
        cellRenderer: (_: unknown, linha: unknown) => {
          const revisao = linha as Revisao;
          const alvo = rotuloRevisao(revisao.numero);
          const grupo = document.createElement("div");
          grupo.className = "flex gap-2 whitespace-nowrap";
          // compactado (IFC) não abre direto no navegador: só baixa
          if (!revisao.compactado) {
            grupo.append(
              celulaBotao("Abrir", alvo, () =>
                window.open(urlDaRevisao(documento.id, revisao.numero), "_blank", "noopener"),
              ),
            );
          }
          grupo.append(celulaBotao("Baixar", alvo, () => void baixar(revisao)));
          return grupo;
        },
      },
      { id: "nomeArquivo", accessor: "nomeArquivo", header: "Arquivo", className: "min-w-40 [overflow-wrap:anywhere]" },
      {
        id: "enviadoPor",
        accessor: "enviadoPor",
        header: "Enviado por",
        cellRenderer: (v: unknown) => nomeDeExibicao(v as Revisao["enviadoPor"]),
      },
      {
        id: "enviadoEm",
        accessor: "enviadoEm",
        header: "Quando",
        cellRenderer: (v: unknown) => formatarData(String(v)),
      },
      {
        id: "tamanho",
        accessor: "tamanho",
        header: "Tamanho",
        cellRenderer: (v: unknown) => formatarTamanho(Number(v)),
      },
    ];
  }, [documento.id]);
  // da mais nova para a mais antiga
  const revisoes = useMemo(() => [...documento.revisoes].reverse(), [documento.revisoes]);

  if (!montado) return <p className="text-sm text-muted-foreground">Carregando…</p>;

  const pasta = caminho.at(-1);
  const base = `/projetos/${projeto.id}/documentos`;
  const posicao = ESTADOS_DOCUMENTO.indexOf(documento.estado);
  const verbo = transicao?.destino === "publicado" ? "Publicar" : "Compartilhar";
  const quemPode = transicao?.quemPode.map(nomeDeExibicao).join(", ");

  return (
    <div className="flex flex-col gap-4">
      <div className="min-w-0">
        <Link href={pasta ? `${base}?pasta=${pasta.id}` : base} className="text-sm text-muted-foreground hover:underline">
          ← {["Documentos", ...caminho.map((p) => p.nome)].join(" / ")}
        </Link>
        <div className="mt-2 [overflow-wrap:anywhere]">
          <ModusWcTypography hierarchy="h1" size="2xl" weight="bold" label={documento.nome} />
        </div>
        <p className="text-sm text-muted-foreground">
          {`Revisão ${rotuloRevisao(revisaoAtual(documento).numero)}${equipe ? ` · Equipe ${equipe.codigo} · ${equipe.nome}` : ""}`}
        </p>
      </div>

      <div role="status" className={aviso ? "[overflow-wrap:anywhere]" : "hidden"}>
        <ModusWcAlert variant="success" alertTitle="Tudo certo" alertDescription={aviso ?? ""} />
      </div>

      <ModusWcCard bordered padding="compact">
        <div slot="title" className="mb-4 flex w-full min-w-0 items-center gap-2">
          <ModusWcIcon name="flag" version="2.0" decorative />
          <ModusWcTypography
            hierarchy="h2"
            size="lg"
            weight="semibold"
            label={`Estado: ${ROTULO_ESTADO[documento.estado]}`}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="overflow-x-auto">
            <ModusWcStepper
              aria-label="Caminho do documento até a publicação"
              customClass="w-full"
              steps={ESTADOS_DOCUMENTO.map((e, i) => ({
                label: ROTULO_ESTADO[e],
                content: i < posicao ? "✓" : String(i + 1),
                color: i <= posicao ? "primary" : undefined,
              }))}
            />
          </div>
          <p className="text-sm">{EXPLICACAO_ESTADO[documento.estado]}</p>
          <p className="text-sm text-muted-foreground">
            {!transicao
              ? "Este é o último estado. Uma nova revisão volta o documento para Em progresso."
              : `Próximo passo: ${verbo.toLowerCase()}. ${quemPode ? `Quem pode: ${quemPode}.` : "Ninguém no projeto tem essa permissão ainda."}`}
          </p>
        </div>
        <div
          slot="actions"
          className={transicao?.permitido ? "modus-wc-justify-end flex w-full flex-wrap gap-2" : "oculto"}
        >
          <ModusWcButton size="sm" color="primary" onButtonClick={() => abrirDialogo(AVANCAR)}>
            <ModusWcIcon name="arrow-right" version="2.0" size="xs" decorative />
            <span>{verbo}</span>
          </ModusWcButton>
        </div>
      </ModusWcCard>

      <ModusWcCard bordered padding="compact">
        <div slot="title" className="mb-4 flex w-full min-w-0 items-center gap-2">
          <ModusWcIcon name="clock" version="2.0" decorative />
          <ModusWcTypography hierarchy="h2" size="lg" weight="semibold" label="Revisões" />
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <p
            role={download?.falhou ? "alert" : "status"}
            className={
              download ? `text-sm ${download.falhou ? "text-[color:var(--modus-wc-color-error)]" : ""}` : "hidden"
            }
          >
            {download?.texto ?? ""}
          </p>
          <div className="overflow-x-auto">
            <ModusWcTable
              caption="Revisões do documento, da mais nova para a mais antiga"
              columns={colunas}
              data={revisoes}
              sortable={false}
              hover
              zebra
            />
          </div>
          <p className={possoEnviarRevisao ? "hidden" : "text-sm text-muted-foreground"}>
            {`Só a equipe ${equipe?.codigo ?? "que produziu"} envia revisões deste documento.`}
          </p>
        </div>
        <div
          slot="actions"
          className={possoEnviarRevisao ? "modus-wc-justify-end flex w-full flex-wrap gap-2" : "oculto"}
        >
          <ModusWcButton
            size="sm"
            color="tertiary"
            variant="outlined"
            onButtonClick={() => {
              setAviso(null);
              abrirDialogo(REVISAO);
            }}
          >
            <ModusWcIcon name="upload-simple" version="2.0" size="xs" decorative />
            Nova revisão
          </ModusWcButton>
        </div>
      </ModusWcCard>

      <Dialogo
        id={AVANCAR}
        titulo={`${verbo} documento`}
        botao={verbo}
        aoConfirmar={async () => {
          const destino = transicao!.destino;
          const resultado = await avancarEstadoAction(projeto.id, documento.id);
          if (!resultado.erro) setAviso(`O documento agora está ${ROTULO_ESTADO[destino]}.`);
          return resultado;
        }}
      >
        <p className="text-sm">
          <strong>{documento.nome}</strong>
          <span>
            {transicao?.destino === "publicado"
              ? " será aprovado para uso em contratação e obra."
              : " ficará visível para todos do projeto, para as outras equipes coordenarem."}
          </span>
        </p>
        <p className="text-sm text-muted-foreground">
          Para voltar a Em progresso, a equipe envia uma nova revisão.
        </p>
      </Dialogo>

      <DialogoEnvio
        id={REVISAO}
        projetoId={projeto.id}
        para={{
          tipo: "revisao",
          documentoId: documento.id,
          extensao: extensao(revisaoAtual(documento).nomeArquivo),
          visivelATodos: documento.estado !== "wip",
        }}
        aoConcluir={(nome) => setAviso(`${nome} foi enviado. O documento voltou para Em progresso.`)}
      />
    </div>
  );
}
