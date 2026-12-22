"use client";

// ADAPTADOR DE UI: componentes do CDE implementados com o Trimble Modus.
// As páginas usam estes nomes e props (em português, do nosso jeito);
// só este arquivo conhece as tags e props do Modus. Trocar de biblioteca
// = reescrever este arquivo, sem mexer nas páginas.

import {
  ModusWcAlert,
  ModusWcBadge,
  ModusWcButton,
  ModusWcCard,
  ModusWcSelect,
  ModusWcTable,
  ModusWcTextInput,
} from "@trimble-oss/moduswebcomponents-react";
import { useActionState } from "react";
import { estadoInicial, type EstadoForm } from "@/lib/form";

type Cor = "primaria" | "secundaria" | "neutra" | "perigo";
const COR_BOTAO = { primaria: "primary", secundaria: "secondary", neutra: "tertiary", perigo: "danger" } as const;

export function Botao({
  children,
  tipo = "button",
  cor = "primaria",
  variante = "preenchido",
  tamanho = "md",
  desabilitado,
  rotuloAria,
}: {
  children: React.ReactNode;
  tipo?: "button" | "submit";
  cor?: Cor;
  variante?: "preenchido" | "contorno" | "sem-borda";
  tamanho?: "sm" | "md" | "lg";
  desabilitado?: boolean;
  rotuloAria?: string;
}) {
  return (
    <ModusWcButton
      type={tipo}
      color={COR_BOTAO[cor]}
      variant={variante === "preenchido" ? "filled" : variante === "contorno" ? "outlined" : "borderless"}
      size={tamanho}
      disabled={desabilitado}
      buttonAriaLabel={rotuloAria}
    >
      {children}
    </ModusWcButton>
  );
}

/** Campo de texto que participa do <form> nativo (o Modus repassa o name ao <input>). */
export function CampoTexto({
  nome,
  rotulo,
  valorInicial,
  obrigatorio,
  placeholder,
  tipo = "text",
}: {
  nome: string;
  rotulo: string;
  valorInicial?: string;
  obrigatorio?: boolean;
  placeholder?: string;
  tipo?: "text" | "email";
}) {
  return (
    <ModusWcTextInput
      name={nome}
      label={rotulo}
      value={valorInicial ?? ""}
      required={obrigatorio}
      placeholder={placeholder}
      type={tipo}
    />
  );
}

export function Selecao({
  nome,
  rotulo,
  opcoes,
  valorInicial,
}: {
  nome: string;
  rotulo: string;
  opcoes: { valor: string; rotulo: string }[];
  valorInicial?: string;
}) {
  return (
    <ModusWcSelect
      name={nome}
      label={rotulo}
      options={opcoes.map((o) => ({ value: o.valor, label: o.rotulo }))}
      value={valorInicial ?? opcoes[0]?.valor ?? ""}
    />
  );
}

export function Etiqueta({ children, destaque }: { children: React.ReactNode; destaque?: boolean }) {
  return (
    <ModusWcBadge color={destaque ? "primary" : "default"} variant={destaque ? "filled" : "outlined"} size="sm">
      {children}
    </ModusWcBadge>
  );
}

export function Cartao({ children }: { children: React.ReactNode }) {
  return (
    <ModusWcCard bordered padding="comfortable">
      <div className="flex flex-col gap-3">{children}</div>
    </ModusWcCard>
  );
}

/** Tabela só de leitura: no Modus as células são texto (não aceitam componentes React). */
export function Tabela({
  colunas,
  linhas,
  legenda,
}: {
  colunas: { chave: string; titulo: string; largura?: string }[];
  linhas: Record<string, string>[];
  legenda: string;
}) {
  return (
    <ModusWcTable
      caption={legenda}
      columns={colunas.map((c) => ({ id: c.chave, accessor: c.chave, header: c.titulo, width: c.largura }))}
      data={linhas}
      hover
      density="comfortable"
    />
  );
}

export function Alerta({
  tipo,
  titulo,
  descricao,
}: {
  tipo: "erro" | "sucesso" | "info";
  titulo: string;
  descricao?: string;
}) {
  const variante = tipo === "erro" ? "error" : tipo === "sucesso" ? "success" : "info";
  return <ModusWcAlert variant={variante} alertTitle={titulo} alertDescription={descricao} />;
}

/**
 * Formulário ligado a uma Server Action, como o FormAcao, mas mostrando o
 * erro com o alerta do Modus. Os campos Modus entram no FormData nativo.
 */
export function FormularioAcao({
  action,
  children,
  className,
}: {
  action: (estado: EstadoForm, formData: FormData) => Promise<EstadoForm>;
  children: React.ReactNode;
  className?: string;
}) {
  const [estado, formAction, enviando] = useActionState(action, estadoInicial);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <fieldset disabled={enviando} className={className}>
        {children}
      </fieldset>
      {estado.erro && <Alerta tipo="erro" titulo="Não foi possível concluir" descricao={estado.erro} />}
    </form>
  );
}
