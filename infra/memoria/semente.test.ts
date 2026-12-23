import { describe, expect, it } from "vitest";
import { criarEquipe } from "@/aplicacao/equipe/casos-de-uso";
import { listarMinhasOrganizacoes, obterOrganizacao } from "@/aplicacao/organizacao/casos-de-uso";
import { navegarDocumentos } from "@/aplicacao/documento/casos-de-uso";
import { obterMarca } from "@/aplicacao/organizacao/marca";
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
    expect((await listarMinhasOrganizacoes(como("u-fabio"))).map((o) => o.suspensa)).toEqual([true]);
    expect(await listarMinhasOrganizacoes(como("u-gustavo"))).toEqual([]);
    await expect(
      criarEquipe(como("u-elisa"), aurora.id, { codigo: "HID", nome: "Hidráulica" }),
    ).rejects.toThrow(ErroPermissao);

    // Documentos: cada um vê o que a ISO 19650 permite
    const nomesVistos = async (usuario: string) => {
      const raiz = await navegarDocumentos(como(usuario), aurora.id, null);
      const todos = [];
      for (const pasta of raiz.pastas) {
        todos.push(...(await navegarDocumentos(como(usuario), aurora.id, pasta.id)).documentos.map((d) => `${d.nome}:${d.estado}`));
      }
      return todos.sort();
    };
    expect(await nomesVistos("u-carla")).toEqual([
      "AUR-ARQ-PB-001 Planta baixa:publicado",
      "AUR-EST-M3-001 Modelo estrutural:compartilhado",
      "Estudo preliminar - layout:wip",
    ]);
    expect(await nomesVistos("u-elisa")).toEqual([
      "AUR-ARQ-PB-001 Planta baixa:publicado",
      "AUR-EST-M3-001 Modelo estrutural:compartilhado",
    ]);
    expect((await obterMarca(como("u-carla"), construtora.id)).marca).toMatchObject({
      nome: "Construtora Exemplo",
      corPrimaria: "#0e7c66",
    });
  });
});
