"use client";

import { ModusWcAlert, ModusWcButton, ModusWcModal, ModusWcTypography } from "@trimble-oss/moduswebcomponents-react";
import { useEffect, useRef, useState } from "react";
import type { EstadoForm } from "@/lib/form";

const elemento = (id: string) => document.getElementById(id) as HTMLDialogElement | null;
export const abrirDialogo = (id: string) => elemento(id)?.showModal();

/**
 * Diálogo com uma ação: mostra o erro que ela devolver e só fecha se der certo.
 * Fica sempre na página (o Modus move o conteúdo no DOM); abrir e fechar é com
 * o <dialog> do navegador.
 */
export function Dialogo({
  id,
  titulo,
  botao,
  perigo = false,
  aoConfirmar,
  aoFechar,
  children,
}: {
  id: string;
  titulo: string;
  botao: string;
  perigo?: boolean;
  aoConfirmar: () => Promise<EstadoForm>;
  /** Sempre que fechar: depois de dar certo, em Cancelar ou com Esc. */
  aoFechar?: () => void;
  children: React.ReactNode;
}) {
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  // guarda a versão mais nova da função sem reassinar o evento a cada render
  const fechar = useRef(aoFechar);
  useEffect(() => {
    fechar.current = aoFechar;
  });
  useEffect(() => {
    // o Modus cria o <dialog> depois, e "close" não sobe pelo DOM: daí o "capture"
    const aoFecharDialogo = (e: Event) => {
      if ((e.target as HTMLElement).id !== id) return;
      setErro(null);
      fechar.current?.();
    };
    document.addEventListener("close", aoFecharDialogo, true);
    return () => document.removeEventListener("close", aoFecharDialogo, true);
  }, [id]);

  async function confirmar() {
    if (enviando) return;
    setErro(null);
    setEnviando(true);
    try {
      const estado = await aoConfirmar();
      if (estado.erro) setErro(estado.erro);
      else elemento(id)?.close();
    } catch {
      setErro("Não foi possível concluir. Confira sua conexão e tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <ModusWcModal modalId={id} aria-labelledby={`${id}-titulo`} backdrop="static" showClose={false}>
      <div slot="header">
        <ModusWcTypography id={`${id}-titulo`} hierarchy="h2" size="lg" weight="semibold" label={titulo} />
      </div>
      <div
        slot="content"
        className="flex flex-col gap-4"
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
            e.preventDefault();
            void confirmar();
          }
        }}
      >
        <div role="alert" className={erro ? "" : "hidden"}>
          <ModusWcAlert variant="error" alertTitle={erro ?? ""} />
        </div>
        {children}
      </div>
      <div slot="footer" className="flex w-full flex-wrap justify-end gap-2">
        <ModusWcButton size="sm" color="tertiary" variant="outlined" onButtonClick={() => elemento(id)?.close()}>
          Cancelar
        </ModusWcButton>
        <ModusWcButton
          size="sm"
          color={perigo ? "danger" : "primary"}
          disabled={enviando}
          onButtonClick={() => void confirmar()}
        >
          <span>{enviando ? "Aguarde…" : botao}</span>
        </ModusWcButton>
      </div>
    </ModusWcModal>
  );
}
