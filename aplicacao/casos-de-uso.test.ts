import { beforeEach, describe, expect, it } from "vitest";
import {
  ErroConflito,
  ErroNaoAutenticado,
  ErroNaoEncontrado,
  ErroPermissao,
} from "@/dominio/compartilhado/erros";
import { criarMundoFalso } from "@/testes/fakes";
import {
  criarOrganizacao,
  definirMembroOrganizacao,
  listarMinhasOrganizacoes,
  obterOrganizacao,
  removerMembroOrganizacao,
} from "./organizacao/casos-de-uso";
import { criarPapel, editarPapel, excluirPapel, listarPapeis } from "./permissao/casos-de-uso";
import {
  criarProjeto,
  definirMembro,
  editarProjeto,
  obterProjeto,
  removerMembro,
} from "./projeto/casos-de-uso";

const ana = { id: "ana", email: "ana@x.com", nome: "Ana" };     // cria tudo
const beto = { id: "beto", email: "beto@x.com", nome: null };   // colega da organização
const carla = { id: "carla", email: "carla@x.com", nome: null }; // projetista de outra empresa

let mundo: ReturnType<typeof criarMundoFalso>;
let orgId: string;
let projetoId: string;

beforeEach(async () => {
  mundo = criarMundoFalso([ana, beto, carla], "ana");
  orgId = (await criarOrganizacao(mundo.deps, { nome: "Construtora X" })).id;
  projetoId = (await criarProjeto(mundo.deps, orgId, { codigo: "wcc-47-alt", nome: "Aurora" })).id;
});

const comoBeto = async (papel: "membro" | "convidado" = "membro") => {
  await definirMembroOrganizacao(mundo.deps, orgId, { email: "beto@x.com", papel });
  mundo.entrarComo("beto");
};

describe("organização", () => {
  it("quem cria vira admin e ganha os 3 papéis padrão", async () => {
    expect(await listarMinhasOrganizacoes(mundo.deps)).toEqual([
      { id: orgId, nome: "Construtora X", meuPapel: "admin" },
    ]);
    const { papeis } = await listarPapeis(mundo.deps, orgId);
    expect(papeis.map((p) => p.nome)).toEqual(["Administrador", "Editor", "Leitor"]);
  });

  it("exige estar logado", async () => {
    mundo.entrarComo(null);
    await expect(criarOrganizacao(mundo.deps, { nome: "Outra" })).rejects.toThrow(ErroNaoAutenticado);
  });

  it("quem não é membro não encontra a organização", async () => {
    mundo.entrarComo("beto");
    await expect(obterOrganizacao(mundo.deps, orgId)).rejects.toThrow(ErroNaoEncontrado);
  });

  it("só admin gerencia membros, e a organização nunca fica sem admin", async () => {
    await comoBeto("membro");
    await expect(
      definirMembroOrganizacao(mundo.deps, orgId, { email: "carla@x.com", papel: "membro" }),
    ).rejects.toThrow(ErroPermissao);

    mundo.entrarComo("ana");
    await expect(removerMembroOrganizacao(mundo.deps, orgId, "ana")).rejects.toThrow(ErroConflito);
  });

  it("quem sai da organização sai também dos projetos dela", async () => {
    const editor = mundo.papelSistema(orgId, "editor");
    await definirMembro(mundo.deps, projetoId, { email: "beto@x.com", papelId: editor.id });
    await removerMembroOrganizacao(mundo.deps, orgId, "beto");

    const { membros } = await obterProjeto(mundo.deps, projetoId);
    expect(membros.map((m) => m.usuarioId)).toEqual(["ana"]);
  });
});

describe("papéis configuráveis", () => {
  it("admin cria um papel com permissões escolhidas", async () => {
    await criarPapel(mundo.deps, orgId, {
      nome: "Coordenador BIM",
      permissoes: ["membros.gerenciar", "documento.publicar"],
    });
    const { papeis } = await listarPapeis(mundo.deps, orgId);
    expect(papeis.at(-1)).toMatchObject({
      nome: "Coordenador BIM",
      chaveSistema: null,
      permissoes: ["membros.gerenciar", "documento.publicar"],
    });
  });

  it("recusa nome repetido", async () => {
    await expect(criarPapel(mundo.deps, orgId, { nome: "Editor", permissoes: [] })).rejects.toThrow(ErroConflito);
  });

  it("não altera o Administrador nem exclui papéis padrão", async () => {
    const admin = mundo.papelSistema(orgId, "administrador");
    const leitor = mundo.papelSistema(orgId, "leitor");
    await expect(editarPapel(mundo.deps, orgId, admin.id, { nome: "Chefe", permissoes: [] })).rejects.toThrow(ErroConflito);
    await expect(excluirPapel(mundo.deps, orgId, leitor.id)).rejects.toThrow(ErroConflito);
  });

  it("papel em uso não pode ser excluído", async () => {
    const id = await criarPapel(mundo.deps, orgId, { nome: "Fiscal", permissoes: [] });
    await definirMembro(mundo.deps, projetoId, { email: "beto@x.com", papelId: id });
    await expect(excluirPapel(mundo.deps, orgId, id)).rejects.toThrow(ErroConflito);
  });

  it("só admin da organização gerencia papéis; membros podem consultar", async () => {
    await comoBeto("membro");
    const { possoEditar } = await listarPapeis(mundo.deps, orgId);
    expect(possoEditar).toBe(false);
    await expect(criarPapel(mundo.deps, orgId, { nome: "Meu papel", permissoes: [] })).rejects.toThrow(ErroPermissao);
  });
});

describe("projeto com papéis configuráveis", () => {
  it("cria com o código normalizado; o criador vira Administrador", async () => {
    const { projeto, meuPapel, possoConfigurar, possoGerenciarMembros } = await obterProjeto(mundo.deps, projetoId);
    expect(projeto.codigo).toBe("WCC-47-ALT");
    expect(meuPapel.chaveSistema).toBe("administrador");
    expect([possoConfigurar, possoGerenciarMembros]).toEqual([true, true]);
  });

  it("recusa código repetido na mesma organização", async () => {
    await expect(criarProjeto(mundo.deps, orgId, { codigo: "WCC-47-ALT", nome: "Outro" })).rejects.toThrow(ErroConflito);
  });

  it("convidados não criam projetos", async () => {
    await comoBeto("convidado");
    await expect(criarProjeto(mundo.deps, orgId, { codigo: "NOVO", nome: "Novo" })).rejects.toThrow(ErroPermissao);
  });

  it("a permissão vem do papel: um 'Coordenador' gerencia membros, mas não edita o projeto", async () => {
    const coordenador = await criarPapel(mundo.deps, orgId, { nome: "Coordenador", permissoes: ["membros.gerenciar"] });
    await definirMembro(mundo.deps, projetoId, { email: "beto@x.com", papelId: coordenador });
    mundo.entrarComo("beto");

    const leitor = mundo.papelSistema(orgId, "leitor");
    await definirMembro(mundo.deps, projetoId, { email: "carla@x.com", papelId: leitor.id });
    await expect(editarProjeto(mundo.deps, projetoId, { nome: "Hackeado" })).rejects.toThrow(ErroPermissao);
    expect(mundo.projetos[0].nome).toBe("Aurora");
  });

  it("mudar as permissões do papel muda o que os membros podem fazer", async () => {
    const leitor = mundo.papelSistema(orgId, "leitor");
    await definirMembro(mundo.deps, projetoId, { email: "beto@x.com", papelId: leitor.id });

    await editarPapel(mundo.deps, orgId, leitor.id, { nome: "Leitor", permissoes: ["projeto.configurar"] });
    mundo.entrarComo("beto");
    await editarProjeto(mundo.deps, projetoId, { nome: "Aurora II" });
    expect(mundo.projetos[0].nome).toBe("Aurora II");
  });

  it("quem não é da organização entra no projeto como convidado", async () => {
    const leitor = mundo.papelSistema(orgId, "leitor");
    await definirMembro(mundo.deps, projetoId, { email: "carla@x.com", papelId: leitor.id });
    const { membros } = await obterOrganizacao(mundo.deps, orgId);
    expect(membros.find((m) => m.usuarioId === "carla")?.papel).toBe("convidado");
  });

  it("recusa papel de outra organização", async () => {
    const outraOrg = (await criarOrganizacao(mundo.deps, { nome: "Outra" })).id;
    const papelDeFora = mundo.papelSistema(outraOrg, "leitor");
    await expect(
      definirMembro(mundo.deps, projetoId, { email: "beto@x.com", papelId: papelDeFora.id }),
    ).rejects.toThrow("Papel inválido");
  });

  it("o único Administrador não sai nem é rebaixado; membro comum pode sair", async () => {
    const leitor = mundo.papelSistema(orgId, "leitor");
    await expect(removerMembro(mundo.deps, projetoId, "ana")).rejects.toThrow(ErroConflito);
    await expect(
      definirMembro(mundo.deps, projetoId, { email: "ana@x.com", papelId: leitor.id }),
    ).rejects.toThrow(ErroConflito);

    await definirMembro(mundo.deps, projetoId, { email: "beto@x.com", papelId: leitor.id });
    await definirMembro(mundo.deps, projetoId, { email: "carla@x.com", papelId: leitor.id });
    mundo.entrarComo("beto");
    await expect(removerMembro(mundo.deps, projetoId, "carla")).rejects.toThrow(ErroPermissao);
    await removerMembro(mundo.deps, projetoId, "beto");
  });
});
