"use client";

// Formulário de envio (documento novo ou revisão). O arquivo vai direto ao
// armazenamento, então este formulário conduz os três passos:
// preparar (servidor) → compactar e enviar (navegador) → concluir (servidor).

import { useEffect, useRef, useState } from "react";
import type { AlvoDoEnvio } from "@/aplicacao/documento/casos-de-uso";
import { ErroDominio } from "@/dominio/compartilhado/erros";
import { tipoMimeSeguro, validarArquivo, validarTamanhoGuardado } from "@/dominio/documento/documento";
import { compactarSeValer, enviarDireto } from "@/infra/navegador/envio";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatarTamanho } from "@/lib/formatar";
import { concluirEnvioAction, descartarEnvioAction, prepararEnvioAction } from "./actions";

type Props = {
  projetoId: string;
  /** Documento novo: a equipe vem do campo "equipeId", passado em children. */
  alvo: { tipo: "documento"; pastaId: string | null } | { tipo: "revisao"; documentoId: string };
  rotulo: string;
  botao: string;
  children?: React.ReactNode;
};

type Andamento = { texto: string; fracao: number | null };

export function FormularioEnvio({ projetoId, alvo, rotulo, botao, children }: Props) {
  const [andamento, setAndamento] = useState<Andamento | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const cancelamento = useRef<AbortController | null>(null);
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

  async function enviar(arquivo: File, destinoFinal: AlvoDoEnvio, sinal: AbortSignal): Promise<string | null> {
    validarArquivo({ nome: arquivo.name, tamanho: arquivo.size });
    const escolhido = { nome: arquivo.name, tamanho: arquivo.size };

    // antes de compactar: quem não pode enviar descobre na hora
    setAndamento({ texto: "Conferindo…", fracao: null });
    const preparo = await prepararEnvioAction(projetoId, destinoFinal, escolhido);
    if (preparo.erro !== null) return preparo.erro;

    const { conteudo, compactado } = await compactarSeValer(arquivo, {
      sinal,
      aoProgredir: (fracao) => setAndamento({ texto: "Compactando…", fracao }),
    });
    validarTamanhoGuardado(conteudo.size, compactado);

    const texto = compactado
      ? `Enviando ${formatarTamanho(conteudo.size)} (eram ${formatarTamanho(arquivo.size)})…`
      : `Enviando ${formatarTamanho(conteudo.size)}…`;
    setAndamento({ texto, fracao: 0 });
    try {
      await enviarDireto(preparo.destino, conteudo, compactado ? "application/gzip" : tipoMimeSeguro(arquivo.name), {
        sinal,
        aoProgredir: (fracao) => setAndamento({ texto, fracao }),
      });
      sinal.throwIfAborted();
    } catch (falha) {
      await descartarEnvioAction(projetoId, preparo.caminho);
      throw falha;
    }

    setAndamento({ texto: "Registrando…", fracao: null });
    return (await concluirEnvioAction(projetoId, destinoFinal, { ...escolhido, caminho: preparo.caminho, compactado })).erro;
  }

  async function aoEnviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const dados = new FormData(formulario);
    const arquivo = dados.get("arquivo");
    if (enviando || !(arquivo instanceof File)) return;

    const controle = new AbortController();
    cancelamento.current = controle;
    setErro(null);
    try {
      const destinoFinal: AlvoDoEnvio =
        alvo.tipo === "documento" ? { ...alvo, equipeId: String(dados.get("equipeId") ?? "") } : alvo;
      const mensagem = await enviar(arquivo, destinoFinal, controle.signal);
      setErro(mensagem);
      if (!mensagem) formulario.reset();
    } catch (falha) {
      if (controle.signal.aborted) setErro("Envio cancelado.");
      else if (falha instanceof ErroDominio) setErro(falha.message);
      else {
        console.error(falha);
        setErro("O envio não foi concluído. Verifique a conexão e tente de novo.");
      }
    } finally {
      cancelamento.current = null;
      setAndamento(null);
    }
  }

  return (
    <form onSubmit={aoEnviar} className="flex flex-wrap items-end gap-3">
      <fieldset disabled={enviando} className="contents">
        {children}
        <div className="grid gap-1.5 flex-1 min-w-56">
          <Label htmlFor="arquivo">{rotulo}</Label>
          <Input id="arquivo" name="arquivo" type="file" required />
        </div>
        <Button type="submit">{botao}</Button>
      </fieldset>
      {andamento && (
        <div className="basis-full flex flex-wrap items-center gap-3 text-sm">
          <span id="andamento-envio" role="status">
            {andamento.texto}
          </span>
          {/* sem value, o navegador mostra a barra "em andamento" */}
          <progress
            className="h-2 flex-1 min-w-40"
            aria-labelledby="andamento-envio"
            value={andamento.fracao ?? undefined}
          />
          <span className="w-10 text-right tabular-nums">
            {andamento.fracao !== null && `${Math.floor(andamento.fracao * 100)}%`}
          </span>
          {andamento.fracao !== null && (
            <Button type="button" variant="outline" size="sm" onClick={() => cancelamento.current?.abort()}>
              Cancelar
            </Button>
          )}
        </div>
      )}
      {erro && (
        <p role="alert" className="text-sm text-red-500 basis-full">
          {erro}
        </p>
      )}
    </form>
  );
}
