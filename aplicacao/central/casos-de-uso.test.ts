import { beforeEach, describe, expect, it } from "vitest";
import { podeDefinirPrimeiroAdmin, situacaoDaOrganizacao } from "@/dominio/central/central";
import {
  ErroConflito,
  ErroNaoAutenticado,
  ErroNaoEncontrado,
  ErroPermissao,
  ErroValidacao,
} from "@/dominio/compartilhado/erros";
import { criarMundoFalso } from "@/testes/fakes";
import { navegacaoDaOrganizacao } from "../navegacao/casos-de-uso";
import {
  cancelarConvite,
  definirMembroOrganizacao,
  listarMinhasOrganizacoes,
  obterOrganizacao,
} from "../organizacao/casos-de-uso";
import { criarProjeto, obterProjeto } from "../projeto/casos-de-uso";
import {
  criarOrganizacao,
  definirPrimeiroAdmin,
  definirSuspensao,
  listarOrganizacoesDaCentral,
  souDaCentral,
} from "./casos-de-uso";

const ana = { id: "ana", email: "ana@x.com", nome: "Ana" };
const beto = { id: "beto", email: "beto@x.com", nome: null };

let mundo: ReturnType<typeof criarMundoFalso>;
beforeEach(() => {
  mundo = criarMundoFalso([ana, beto], "central");
});

const naLista = async (id: string) => (await listarOrganizacoesDaCentral(mundo.deps)).find((o) => o.id === id)!;

describe("central de acesso", () => {
  it("só a Central lista, cria, troca o administrador e suspende", async () => {
    const { id } = await criarOrganizacao(mundo.deps, { nome: "X Ltda.", emailAdmin: "ana@x.com" });
    mundo.entrarComo("ana"); // nem a administradora da organização
    expect(await souDaCentral(mundo.deps)).toBe(false);
    for (const tentativa of [
      () => listarOrganizacoesDaCentral(mundo.deps),
      () => criarOrganizacao(mundo.deps, { nome: "Outra", emailAdmin: "ana@x.com" }),
      () => definirPrimeiroAdmin(mundo.deps, id, "beto@x.com"),
      () => definirSuspensao(mundo.deps, id, false),
    ]) {
      await expect(tentativa()).rejects.toThrow(ErroPermissao);
    }
    mundo.entrarComo(null);
    expect(await souDaCentral(mundo.deps)).toBe(false);
    await expect(listarOrganizacoesDaCentral(mundo.deps)).rejects.toThrow(ErroNaoAutenticado);
  });

  it("quem cria não entra na organização", async () => {
    const { id } = await criarOrganizacao(mundo.deps, { nome: "X Ltda.", emailAdmin: " Ana@X.com " });
    expect(await listarMinhasOrganizacoes(mundo.deps)).toEqual([]);
    await expect(obterOrganizacao(mundo.deps, id)).rejects.toThrow(ErroNaoEncontrado);
    expect(await naLista(id)).toMatchObject({ administradores: ["ana@x.com"], totalMembros: 1 });
  });

  it("valida nome e e-mail", async () => {
    await expect(criarOrganizacao(mundo.deps, { nome: "X", emailAdmin: "a@x.com" })).rejects.toThrow(ErroValidacao);
    await expect(criarOrganizacao(mundo.deps, { nome: "Certa", emailAdmin: "a" })).rejects.toThrow(ErroValidacao);
  });

  it("troca o convite do administrador só enquanto não há nenhum", async () => {
    const { id } = await criarOrganizacao(mundo.deps, { nome: "X Ltda.", emailAdmin: "erro@x.com" });
    expect(situacaoDaOrganizacao(await naLista(id))).toBe("aguardando");

    await definirPrimeiroAdmin(mundo.deps, id, "ana@x.com");
    const org = await naLista(id);
    expect(org.administradoresConvidados).toEqual([]);
    expect(situacaoDaOrganizacao(org)).toBe("ativa");
    expect(podeDefinirPrimeiroAdmin(org)).toBe(false);
    await expect(definirPrimeiroAdmin(mundo.deps, id, "central@cde.com")).rejects.toThrow(ErroConflito);
  });

  it("suspender tira o acesso de todos, e reativar devolve tudo", async () => {
    const { id } = await criarOrganizacao(mundo.deps, { nome: "X Ltda.", emailAdmin: "ana@x.com" });
    mundo.entrarComo("ana");
    const projeto = await criarProjeto(mundo.deps, id, { codigo: "AUR", nome: "Aurora" });

    mundo.entrarComo("central");
    await definirSuspensao(mundo.deps, id, true);
    expect(situacaoDaOrganizacao(await naLista(id))).toBe("suspensa");

    mundo.entrarComo("ana");
    expect(await listarMinhasOrganizacoes(mundo.deps)).toMatchObject([{ id, suspensa: true }]);
    await expect(obterOrganizacao(mundo.deps, id)).rejects.toThrow("suspenso");
    await expect(obterProjeto(mundo.deps, projeto.id)).rejects.toThrow("suspenso");
    await expect(navegacaoDaOrganizacao(mundo.deps, id)).rejects.toThrow(ErroNaoEncontrado);

    mundo.entrarComo("central");
    await definirSuspensao(mundo.deps, id, false);
    mundo.entrarComo("ana");
    expect((await obterProjeto(mundo.deps, projeto.id)).projeto.nome).toBe("Aurora");
  });
});

describe("convites da organização", () => {
  it("quem não tem conta fica convidado, e o administrador pode cancelar", async () => {
    mundo.entrarComo("ana");
    const id = await mundo.novaOrganizacao("X Ltda.");
    await definirMembroOrganizacao(mundo.deps, id, { email: "novo@x.com", papel: "membro" });
    await definirMembroOrganizacao(mundo.deps, id, { email: "beto@x.com", papel: "membro" });

    const { convites, membros } = await obterOrganizacao(mundo.deps, id);
    expect(membros.map((m) => m.email)).toEqual(["ana@x.com", "beto@x.com"]);
    expect(convites).toMatchObject([{ email: "novo@x.com", papel: "membro" }]);

    mundo.entrarComo("beto"); // membro comum: não vê nem cancela
    expect((await obterOrganizacao(mundo.deps, id)).convites).toEqual([]);
    await expect(cancelarConvite(mundo.deps, id, convites[0].id)).rejects.toThrow(ErroPermissao);

    mundo.entrarComo("ana");
    await cancelarConvite(mundo.deps, id, convites[0].id);
    expect((await obterOrganizacao(mundo.deps, id)).convites).toEqual([]);
  });
});
