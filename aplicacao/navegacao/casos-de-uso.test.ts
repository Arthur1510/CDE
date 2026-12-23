import { beforeEach, describe, expect, it } from "vitest";
import { ErroNaoAutenticado, ErroNaoEncontrado } from "@/dominio/compartilhado/erros";
import { criarMundoFalso } from "@/testes/fakes";
import { criarOrganizacao } from "../organizacao/casos-de-uso";
import { criarProjeto } from "../projeto/casos-de-uso";
import { navegacaoDaOrganizacao, navegacaoDoProjeto } from "./casos-de-uso";

const ana = { id: "ana", email: "ana@x.com", nome: "Ana" };
const fora = { id: "fora", email: "fora@x.com", nome: null };

let mundo: ReturnType<typeof criarMundoFalso>;
let orgId: string;
let projetoId: string;

beforeEach(async () => {
  mundo = criarMundoFalso([ana, fora], "ana");
  orgId = (await criarOrganizacao(mundo.deps, { nome: "Construtora X" })).id;
  projetoId = (await criarProjeto(mundo.deps, orgId, { codigo: "AUR", nome: "Aurora" })).id;
});

describe("contexto do menu lateral", () => {
  it("na organização: só a organização", async () => {
    expect(await navegacaoDaOrganizacao(mundo.deps, orgId)).toEqual({
      organizacao: { id: orgId, nome: "Construtora X" },
      projeto: null,
    });
  });

  it("no projeto: o projeto e a organização dele", async () => {
    expect(await navegacaoDoProjeto(mundo.deps, projetoId)).toEqual({
      organizacao: { id: orgId, nome: "Construtora X" },
      projeto: { id: projetoId, codigo: "AUR", nome: "Aurora" },
    });
  });

  it("não revela nomes a quem é de fora nem a quem não entrou", async () => {
    mundo.entrarComo("fora");
    await expect(navegacaoDaOrganizacao(mundo.deps, orgId)).rejects.toThrow(ErroNaoEncontrado);
    await expect(navegacaoDoProjeto(mundo.deps, projetoId)).rejects.toThrow(ErroNaoEncontrado);
    mundo.entrarComo(null);
    await expect(navegacaoDaOrganizacao(mundo.deps, orgId)).rejects.toThrow(ErroNaoAutenticado);
  });
});
