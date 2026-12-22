import { describe, expect, it } from "vitest";
import { criarEquipe } from "@/aplicacao/equipe/casos-de-uso";
import { listarMinhasOrganizacoes, obterOrganizacao } from "@/aplicacao/organizacao/casos-de-uso";
import { obterProjeto } from "@/aplicacao/projeto/casos-de-uso";
import { ErroPermissao } from "@/dominio/compartilhado/erros";
import { criarBancoComSemente } from "./semente";

// Se uma regra nova proibir algo do cenário, a semente quebra aqui (e não na tela).
describe("semente do modo mock", () => {
  it("monta o cenário de exemplo respeitando as regras", async () => {
    const banco = await criarBancoComSemente();
    const como = (id: string) => banco.depsPara(() => id);

    const [construtora] = await listarMinhasOrganizacoes(como("u-ana"));
    const { projetos, membros } = await obterOrganizacao(como("u-ana"), construtora.id);
    expect(projetos.map((p) => p.codigo).sort()).toEqual(["AUR", "SEDE"]);
    expect(membros.find((m) => m.usuarioId === "u-carla")?.papel).toBe("convidado");

    const aurora = projetos.find((p) => p.codigo === "AUR")!;
    const visaoDoBruno = await obterProjeto(como("u-bruno"), aurora.id);
    expect(visaoDoBruno.meuPapel.nome).toBe("Coordenador BIM");
    expect(visaoDoBruno.equipes.map((e) => `${e.codigo}:${e.membros.map((m) => m.usuarioId)}`)).toEqual([
      "ARQ:u-carla",
      "COO:u-bruno",
      "EST:u-diego",
    ]);

    expect((await listarMinhasOrganizacoes(como("u-carla"))).map((o) => o.nome)).toEqual([
      "Construtora Exemplo",
      "Atelier Arq",
    ]);
    expect(await listarMinhasOrganizacoes(como("u-fabio"))).toEqual([]);
    await expect(
      criarEquipe(como("u-elisa"), aurora.id, { codigo: "HID", nome: "Hidráulica" }),
    ).rejects.toThrow(ErroPermissao);
  });
});
