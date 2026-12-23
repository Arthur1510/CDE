"use client";

// ENVIAR ARQUIVO (documento novo ou revisão). O arquivo vai direto ao
// armazenamento, então este diálogo conduz os três passos:
// preparar (servidor) → compactar e enviar (navegador) → concluir (servidor).

import { ModusWcFileDropzone, ModusWcProgress, ModusWcSelect } from "@trimble-oss/moduswebcomponents-react";
import { useEffect, useRef, useState } from "react";
import {
  concluirEnvioAction,
  descartarEnvioAction,
  prepararEnvioAction,
} from "@/app/(app)/projetos/[id]/documentos/actions";
import type { AlvoDoEnvio } from "@/aplicacao/documento/casos-de-uso";
import { Dialogo } from "@/components/dialogo";
import { lerCampo, valorDe } from "@/components/modus/campos";
import { ErroDominio } from "@/dominio/compartilhado/erros";
import { tipoMimeSeguro, validarArquivo, validarTamanhoGuardado } from "@/dominio/documento/documento";
import { compactarSeValer, enviarDireto } from "@/infra/navegador/envio";
import type { EstadoForm } from "@/lib/form";
import { formatarTamanho } from "@/lib/formatar";

type Opcao = { label: string; value: string };

type Props = {
  id: string;
  projetoId: string;
  /** Documento novo: a pessoa escolhe a pasta e a equipe. Revisão: já se sabe. */
  para:
    | { tipo: "documento"; pastas: Opcao[]; equipes: Opcao[]; pasta: string; aoMudarPasta: (id: string) => void }
    | { tipo: "revisao"; documentoId: string; extensao: string };
  aoConcluir: (nomeArquivo: string, pastaId: string) => void;
};

type Andamento = { texto: string; fracao: number | null };

export function DialogoEnvio({ id, projetoId, para, aoConcluir }: Props) {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [recusa, setRecusa] = useState<string | null>(null);
  const [equipe, setEquipe] = useState(para.tipo === "documento" ? (para.equipes[0]?.value ?? "") : "");
  const [andamento, setAndamento] = useState<Andamento | null>(null);
  const cancelamento = useRef<AbortController | null>(null);
  const zona = useRef<HTMLModusWcFileDropzoneElement>(null);
  const enviando = andamento !== null;

  // sair da tela cancela o envio…
  useEffect(() => () => cancelamento.current?.abort(), []);
  // …e fechar a aba pede confirmação antes
  useEffect(() => {
    if (!enviando) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [enviando]);

  function escolher(novo: File | undefined) {
    if (!novo) return;
    setArquivo(novo);
    setRecusa(null);
    try {
      // avisa na hora, sem esperar o clique em Enviar
      validarArquivo({ nome: novo.name, tamanho: novo.size });
    } catch (erro) {
      setRecusa(erro instanceof ErroDominio ? erro.message : "Não foi possível ler este arquivo.");
    }
  }

  function limpar() {
    cancelamento.current?.abort();
    setArquivo(null);
    setRecusa(null);
    void zona.current?.reset();
  }

  async function enviar(escolhido: File, alvo: AlvoDoEnvio, sinal: AbortSignal): Promise<string | null> {
    const dados = { nome: escolhido.name, tamanho: escolhido.size };

    // antes de compactar: quem não pode enviar descobre na hora
    setAndamento({ texto: "Conferindo…", fracao: null });
    const preparo = await prepararEnvioAction(projetoId, alvo, dados);
    if (preparo.erro !== null) return preparo.erro;

    const { conteudo, compactado } = await compactarSeValer(escolhido, {
      sinal,
      aoProgredir: (fracao) => setAndamento({ texto: "Compactando…", fracao }),
    });
    validarTamanhoGuardado(conteudo.size, compactado);

    const texto = compactado
      ? `Enviando ${formatarTamanho(conteudo.size)} (eram ${formatarTamanho(escolhido.size)})…`
      : `Enviando ${formatarTamanho(conteudo.size)}…`;
    setAndamento({ texto, fracao: 0 });
    try {
      await enviarDireto(preparo.destino, conteudo, compactado ? "application/gzip" : tipoMimeSeguro(escolhido.name), {
        sinal,
        aoProgredir: (fracao) => setAndamento({ texto, fracao }),
      });
      sinal.throwIfAborted();
    } catch (falha) {
      await descartarEnvioAction(projetoId, preparo.caminho);
      throw falha;
    }

    setAndamento({ texto: "Registrando…", fracao: null });
    return (await concluirEnvioAction(projetoId, alvo, { ...dados, caminho: preparo.caminho, compactado })).erro;
  }

  async function confirmar(): Promise<EstadoForm> {
    if (!arquivo) return { erro: "Escolha um arquivo." };
    if (recusa) return { erro: recusa };
    const pastaId = para.tipo === "documento" ? lerCampo(`${id}-pasta`) : "";
    const alvo: AlvoDoEnvio =
      para.tipo === "documento"
        ? { tipo: "documento", pastaId: pastaId || null, equipeId: lerCampo(`${id}-equipe`) }
        : { tipo: "revisao", documentoId: para.documentoId };

    const controle = new AbortController();
    cancelamento.current = controle;
    try {
      const erro = await enviar(arquivo, alvo, controle.signal);
      if (!erro) aoConcluir(arquivo.name, pastaId);
      return { erro };
    } catch (falha) {
      if (controle.signal.aborted) return { erro: null }; // cancelado: o diálogo já fechou
      if (falha instanceof ErroDominio) return { erro: falha.message };
      console.error(falha);
      return { erro: "O envio não foi concluído. Verifique a conexão e tente de novo." };
    } finally {
      cancelamento.current = null;
      setAndamento(null);
    }
  }

  return (
    <Dialogo
      id={id}
      titulo={para.tipo === "documento" ? "Enviar arquivo" : "Nova revisão"}
      botao="Enviar"
      aoConfirmar={confirmar}
      aoFechar={limpar}
    >
      <div className="flex flex-col gap-1">
        <ModusWcFileDropzone
          ref={zona}
          aria-label="Escolher arquivo"
          disabled={enviando}
          acceptFileTypes={para.tipo === "revisao" && para.extensao ? `.${para.extensao}` : undefined}
          instructions="Arraste o arquivo para cá ou clique para escolher"
          fileDraggedOverInstructions="Solte o arquivo aqui"
          invalidFileTypeMessage={
            para.tipo === "revisao" ? `A revisão deve ser um arquivo .${para.extensao}` : "Tipo de arquivo não aceito"
          }
          onFileSelect={(e) => escolher(e.detail[0])}
        />
        <p className="text-sm break-words" data-testid="arquivo-escolhido">
          {arquivo ? `${arquivo.name} · ${formatarTamanho(arquivo.size)}` : "Nenhum arquivo escolhido"}
        </p>
        <p role="alert" className={recusa ? "text-sm text-[color:var(--modus-wc-color-error)]" : "hidden"}>
          {recusa ?? ""}
        </p>
        <p className="text-xs text-muted-foreground">
          Até 50 MB. IFC até 500 MB: ele é compactado antes do envio e volta ao original no download.
        </p>
      </div>

      <div className={para.tipo === "documento" ? "flex flex-col gap-4" : "hidden"}>
        <ModusWcSelect
          inputId={`${id}-pasta`}
          label="Pasta"
          disabled={enviando}
          options={para.tipo === "documento" ? para.pastas : []}
          value={para.tipo === "documento" ? para.pasta : ""}
          onInputChange={(e) => para.tipo === "documento" && para.aoMudarPasta(valorDe(e))}
        />
        <ModusWcSelect
          inputId={`${id}-equipe`}
          label="Equipe que produziu"
          disabled={enviando}
          options={para.tipo === "documento" ? para.equipes : []}
          value={equipe}
          onInputChange={(e) => setEquipe(valorDe(e))}
        />
      </div>

      <p className="text-sm">
        {para.tipo === "documento"
          ? "O documento começa Em progresso: só a equipe escolhida o vê, até ser compartilhado."
          : "O documento volta para Em progresso, e as revisões anteriores continuam guardadas."}
      </p>

      <div className={enviando ? "flex flex-col gap-1" : "hidden"}>
        <p role="status" className="flex justify-between gap-3 text-sm tabular-nums">
          <span>{andamento?.texto ?? ""}</span>
          <span>{andamento?.fracao != null ? `${Math.floor(andamento.fracao * 100)}%` : ""}</span>
        </p>
        <ModusWcProgress
          aria-label="Andamento do envio"
          max={100}
          value={(andamento?.fracao ?? 0) * 100}
          indeterminate={andamento?.fracao == null}
        />
      </div>
    </Dialogo>
  );
}
