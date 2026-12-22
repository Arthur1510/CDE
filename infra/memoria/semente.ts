// SEMENTE DO MODO MOCK: usuários e um cenário de exemplo.
// Os dados são criados chamando os próprios CASOS DE USO, como cada pessoa
// faria na tela. Assim a semente nunca cria um estado que as regras proíbem.

import { adicionarMembroEquipe, criarEquipe } from "@/aplicacao/equipe/casos-de-uso";
import { criarOrganizacao, definirMembroOrganizacao } from "@/aplicacao/organizacao/casos-de-uso";
import { criarPapel } from "@/aplicacao/permissao/casos-de-uso";
import { criarProjeto, definirMembro } from "@/aplicacao/projeto/casos-de-uso";
import { criarBancoEmMemoria, type UsuarioEmMemoria } from "./banco";

/** Quem existe no modo mock. O "perfil" explica para que serve cada um nos testes. */
export const USUARIOS_MOCK: (UsuarioEmMemoria & { perfil: string })[] = [
  { id: "u-ana", email: "ana@construtora.com", nome: "Ana Ribeiro", perfil: "Admin da Construtora Exemplo · Administradora dos projetos" },
  { id: "u-bruno", email: "bruno@construtora.com", nome: "Bruno Martins", perfil: "Membro da organização · Coordenador BIM no Aurora (gerencia membros e equipes)" },
  { id: "u-carla", email: "carla@atelierarq.com", nome: "Carla Nunes", perfil: "Convidada (arquiteta externa) · Editora no Aurora, equipe ARQ · admin do Atelier Arq" },
  { id: "u-diego", email: "diego@estruturas.com", nome: "Diego Souza", perfil: "Convidado (calculista externo) · Editor no Aurora, equipe EST" },
  { id: "u-elisa", email: "elisa@construtora.com", nome: "Elisa Prado", perfil: "Membro da organização · Leitora no Aurora (só consulta)" },
  { id: "u-fabio", email: "fabio@instalacoes.com", nome: "Fábio Lopes", perfil: "Sem organização nenhuma: veja a tela vazia e teste convites pelo e-mail" },
];

export async function criarBancoComSemente() {
  const banco = criarBancoEmMemoria(USUARIOS_MOCK);
  let atual = "u-ana";
  const deps = banco.depsPara(() => atual);
  const como = (usuarioId: string) => {
    atual = usuarioId;
  };

  // Construtora Exemplo, da Ana
  const org = await criarOrganizacao(deps, { nome: "Construtora Exemplo" });
  await definirMembroOrganizacao(deps, org.id, { email: "bruno@construtora.com", papel: "membro" });
  await definirMembroOrganizacao(deps, org.id, { email: "elisa@construtora.com", papel: "membro" });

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

  // Sede Administrativa: projeto pequeno, só gente da casa
  como("u-ana");
  const sede = await criarProjeto(deps, org.id, {
    codigo: "SEDE",
    nome: "Sede Administrativa",
    descricao: "Retrofit do edifício-sede.",
  });
  await definirMembro(deps, sede.id, { email: "bruno@construtora.com", papelId: editor });

  // Uma segunda organização, da Carla: ela vê duas organizações na lista
  como("u-carla");
  await criarOrganizacao(deps, { nome: "Atelier Arq" });

  return banco;
}
