// SEMENTE DO MODO MOCK: usuários e um cenário de exemplo.
// Os dados são criados chamando os próprios CASOS DE USO, como cada pessoa
// faria na tela. Assim a semente nunca cria um estado que as regras proíbem.

import { readFileSync } from "node:fs";
import path from "node:path";
import { criarOrganizacao, definirSuspensao } from "@/aplicacao/central/casos-de-uso";
import {
  avancarEstado,
  criarPasta,
} from "@/aplicacao/documento/casos-de-uso";
import { adicionarMembroEquipe, criarEquipe } from "@/aplicacao/equipe/casos-de-uso";
import { enviarLogo, salvarMarca } from "@/aplicacao/organizacao/marca";
import { definirMembroOrganizacao } from "@/aplicacao/organizacao/casos-de-uso";
import { criarPapel } from "@/aplicacao/permissao/casos-de-uso";
import { criarProjeto, definirMembro } from "@/aplicacao/projeto/casos-de-uso";
import { criarBancoEmMemoria, type UsuarioEmMemoria } from "./banco";
import { enviarDocumento, enviarRevisao } from "./envio";

/** Quem existe no modo mock. O "perfil" explica para que serve cada um nos testes. */
export const USUARIOS_MOCK: (UsuarioEmMemoria & { perfil: string })[] = [
  { id: "u-ana", email: "ana@construtora.com", nome: "Ana Ribeiro", perfil: "Admin da Construtora Exemplo · Administradora dos projetos" },
  { id: "u-bruno", email: "bruno@construtora.com", nome: "Bruno Martins", perfil: "Membro da organização · Coordenador BIM no Aurora (gerencia membros e equipes)" },
  { id: "u-carla", email: "carla@atelierarq.com", nome: "Carla Nunes", perfil: "Convidada (arquiteta externa) · Editora no Aurora, equipe ARQ · admin do Atelier Arq" },
  { id: "u-diego", email: "diego@estruturas.com", nome: "Diego Souza", perfil: "Convidado (calculista externo) · Editor no Aurora, equipe EST" },
  { id: "u-elisa", email: "elisa@construtora.com", nome: "Elisa Prado", perfil: "Membro da organização · Leitora no Aurora (só consulta)" },
  { id: "u-fabio", email: "fabio@instalacoes.com", nome: "Fábio Lopes", perfil: "Sem organização ativa: a dele está suspensa. Teste convites pelo e-mail" },
  { id: "u-gustavo", email: "gustavo@central.com", nome: "Gustavo Reis", perfil: "Central de acesso · cria organizações, suspende e reativa, sem ver o conteúdo delas" },
];

/** Quem está na central de acesso (não participa de nenhuma organização). */
const DA_CENTRAL = ["u-gustavo"];

/** Arquivos de exemplo (infra/memoria/amostras): uma planta em PDF e um modelo IFC. */
function amostra(nome: string, comoNome = nome) {
  return { nome: comoNome, conteudo: new Uint8Array(readFileSync(path.join(process.cwd(), "infra/memoria/amostras", nome))) };
}

export async function criarBancoComSemente() {
  const banco = criarBancoEmMemoria(USUARIOS_MOCK, DA_CENTRAL);
  let atual = "u-gustavo";
  const deps = banco.depsPara(() => atual);
  const como = (usuarioId: string) => {
    atual = usuarioId;
  };

  // A Central cria as organizações e escolhe quem administra cada uma
  const org = await criarOrganizacao(deps, { nome: "Construtora Exemplo", emailAdmin: "ana@construtora.com" });
  // …uma ainda sem conta, para ver o convite pendente, e uma suspensa
  await criarOrganizacao(deps, { nome: "Incorporadora Horizonte", emailAdmin: "contato@horizonte.com" });
  const suspensa = await criarOrganizacao(deps, { nome: "Instalações Lopes", emailAdmin: "fabio@instalacoes.com" });
  await definirSuspensao(deps, suspensa.id, true);

  // Construtora Exemplo, da Ana
  como("u-ana");
  await definirMembroOrganizacao(deps, org.id, { email: "bruno@construtora.com", papel: "membro" });
  await definirMembroOrganizacao(deps, org.id, { email: "elisa@construtora.com", papel: "membro" });
  await definirMembroOrganizacao(deps, org.id, { email: "helena@construtora.com", papel: "membro" }); // sem conta: convite

  const coordenador = await criarPapel(deps, org.id, {
    nome: "Coordenador BIM",
    descricao: "Coordena as equipes e aprova os documentos.",
    permissoes: [
      "membros.gerenciar",
      "documento.compartilhar",
      "documento.publicar",
      "documento.ver_wip_outras_equipes",
      "apontamento.criar",
      "apontamento.atribuir",
      "apontamento.encerrar",
    ],
  });
  const editor = banco.papelSistema(org.id, "editor").id;
  const leitor = banco.papelSistema(org.id, "leitor").id;

  // Projeto Aurora: equipe completa, com gente de fora (vira convidada)
  const aurora = await criarProjeto(deps, org.id, {
    codigo: "AUR",
    nome: "Edifício Residencial Aurora",
    descricao: "Torre residencial com 18 pavimentos e 2 subsolos.",
  });
  await definirMembro(deps, aurora.id, { email: "bruno@construtora.com", papelId: coordenador });
  await definirMembro(deps, aurora.id, { email: "carla@atelierarq.com", papelId: editor });
  await definirMembro(deps, aurora.id, { email: "diego@estruturas.com", papelId: editor });
  await definirMembro(deps, aurora.id, { email: "elisa@construtora.com", papelId: leitor });

  // As equipes são montadas pelo Bruno (Coordenador BIM), não pela Ana
  como("u-bruno");
  const arq = await criarEquipe(deps, aurora.id, { codigo: "ARQ", nome: "Arquitetura" });
  const est = await criarEquipe(deps, aurora.id, { codigo: "EST", nome: "Estrutura" });
  const coo = await criarEquipe(deps, aurora.id, { codigo: "COO", nome: "Coordenação" });
  await adicionarMembroEquipe(deps, aurora.id, arq.id, "u-carla");
  await adicionarMembroEquipe(deps, aurora.id, est.id, "u-diego");
  await adicionarMembroEquipe(deps, aurora.id, coo.id, "u-bruno");

  // Pastas e documentos do Aurora, em estados diferentes da ISO 19650
  // (a Ana monta as pastas: o papel do Bruno não tem documento.enviar)
  como("u-ana");
  const pArq = await criarPasta(deps, aurora.id, { paiId: null, nome: "01 Arquitetura" });
  const pPlantas = await criarPasta(deps, aurora.id, { paiId: pArq.id, nome: "Plantas" });
  await criarPasta(deps, aurora.id, { paiId: pArq.id, nome: "Fachadas" });
  const pEst = await criarPasta(deps, aurora.id, { paiId: null, nome: "02 Estrutura" });
  await criarPasta(deps, aurora.id, { paiId: null, nome: "03 Coordenação" });

  // Carla (ARQ): planta em 2 revisões, compartilhada e publicada pelo Bruno
  como("u-carla");
  const planta = await enviarDocumento({ deps, arquivos: banco.arquivos }, aurora.id, {
    pastaId: pPlantas.id,
    equipeId: arq.id,
    arquivo: amostra("planta-baixa.pdf", "AUR-ARQ-PB-001 Planta baixa.pdf"),
  });
  await enviarRevisao({ deps, arquivos: banco.arquivos }, aurora.id, planta.id, amostra("planta-baixa.pdf", "AUR-ARQ-PB-001 Planta baixa.pdf"));
  await avancarEstado(deps, aurora.id, planta.id);
  como("u-bruno");
  await avancarEstado(deps, aurora.id, planta.id);
  // …e um estudo ainda Em progresso: só a ARQ (e o Bruno) veem
  como("u-carla");
  await enviarDocumento({ deps, arquivos: banco.arquivos }, aurora.id, {
    pastaId: pPlantas.id,
    equipeId: arq.id,
    arquivo: amostra("planta-baixa.pdf", "Estudo preliminar - layout.pdf"),
  });

  // Diego (EST): modelo IFC compartilhado para coordenação
  como("u-diego");
  const modelo = await enviarDocumento({ deps, arquivos: banco.arquivos }, aurora.id, {
    pastaId: pEst.id,
    equipeId: est.id,
    arquivo: amostra("edificio-exemplo.ifc", "AUR-EST-M3-001 Modelo estrutural.ifc"),
  });
  await avancarEstado(deps, aurora.id, modelo.id);

  // Marca da Construtora (a Atelier Arq fica com a marca padrão, para comparar)
  como("u-ana");
  await salvarMarca(deps, org.id, { nome: "Construtora Exemplo", corPrimaria: "#0e7c66" });
  await enviarLogo(deps, org.id, amostra("logo-construtora.svg"));

  // Sede Administrativa: projeto pequeno, só gente da casa
  const sede = await criarProjeto(deps, org.id, {
    codigo: "SEDE",
    nome: "Sede Administrativa",
    descricao: "Retrofit do edifício-sede.",
  });
  await definirMembro(deps, sede.id, { email: "bruno@construtora.com", papelId: editor });

  // Uma segunda organização, da Carla: ela vê duas organizações na lista
  como("u-gustavo");
  await criarOrganizacao(deps, { nome: "Atelier Arq", emailAdmin: "carla@atelierarq.com" });

  return banco;
}
