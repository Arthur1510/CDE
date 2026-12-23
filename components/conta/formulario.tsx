"use client";

// Peças comuns dos formulários de conta: campo, botão de enviar, erro e o
// "enviando…". Cada tela só diz quais campos tem e o que fazer com eles.

import { ModusWcAlert, ModusWcButton, ModusWcTextInput } from "@trimble-oss/moduswebcomponents-react";
import Link from "next/link";
import { useState } from "react";
import { useMontado } from "@/components/casca/navegador";
import { mensagemDeErroDaConta } from "@/lib/erros-conta";

export type CampoConta = {
  nome: string;
  rotulo: string;
  tipo: "email" | "password";
  autoComplete: "username" | "email" | "current-password" | "new-password";
};

/** Erro com mensagem pronta para a pessoa (ex.: senhas diferentes). */
export class ErroDeFormulario extends Error {}

export function FormularioConta({
  campos,
  botao,
  aoEnviar,
  entreCamposEBotao,
}: {
  campos: CampoConta[];
  botao: string;
  aoEnviar: (valores: Record<string, string>) => Promise<void>;
  entreCamposEBotao?: React.ReactNode;
}) {
  const montado = useMontado();
  const [valores, setValores] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  // Mesma altura do formulário pronto, para a tela não pular quando ele aparece.
  if (!montado) {
    return <div aria-busy="true" style={{ height: campos.length * 80 + 60 }} />;
  }

  async function enviar(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    // Lê do próprio formulário: o preenchimento automático do navegador nem
    // sempre avisa o componente.
    const dados = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setErro(null);
    setEnviando(true);
    try {
      await aoEnviar(dados);
    } catch (falha) {
      setErro(falha instanceof ErroDeFormulario ? falha.message : mensagemDeErroDaConta(falha));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-5">
      <div role="alert" className={erro ? "" : "hidden"}>
        <ModusWcAlert variant="error" alertTitle={erro ?? ""} />
      </div>
      {campos.map((campo) => (
        <ModusWcTextInput
          key={campo.nome}
          inputId={campo.nome}
          name={campo.nome}
          label={campo.rotulo}
          type={campo.tipo}
          autoComplete={campo.autoComplete}
          size="lg"
          required
          value={valores[campo.nome] ?? ""}
          onInputChange={(e) => {
            const valor = (e.detail.target as HTMLInputElement).value;
            setValores((antes) => ({ ...antes, [campo.nome]: valor }));
          }}
        />
      ))}
      {entreCamposEBotao}
      <ModusWcButton type="submit" color="primary" size="lg" fullWidth disabled={enviando}>
        <span>{enviando ? "Aguarde…" : botao}</span>
      </ModusWcButton>
    </form>
  );
}

export function LinkConta({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
      {children}
    </Link>
  );
}
