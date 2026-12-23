"use client";

import { useState } from "react";
import { baixarDescompactado } from "@/infra/navegador/envio";
import { Button } from "@/components/ui/button";

/** Baixa uma revisão guardada compactada e entrega o arquivo original. */
export function BotaoBaixarCompactado({ urlDoLink }: { urlDoLink: string }) {
  const [texto, setTexto] = useState<string | null>(null);
  const [falhou, setFalhou] = useState(false);

  async function baixar() {
    setFalhou(false);
    setTexto("Baixando…");
    try {
      const resposta = await fetch(urlDoLink);
      if (!resposta.ok) throw new Error(`Link recusado (${resposta.status})`);
      const { url, nomeArquivo } = (await resposta.json()) as { url: string; nomeArquivo: string };
      await baixarDescompactado(url, nomeArquivo, (f) => setTexto(`Baixando ${Math.floor(f * 100)}%`));
    } catch (erro) {
      console.error(erro);
      setFalhou(true);
    } finally {
      setTexto(null);
    }
  }

  return (
    <div className="flex items-center gap-2">
      {falhou && (
        <span role="alert" className="text-xs text-red-500">
          Não foi possível baixar. Tente de novo.
        </span>
      )}
      <Button variant="ghost" size="sm" onClick={baixar} disabled={texto !== null}>
        {texto ?? "Baixar"}
      </Button>
    </div>
  );
}
