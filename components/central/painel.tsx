"use client";

// CENTRAL DE ACESSO: organizações da instalação e quem administra cada uma.
// Não há link para dentro das organizações: a Central não vê o conteúdo delas.

import { defineCustomElement as registrarSelo } from "@trimble-oss/moduswebcomponents/components/modus-wc-badge.js";
import {
  ModusWcAlert,
  ModusWcButton,
  ModusWcCard,
  ModusWcIcon,
  ModusWcTable,
  ModusWcTextInput,
  ModusWcTypography,
} from "@trimble-oss/moduswebcomponents-react";
import { useMemo, useState } from "react";
import {
  criarOrganizacaoAction,
  definirPrimeiroAdminAction,
  definirSuspensaoAction,
} from "@/app/(app)/central/actions";
import { useMontado } from "@/components/casca/navegador";
import {
  podeDefinirPrimeiroAdmin,
  situacaoDaOrganizacao,
  type OrganizacaoNaCentral,
  type SituacaoOrganizacao,
} from "@/dominio/central/central";
import { abrirDialogo, Dialogo } from "./dialogo";

const NOVA = "dialogo-nova-organizacao";
const ADMIN = "dialogo-administrador";
const SUSPENSAO = "dialogo-suspensao";

const SITUACAO: Record<SituacaoOrganizacao, { rotulo: string; cor: "success" | "warning" | "danger" }> = {
  ativa: { rotulo: "Ativa", cor: "success" },
  aguardando: { rotulo: "Aguardando", cor: "warning" },
  suspensa: { rotulo: "Suspensa", cor: "danger" },
};

// As células da tabela são elementos do DOM, não React (é a API do Modus).
function selo(org: OrganizacaoNaCentral) {
  const { rotulo, cor } = SITUACAO[situacaoDaOrganizacao(org)];
  // Os componentes usados em JSX se registram sozinhos; este só existe aqui.
  registrarSelo();
  const el = document.createElement("modus-wc-badge");
  el.color = cor;
  el.size = "sm";
  el.textContent = rotulo;
  return el;
}

function botaoDaLinha(rotulo: string, org: OrganizacaoNaCentral, aoClicar: () => void) {
  const el = document.createElement("modus-wc-button");
  el.size = "sm";
  el.color = "tertiary";
  el.variant = "outlined";
  el.setAttribute("aria-label", `${rotulo}: ${org.nome}`);
  el.textContent = rotulo;
  el.addEventListener("buttonClick", aoClicar);
  return el;
}

function administrador(org: OrganizacaoNaCentral) {
  const el = document.createElement("span");
  el.textContent = org.administradores.length
    ? org.administradores.join(", ")
    : org.administradoresConvidados.length
      ? `${org.administradoresConvidados.join(", ")} (convite pendente)`
      : "Nenhum";
  return el;
}

/**
 * O valor na hora de enviar vem do próprio campo: o Modus avisa a mudança com
 * um pequeno atraso, e quem digita e aperta Enter perderia as últimas letras.
 */
const lerCampo = (id: string) => (document.getElementById(id) as HTMLInputElement).value;
const valorDe = (e: CustomEvent<InputEvent>) => (e.detail.target as HTMLInputElement).value;

export function PainelCentral({ organizacoes }: { organizacoes: OrganizacaoNaCentral[] }) {
  const montado = useMontado();
  const [alvo, setAlvo] = useState<OrganizacaoNaCentral | null>(null);
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);

  const colunas = useMemo(() => {
    const abrir = (dialogo: string, org: OrganizacaoNaCentral) => {
      setAlvo(org);
      setEmail("");
      abrirDialogo(dialogo);
    };
    const celula = (desenhar: (org: OrganizacaoNaCentral) => HTMLElement) => (_: unknown, linha: unknown) =>
      desenhar(linha as OrganizacaoNaCentral);
    return [
      { id: "nome", accessor: "nome", header: "Organização" },
      { id: "situacao", accessor: "suspensa", header: "Situação", sortable: false, cellRenderer: celula(selo) },
      {
        id: "administradores",
        accessor: "administradores",
        header: "Administrador",
        sortable: false,
        cellRenderer: celula(administrador),
      },
      { id: "totalMembros", accessor: "totalMembros", header: "Pessoas" },
      {
        id: "criadaEm",
        accessor: "criadaEm",
        header: "Criada em",
        cellRenderer: (valor: unknown) => new Date(String(valor)).toLocaleDateString("pt-BR"),
      },
      {
        id: "acoes",
        accessor: "id",
        header: "Ações",
        sortable: false,
        cellRenderer: celula((org) => {
          const grupo = document.createElement("div");
          grupo.className = "flex gap-2 whitespace-nowrap";
          grupo.append(botaoDaLinha(org.suspensa ? "Reativar" : "Suspender", org, () => abrir(SUSPENSAO, org)));
          if (podeDefinirPrimeiroAdmin(org)) {
            grupo.append(botaoDaLinha("Trocar convite", org, () => abrir(ADMIN, org)));
          }
          return grupo;
        }),
      },
    ];
  }, []);

  if (!montado) return <p className="text-sm text-muted-foreground">Carregando…</p>;

  const avisarConvidado = (quem: string) =>
    `O CDE ainda não envia o convite: avise ${quem.trim()}. Se a pessoa não tiver conta, deve criar uma com este e-mail em ${window.location.origin}/auth/sign-up.`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <ModusWcTypography hierarchy="h1" size="2xl" weight="bold" label="Central de acesso" />
          <ModusWcTypography
            hierarchy="p"
            size="sm"
            label="Crie organizações e controle o acesso. Os projetos e documentos delas não aparecem aqui."
          />
        </div>
        <ModusWcButton
          size="sm"
          color="primary"
          onButtonClick={() => {
            setNome("");
            setEmail("");
            abrirDialogo(NOVA);
          }}
        >
          <ModusWcIcon name="plus" version="2.0" size="xs" decorative />
          Nova organização
        </ModusWcButton>
      </div>

      <div role="status" className={aviso ? "" : "hidden"}>
        <ModusWcAlert variant="success" alertTitle="Tudo certo" alertDescription={aviso ?? ""} />
      </div>

      <ModusWcCard bordered padding="compact">
        <div slot="title" className="mb-4 flex w-full min-w-0 items-center gap-2">
          <ModusWcIcon name="buildings" version="2.0" decorative />
          <ModusWcTypography hierarchy="h2" size="lg" weight="semibold" label="Organizações" />
        </div>
        <div className="min-w-0">
          <p className={organizacoes.length ? "hidden" : "text-sm text-muted-foreground"}>
            Nenhuma organização ainda. Crie a primeira para começar.
          </p>
          <div className={organizacoes.length ? "overflow-x-auto" : "hidden"}>
            <ModusWcTable
              caption="Organizações e quem administra cada uma"
              columns={colunas}
              data={organizacoes}
              hover
              zebra
              sortable
            />
          </div>
        </div>
      </ModusWcCard>

      <Dialogo
        id={NOVA}
        titulo="Nova organização"
        botao="Criar organização"
        aoConfirmar={async () => {
          const [novoNome, novoEmail] = [lerCampo("nova-nome"), lerCampo("nova-email")];
          const estado = await criarOrganizacaoAction(novoNome, novoEmail);
          if (!estado.erro) setAviso(`${novoNome.trim()} foi criada. ${avisarConvidado(novoEmail)}`);
          return estado;
        }}
      >
        <ModusWcTextInput
          inputId="nova-nome"
          label="Nome da organização"
          required
          value={nome}
          onInputChange={(e) => setNome(valorDe(e))}
        />
        <ModusWcTextInput
          inputId="nova-email"
          label="E-mail do administrador"
          type="email"
          required
          value={email}
          onInputChange={(e) => setEmail(valorDe(e))}
        />
        <p className="text-sm text-muted-foreground">
          Essa pessoa vai convidar a equipe, definir os papéis e criar os projetos.
        </p>
      </Dialogo>

      <Dialogo
        id={ADMIN}
        titulo="Trocar convite"
        botao="Salvar"
        aoConfirmar={async () => {
          const novoEmail = lerCampo("admin-email");
          const estado = await definirPrimeiroAdminAction(alvo!.id, novoEmail);
          if (!estado.erro) setAviso(`Administrador de ${alvo!.nome} atualizado. ${avisarConvidado(novoEmail)}`);
          return estado;
        }}
      >
        <p className="text-sm">
          O convite atual de administrador de <strong>{alvo?.nome}</strong> deixa de valer.
        </p>
        <ModusWcTextInput
          inputId="admin-email"
          label="E-mail do administrador"
          type="email"
          required
          value={email}
          onInputChange={(e) => setEmail(valorDe(e))}
        />
      </Dialogo>

      <Dialogo
        id={SUSPENSAO}
        titulo={alvo?.suspensa ? "Reativar organização" : "Suspender organização"}
        botao={alvo?.suspensa ? "Reativar" : "Suspender"}
        perigo={!alvo?.suspensa}
        aoConfirmar={async () => {
          const suspender = !alvo!.suspensa;
          const estado = await definirSuspensaoAction(alvo!.id, suspender);
          if (!estado.erro) setAviso(`${alvo!.nome} foi ${suspender ? "suspensa" : "reativada"}.`);
          return estado;
        }}
      >
        <p className="text-sm">
          <strong>{alvo?.nome}</strong>
          <span>
            {alvo?.suspensa
              ? ": todos os membros voltam a ter o acesso que tinham antes."
              : ": ninguém da organização poderá abrir projetos e documentos, nem os administradores. Nada é apagado, e você pode reativar quando quiser."}
          </span>
        </p>
      </Dialogo>
    </div>
  );
}
