import { beforeEach, describe, expect, it } from "vitest";
import { ErroConflito, ErroNaoEncontrado, ErroPermissao, ErroValidacao } from "@/dominio/compartilhado/erros";
import { criarMundoFalso } from "@/testes/fakes";
import { criarOrganizacao, removerMembroOrganizacao } from "../organizacao/casos-de-uso";
import { criarProjeto, definirMembro, obterProjeto, removerMembro } from "../projeto/casos-de-uso";
import {
  adicionarMembroEquipe,
  criarEquipe,
  excluirEquipe,
  removerMembroEquipe,
  renomearEquipe,
} from "./casos-de-uso";

const ana = { id: "ana", email: "ana@x.com", nome: "Ana" };
const beto = { id: "beto", email: "beto@x.com", nome: null };
const carla = { id: "carla", email: "carla@x.com", nome: null };

let mundo: ReturnType<typeof criarMundoFalso>;
let orgId: string;
let projetoId: string;

beforeEach(async () => {
  mundo = criarMundoFalso([ana, beto, carla], "ana");
  orgId = (await criarOrganizacao(mundo.deps, { nome: "Construtora X" })).id;
  projetoId = (await criarProjeto(mundo.deps, orgId, { codigo: "AURORA", nome: "Aurora" })).id;
  const editor = mundo.papelSistema(orgId, "editor");
  await definirMembro(mundo.deps, projetoId, { email: "beto@x.com", papelId: editor.id });
});

const equipes = async () => (await obterProjeto(mundo.deps, projetoId)).equipes;

describe("equipes do projeto", () => {
  it("quem gerencia membros cria equipes; o código é normalizado e a lista sai ordenada", async () => {
    await criarEquipe(mundo.deps, projetoId, { codigo: "est", nome: "Estrutura" });
    await criarEquipe(mundo.deps, projetoId, { codigo: "arq", nome: "Arquitetura" });
    expect((await equipes()).map((e) => e.codigo)).toEqual(["ARQ", "EST"]);
  });

  it("recusa código repetido no projeto", async () => {
    await criarEquipe(mundo.deps, projetoId, { codigo: "ARQ", nome: "Arquitetura" });
    await expect(criarEquipe(mundo.deps, projetoId, { codigo: "arq", nome: "Outra" })).rejects.toThrow(ErroConflito);
  });

  it("sem membros.gerenciar não cria, não renomeia e não exclui", async () => {
    const equipe = await criarEquipe(mundo.deps, projetoId, { codigo: "ARQ", nome: "Arquitetura" });
    mundo.entrarComo("beto");
    await expect(criarEquipe(mundo.deps, projetoId, { codigo: "EST", nome: "Estrutura" })).rejects.toThrow(ErroPermissao);
    await expect(renomearEquipe(mundo.deps, projetoId, equipe.id, { nome: "X Y" })).rejects.toThrow(ErroPermissao);
    await expect(excluirEquipe(mundo.deps, projetoId, equipe.id)).rejects.toThrow(ErroPermissao);
  });

  it("renomeia mantendo o código", async () => {
    const equipe = await criarEquipe(mundo.deps, projetoId, { codigo: "ARQ", nome: "Arquitetura" });
    await renomearEquipe(mundo.deps, projetoId, equipe.id, { nome: "Arquitetura e Interiores" });
    expect((await equipes())[0]).toMatchObject({ codigo: "ARQ", nome: "Arquitetura e Interiores" });
  });

  it("equipe de outro projeto não é encontrada", async () => {
    const outro = (await criarProjeto(mundo.deps, orgId, { codigo: "OUTRO", nome: "Outro" })).id;
    const deFora = await criarEquipe(mundo.deps, outro, { codigo: "ARQ", nome: "Arquitetura" });
    await expect(excluirEquipe(mundo.deps, projetoId, deFora.id)).rejects.toThrow(ErroNaoEncontrado);
  });

  it("só membros do projeto entram na equipe", async () => {
    const equipe = await criarEquipe(mundo.deps, projetoId, { codigo: "ARQ", nome: "Arquitetura" });
    await adicionarMembroEquipe(mundo.deps, projetoId, equipe.id, "beto");
    await expect(adicionarMembroEquipe(mundo.deps, projetoId, equipe.id, "carla")).rejects.toThrow(ErroValidacao);
    await expect(adicionarMembroEquipe(mundo.deps, projetoId, equipe.id, "beto")).rejects.toThrow(ErroConflito);
    expect((await equipes())[0].membros.map((m) => m.usuarioId)).toEqual(["beto"]);
  });

  it("cada um pode sair da equipe sozinho, mas não tirar os outros", async () => {
    const equipe = await criarEquipe(mundo.deps, projetoId, { codigo: "ARQ", nome: "Arquitetura" });
    await adicionarMembroEquipe(mundo.deps, projetoId, equipe.id, "ana");
    await adicionarMembroEquipe(mundo.deps, projetoId, equipe.id, "beto");

    mundo.entrarComo("beto");
    await expect(removerMembroEquipe(mundo.deps, projetoId, equipe.id, "ana")).rejects.toThrow(ErroPermissao);
    await removerMembroEquipe(mundo.deps, projetoId, equipe.id, "beto");
    expect((await equipes())[0].membros.map((m) => m.usuarioId)).toEqual(["ana"]);
  });

  it("quem sai do projeto, ou da organização, sai das equipes", async () => {
    const equipe = await criarEquipe(mundo.deps, projetoId, { codigo: "ARQ", nome: "Arquitetura" });
    const leitor = mundo.papelSistema(orgId, "leitor");
    await definirMembro(mundo.deps, projetoId, { email: "carla@x.com", papelId: leitor.id });
    await adicionarMembroEquipe(mundo.deps, projetoId, equipe.id, "beto");
    await adicionarMembroEquipe(mundo.deps, projetoId, equipe.id, "carla");

    await removerMembro(mundo.deps, projetoId, "beto");
    await removerMembroOrganizacao(mundo.deps, orgId, "carla");
    expect((await equipes())[0].membros).toEqual([]);
  });
});
