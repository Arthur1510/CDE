import { beforeEach, describe, expect, it } from "vitest";
import { ErroNaoEncontrado, ErroPermissao, ErroValidacao } from "@/dominio/compartilhado/erros";
import { corDeTextoSobre, exibirMarca } from "@/dominio/organizacao/marca";
import { criarMundoFalso } from "@/testes/fakes";
import { criarOrganizacao, definirMembroOrganizacao } from "./casos-de-uso";
import { enviarLogo, lerLogo, obterMarca, removerLogo, salvarMarca } from "./marca";

const ana = { id: "ana", email: "ana@x.com", nome: "Ana" };
const beto = { id: "beto", email: "beto@x.com", nome: null };
const fora = { id: "fora", email: "fora@x.com", nome: null };

let mundo: ReturnType<typeof criarMundoFalso>;
let orgId: string;
const png = (bytes = 10) => ({ nome: "logo.PNG", conteudo: new Uint8Array(bytes).fill(1) });

beforeEach(async () => {
  mundo = criarMundoFalso([ana, beto, fora], "ana");
  orgId = (await criarOrganizacao(mundo.deps, { nome: "Construtora X" })).id;
  await definirMembroOrganizacao(mundo.deps, orgId, { email: "beto@x.com", papel: "convidado" });
});

describe("marca da organização", () => {
  it("começa vazia: a tela mostra o padrão da instalação", async () => {
    const padrao = { nome: "Empresa", corPrimaria: "#103663", logoUrl: "/marca/logo.png" };
    const { marca } = await obterMarca(mundo.deps, orgId);
    expect(exibirMarca(marca, "/logo", padrao)).toEqual({
      nome: "Empresa",
      corPrimaria: "#103663",
      corTextoPrimaria: "#ffffff",
      logoUrl: "/marca/logo.png",
      personalizada: false,
    });

    await salvarMarca(mundo.deps, orgId, { nome: "Construtora X", corPrimaria: "#ffcc00" });
    const { marca: depois } = await obterMarca(mundo.deps, orgId);
    expect(exibirMarca(depois, "/logo", padrao)).toMatchObject({
      nome: "Construtora X",
      corTextoPrimaria: "#000000",
      logoUrl: "/marca/logo.png", // sem logo próprio, continua o do padrão
      personalizada: true,
    });
  });

  it("o admin salva nome e cor (normalizada); campos vazios voltam ao padrão", async () => {
    await salvarMarca(mundo.deps, orgId, { nome: " Construtora X ", corPrimaria: "#0B5FFF" });
    expect((await obterMarca(mundo.deps, orgId)).marca).toMatchObject({ nome: "Construtora X", corPrimaria: "#0b5fff" });
    await salvarMarca(mundo.deps, orgId, { nome: "", corPrimaria: "" });
    expect((await obterMarca(mundo.deps, orgId)).marca).toMatchObject({ nome: null, corPrimaria: null });
  });

  it("recusa cor fora do formato #rrggbb", async () => {
    await expect(salvarMarca(mundo.deps, orgId, { corPrimaria: "azul" })).rejects.toThrow(ErroValidacao);
    await expect(salvarMarca(mundo.deps, orgId, { corPrimaria: "#fff" })).rejects.toThrow(ErroValidacao);
  });

  it("convidados veem a marca, mas não a alteram; quem é de fora nem a vê", async () => {
    mundo.entrarComo("beto");
    expect((await obterMarca(mundo.deps, orgId)).possoAlterar).toBe(false);
    await expect(salvarMarca(mundo.deps, orgId, { nome: "Hack" })).rejects.toThrow(ErroPermissao);
    await expect(enviarLogo(mundo.deps, orgId, png())).rejects.toThrow(ErroPermissao);
    mundo.entrarComo("fora");
    await expect(obterMarca(mundo.deps, orgId)).rejects.toThrow(ErroNaoEncontrado);
  });

  it("troca o logo apagando o anterior, e remove", async () => {
    await enviarLogo(mundo.deps, orgId, png());
    const primeiro = mundo.logos.caminhos();
    await enviarLogo(mundo.deps, orgId, { nome: "logo.svg", conteudo: new TextEncoder().encode("<svg/>") });
    expect(mundo.logos.caminhos()).toHaveLength(1);
    expect(mundo.logos.caminhos()).not.toEqual(primeiro);
    expect((await lerLogo(mundo.deps, orgId)).tipoMime).toBe("image/svg+xml");

    await removerLogo(mundo.deps, orgId);
    expect(mundo.logos.caminhos()).toHaveLength(0);
    await expect(lerLogo(mundo.deps, orgId)).rejects.toThrow(ErroNaoEncontrado);
  });

  it("recusa logo de tipo errado ou grande demais", async () => {
    await expect(enviarLogo(mundo.deps, orgId, { nome: "logo.gif", conteudo: new Uint8Array(5) })).rejects.toThrow(ErroValidacao);
    await expect(enviarLogo(mundo.deps, orgId, png(600 * 1024))).rejects.toThrow("512 KB");
  });

  it("o texto sobre a cor principal é o que mais contrasta", () => {
    expect(corDeTextoSobre("#0b5fff")).toBe("#ffffff");
    expect(corDeTextoSobre("#ffd84d")).toBe("#000000");
  });
});
