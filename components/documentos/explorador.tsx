"use client";

// DOCUMENTOS DO PROJETO. Duas perguntas, dois controles separados:
//   onde está?        → a árvore de pastas
//   quem pode usar?   → as abas de estado (ISO 19650)

import {
  ModusWcAlert,
  ModusWcButton,
  ModusWcCard,
  ModusWcIcon,
  ModusWcSelect,
  ModusWcTable,
  ModusWcTabs,
  ModusWcTextInput,
  ModusWcTypography,
} from "@trimble-oss/moduswebcomponents-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import {
  criarPastaAction,
  excluirPastaAction,
  renomearPastaAction,
} from "@/app/(app)/projetos/[id]/documentos/actions";
import type { navegarDocumentos } from "@/aplicacao/documento/casos-de-uso";
import { useMontado } from "@/components/casca/navegador";
import { abrirDialogo, Dialogo } from "@/components/dialogo";
import { celulaLink, celulaSelo, COR_DO_ESTADO } from "@/components/modus/celulas";
import { lerCampo, valorDe } from "@/components/modus/campos";
import {
  ESTADOS_DOCUMENTO,
  EXPLICACAO_ESTADO,
  revisaoAtual,
  ROTULO_ESTADO,
  rotuloRevisao,
  type EstadoDocumento,
} from "@/dominio/documento/documento";
import { caminhoDaPasta, pastasEmOrdem } from "@/dominio/documento/pasta";
import { formatarData, formatarTamanho } from "@/lib/formatar";
import { ArvorePastas } from "./arvore-pastas";
import { DialogoEnvio, ESCOLHER_PASTA } from "./dialogo-envio";

const ENVIO = "dialogo-envio";
const NOVA_PASTA = "dialogo-nova-pasta";
const RENOMEAR = "dialogo-renomear-pasta";
const EXCLUIR = "dialogo-excluir-pasta";

type Props = Pick<
  Awaited<ReturnType<typeof navegarDocumentos>>,
  "projeto" | "pastas" | "caminho" | "documentos" | "equipes" | "minhasEquipes" | "impedimentoDeEnvio" | "possoOrganizarPastas" | "possoGerenciarEquipes"
>;

type Linha = {
  id: string;
  nome: string;
  estado: EstadoDocumento;
  revisao: string;
  equipe: string;
  pasta: string;
  atualizado: string;
  tamanho: number;
};

const ABAS: (EstadoDocumento | null)[] = [null, ...ESTADOS_DOCUMENTO];

export function ExploradorDocumentos({
  projeto,
  pastas,
  caminho,
  documentos,
  equipes,
  minhasEquipes,
  impedimentoDeEnvio,
  possoOrganizarPastas,
  possoGerenciarEquipes,
}: Props) {
  const montado = useMontado();
  const router = useRouter();
  const [aba, setAba] = useState(0);
  // o aviso é da pasta em que a ação terminou: some quando a pessoa abre outra
  const [ultimoAviso, setUltimoAviso] = useState<{ texto: string; pasta: string } | null>(null);
  const [pastaDoEnvio, setPastaDoEnvio] = useState("");
  const [paiDaNova, setPaiDaNova] = useState("");
  const [nomePasta, setNomePasta] = useState("");

  const base = `/projetos/${projeto.id}/documentos`;
  const aberta = caminho.at(-1) ?? null;
  const idAberta = aberta?.id ?? "";
  const aviso = ultimoAviso?.pasta === idAberta ? ultimoAviso.texto : null;
  const hrefDaPasta = (id: string | null) => (id ? `${base}?pasta=${id}` : base);

  const nomeCompleto = useCallback(
    (id: string | null) =>
      id
        ? caminhoDaPasta(pastas, id)
            .map((p) => p.nome)
            .join(" / ")
        : "Fora de pastas",
    [pastas],
  );
  const opcoesDePasta = useMemo(
    () => [
      { label: "Fora de pastas", value: "" },
      ...pastasEmOrdem(pastas).map((p) => ({ label: nomeCompleto(p.id), value: p.id })),
    ],
    [pastas, nomeCompleto],
  );

  const estado = ABAS[aba];
  const linhas = useMemo<Linha[]>(
    () =>
      documentos
        .filter((d) => !estado || d.estado === estado)
        .map((d) => {
          const atual = revisaoAtual(d);
          return {
            id: d.id,
            nome: d.nome,
            estado: d.estado,
            revisao: rotuloRevisao(atual.numero),
            equipe: equipes.find((e) => e.id === d.equipeId)?.codigo ?? "—",
            pasta: nomeCompleto(d.pastaId),
            atualizado: atual.enviadoEm,
            tamanho: atual.tamanho,
          };
        }),
    [documentos, estado, equipes, nomeCompleto],
  );

  const colunas = useMemo(
    () => [
      {
        id: "nome",
        accessor: "nome",
        header: "Documento",
        className: "min-w-40",
        cellRenderer: (_: unknown, linha: unknown) => {
          const { nome, id } = linha as Linha;
          return celulaLink(nome, `${base}/${id}`, (href) => router.push(href));
        },
      },
      {
        id: "estado",
        accessor: "estado",
        header: "Estado",
        cellRenderer: (valor: unknown) => {
          const e = valor as EstadoDocumento;
          return celulaSelo(ROTULO_ESTADO[e], COR_DO_ESTADO[e]);
        },
      },
      { id: "revisao", accessor: "revisao", header: "Revisão" },
      { id: "equipe", accessor: "equipe", header: "Equipe" },
      { id: "pasta", accessor: "pasta", header: "Pasta" },
      {
        id: "atualizado",
        accessor: "atualizado",
        header: "Atualizado",
        cellRenderer: (v: unknown) => formatarData(String(v)),
      },
      {
        id: "tamanho",
        accessor: "tamanho",
        header: "Tamanho",
        cellRenderer: (v: unknown) => formatarTamanho(Number(v)),
      },
    ],
    [base, router],
  );

  const abas = useMemo(
    () =>
      ABAS.map((e) => ({
        label: e
          ? `${ROTULO_ESTADO[e]} (${documentos.filter((d) => d.estado === e).length})`
          : `Todos (${documentos.length})`,
        // no celular as abas rolam para o lado, em vez de quebrar em três linhas
        customClass: "whitespace-nowrap shrink-0",
      })),
    [documentos],
  );

  if (!montado) return <p className="text-sm text-muted-foreground">Carregando…</p>;

  const possoEnviar = impedimentoDeEnvio === null;
  const abrirNovaPasta = () => {
    setPaiDaNova(aberta?.id ?? "");
    setNomePasta("");
    abrirDialogo(NOVA_PASTA);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <ModusWcTypography hierarchy="h1" size="2xl" weight="bold" label="Documentos" />
          <ModusWcTypography hierarchy="p" size="sm" label={`${projeto.codigo} · ${projeto.nome}`} />
        </div>
        <div className="flex flex-wrap gap-2">
          <div className={possoOrganizarPastas ? "" : "hidden"}>
            <ModusWcButton size="sm" color="tertiary" variant="outlined" onButtonClick={abrirNovaPasta}>
              <ModusWcIcon name="folder-plus" version="2.0" size="xs" decorative />
              Nova pasta
            </ModusWcButton>
          </div>
          <div className={possoEnviar ? "" : "hidden"}>
            <ModusWcButton
              size="sm"
              color="primary"
              onButtonClick={() => {
                // fora de uma pasta, a pessoa escolhe: o padrão não pode ser "fora de pastas"
                setPastaDoEnvio(aberta?.id ?? (pastas.length ? ESCOLHER_PASTA : ""));
                setUltimoAviso(null);
                abrirDialogo(ENVIO);
              }}
            >
              <ModusWcIcon name="upload-simple" version="2.0" size="xs" decorative />
              Enviar arquivo
            </ModusWcButton>
          </div>
        </div>
      </div>

      <div role="status" className={aviso ? "[overflow-wrap:anywhere]" : "hidden"}>
        <ModusWcAlert variant="success" alertTitle="Tudo certo" alertDescription={aviso ?? ""} />
      </div>

      {/* Quem não pode enviar precisa saber o motivo e o que fazer. */}
      <div className={impedimentoDeEnvio === "equipe" ? "flex flex-col gap-2" : "hidden"}>
        <ModusWcAlert
          variant="info"
          alertTitle="Para enviar arquivos, participe de uma equipe"
          alertDescription={
            possoGerenciarEquipes
              ? "Todo documento pertence à equipe que o produziu. Inclua-se em uma equipe na página do projeto."
              : "Todo documento pertence à equipe que o produziu. Peça a quem gerencia o projeto para incluir você em uma."
          }
        />
        <Link
          href={`/projetos/${projeto.id}#equipes`}
          className={possoGerenciarEquipes ? "self-start text-sm underline underline-offset-2" : "hidden"}
        >
          Abrir equipes do projeto
        </Link>
      </div>
      <p className={impedimentoDeEnvio === "papel" ? "text-sm text-muted-foreground" : "hidden"}>
        Seu papel neste projeto permite consultar documentos, mas não enviar.
      </p>

      <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <div className="hidden min-w-0 lg:block">
          <ModusWcCard bordered padding="compact">
            <div slot="title" className="mb-2 flex w-full min-w-0 items-center gap-2">
              <ModusWcIcon name="folder" version="2.0" decorative />
              <ModusWcTypography hierarchy="h2" size="lg" weight="semibold" label="Pastas" />
            </div>
            <div>
              <ArvorePastas pastas={pastas} aberta={aberta?.id ?? null} hrefDaPasta={hrefDaPasta} />
            </div>
          </ModusWcCard>
        </div>
        {/* No celular, a árvore vira um campo de escolha. */}
        <div className="lg:hidden">
          <ModusWcSelect
            label="Pasta aberta"
            value={aberta?.id ?? ""}
            options={opcoesDePasta.map((o) => (o.value ? o : { ...o, label: "Todas as pastas" }))}
            onInputChange={(e) => router.push(hrefDaPasta(valorDe(e) || null))}
          />
        </div>

        <div className="min-w-0">
          <ModusWcCard bordered padding="compact">
            <div slot="title" className="mb-2 flex w-full min-w-0 items-center gap-2">
              <ModusWcIcon name="folder-open" version="2.0" decorative />
              <ModusWcTypography
                hierarchy="h2"
                size="lg"
                weight="semibold"
                label={aberta ? nomeCompleto(aberta.id) : "Todas as pastas"}
              />
            </div>
            <div className="flex min-w-0 flex-col gap-3">
              <div className="overflow-x-auto">
                <ModusWcTabs
                  aria-label="Estado dos documentos"
                  size="sm"
                  tabs={abas}
                  activeTabIndex={aba}
                  onTabChange={(e) => setAba(e.detail.newTab)}
                >
                  {ABAS.map((e, i) => (
                    <p key={i} slot={`tab-${i}`} className="pt-2 text-sm text-muted-foreground">
                      {e
                        ? EXPLICACAO_ESTADO[e]
                        : "O estado diz quem pode ver e usar cada documento. Ele muda sem o documento sair da pasta."}
                    </p>
                  ))}
                </ModusWcTabs>
              </div>
              <div className={linhas.length ? "hidden" : "py-6 text-center text-sm"}>
                <p className="font-medium">
                  {estado ? `Nenhum documento ${ROTULO_ESTADO[estado].toLowerCase()} aqui.` : "Nenhum documento para você ver aqui."}
                </p>
                <p className="text-muted-foreground">
                  {`${possoEnviar ? "Use Enviar arquivo, no topo da página. " : ""}O que outra equipe tem Em progresso só aparece depois de compartilhado.`}
                </p>
              </div>
              <div className={linhas.length ? "overflow-x-auto" : "hidden"}>
                <ModusWcTable
                  caption="Documentos desta pasta e das pastas dentro dela"
                  columns={colunas}
                  data={linhas}
                  density="compact"
                  hover
                  zebra
                  sortable
                />
              </div>
            </div>
            <div
              slot="actions"
              className={
                aberta && possoOrganizarPastas ? "modus-wc-justify-end flex w-full flex-wrap gap-2" : "oculto"
              }
            >
              <ModusWcButton
                size="sm"
                color="tertiary"
                variant="borderless"
                onButtonClick={() => {
                  setNomePasta(aberta?.nome ?? "");
                  abrirDialogo(RENOMEAR);
                }}
              >
                Renomear pasta
              </ModusWcButton>
              <ModusWcButton
                size="sm"
                color="tertiary"
                variant="borderless"
                onButtonClick={() => abrirDialogo(EXCLUIR)}
              >
                Excluir pasta
              </ModusWcButton>
            </div>
          </ModusWcCard>
        </div>
      </div>

      <DialogoEnvio
        id={ENVIO}
        projetoId={projeto.id}
        para={{
          tipo: "documento",
          pastas: pastas.length ? [{ label: "Escolha a pasta", value: ESCOLHER_PASTA }, ...opcoesDePasta] : opcoesDePasta,
          equipes: minhasEquipes.map((e) => ({ label: `${e.codigo} · ${e.nome}`, value: e.id })),
          pasta: pastaDoEnvio,
          aoMudarPasta: setPastaDoEnvio,
        }}
        aoConcluir={(nome, pastaId) => {
          const onde = pastaId ? `para ${nomeCompleto(pastaId)}` : "sem pasta";
          setUltimoAviso({ texto: `${nome} foi enviado ${onde} e está Em progresso.`, pasta: pastaId });
          setAba(0);
          // mostra a pasta em que o arquivo entrou, se não for a que está aberta
          if (pastaId !== idAberta) router.push(hrefDaPasta(pastaId || null));
        }}
      />

      <Dialogo
        id={NOVA_PASTA}
        titulo="Nova pasta"
        botao="Criar pasta"
        aoConfirmar={async () => {
          const nome = lerCampo("nova-pasta-nome");
          const pai = lerCampo("nova-pasta-dentro");
          const resultado = await criarPastaAction(projeto.id, pai || null, nome);
          if (!resultado.erro) setUltimoAviso({ texto: `A pasta ${nome.trim()} foi criada.`, pasta: idAberta });
          return resultado;
        }}
      >
        <ModusWcTextInput
          inputId="nova-pasta-nome"
          label="Nome da pasta"
          required
          value={nomePasta}
          onInputChange={(e) => setNomePasta(valorDe(e))}
        />
        <ModusWcSelect
          inputId="nova-pasta-dentro"
          label="Dentro de"
          options={opcoesDePasta.map((o) => (o.value ? o : { ...o, label: "Nenhuma (primeiro nível)" }))}
          value={paiDaNova}
          onInputChange={(e) => setPaiDaNova(valorDe(e))}
        />
      </Dialogo>

      <Dialogo
        id={RENOMEAR}
        titulo="Renomear pasta"
        botao="Salvar"
        aoConfirmar={() => renomearPastaAction(projeto.id, aberta!.id, lerCampo("renomear-pasta-nome"))}
      >
        <ModusWcTextInput
          inputId="renomear-pasta-nome"
          label="Nome da pasta"
          required
          value={nomePasta}
          onInputChange={(e) => setNomePasta(valorDe(e))}
        />
      </Dialogo>

      <Dialogo
        id={EXCLUIR}
        titulo="Excluir pasta"
        botao="Excluir"
        perigo
        aoConfirmar={async () => {
          const resultado = await excluirPastaAction(projeto.id, aberta!.id);
          if (!resultado.erro) router.push(hrefDaPasta(aberta!.paiId));
          return resultado;
        }}
      >
        <p className="text-sm">
          <strong>{aberta?.nome ?? ""}</strong>
          <span> será excluída. Só é possível excluir pastas vazias, então nenhum documento se perde.</span>
        </p>
      </Dialogo>
    </div>
  );
}
