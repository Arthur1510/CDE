import { describe, expect, it } from "vitest";
import { ErroConflito, ErroValidacao } from "./compartilhado/erros";
import { normalizarEmail } from "./compartilhado/usuario";
import {
  garantirQueRestaAdminOrganizacao,
  podeCriarProjeto,
  validarNomeOrganizacao,
  type MembroOrganizacao,
} from "./organizacao/organizacao";
import { PERMISSOES } from "./permissao/catalogo";
import {
  garantirPapelEditavel,
  garantirPapelExcluivel,
  temPermissao,
  validarDadosPapel,
  type Papel,
} from "./permissao/papel";
import { garantirQueRestaAdministrador, type Membro } from "./projeto/membro";
import { normalizarCodigo, validarDadosProjeto } from "./projeto/projeto";

const administrador: Papel = { id: "a", nome: "Administrador", descricao: null, chaveSistema: "administrador", permissoes: [] };
const leitor: Papel = { id: "l", nome: "Leitor", descricao: null, chaveSistema: "leitor", permissoes: ["apontamento.criar"] };
const coordenador: Papel = { id: "c", nome: "Coordenador", descricao: null, chaveSistema: null, permissoes: ["membros.gerenciar"] };

describe("código do projeto", () => {
  it.each([
    ["  edf01 ", "EDF01"],
    ["wcc-47-alt", "WCC-47-ALT"],
  ])("normaliza %j para %j", (entrada, esperado) => {
    expect(normalizarCodigo(entrada)).toBe(esperado);
  });

  it.each(["A", "WCC--47", "-WCC", "WCC-", "EDF 01", "WCC_47", "A".repeat(21)])("rejeita %j", (codigo) => {
    expect(() => normalizarCodigo(codigo)).toThrow(ErroValidacao);
  });
});

describe("dados do projeto", () => {
  it("exige nome e transforma descrição vazia em null", () => {
    expect(() => validarDadosProjeto({ nome: "   " })).toThrow("Informe o nome");
    expect(validarDadosProjeto({ nome: "Aurora", descricao: "  " })).toEqual({ nome: "Aurora", descricao: null });
  });
});

describe("e-mail", () => {
  it("normaliza e valida", () => {
    expect(normalizarEmail(" Ana@Exemplo.COM ")).toBe("ana@exemplo.com");
    expect(() => normalizarEmail("ana@")).toThrow(ErroValidacao);
  });
});

describe("permissões", () => {
  it("o Administrador tem todas, mesmo sem nenhuma gravada", () => {
    for (const p of PERMISSOES) expect(temPermissao(administrador, p)).toBe(true);
  });

  it("os outros papéis têm só as que foram concedidas", () => {
    expect(temPermissao(coordenador, "membros.gerenciar")).toBe(true);
    expect(temPermissao(coordenador, "projeto.configurar")).toBe(false);
    expect(temPermissao(null, "apontamento.criar")).toBe(false);
  });

  it("valida o papel: nome, permissões do catálogo, sem repetição e na ordem do catálogo", () => {
    expect(
      validarDadosPapel({ nome: " Coordenador BIM ", permissoes: ["documento.publicar", "membros.gerenciar", "documento.publicar"] }),
    ).toEqual({ nome: "Coordenador BIM", descricao: null, permissoes: ["membros.gerenciar", "documento.publicar"] });

    expect(() => validarDadosPapel({ nome: "X", permissoes: [] })).toThrow(ErroValidacao);
    expect(() => validarDadosPapel({ nome: "Hacker", permissoes: ["tudo.liberado"] })).toThrow("tudo.liberado");
  });

  it("o Administrador não pode ser alterado; papéis padrão não podem ser excluídos", () => {
    expect(() => garantirPapelEditavel(administrador)).toThrow(ErroConflito);
    expect(() => garantirPapelEditavel(leitor)).not.toThrow();
    expect(() => garantirPapelExcluivel(leitor)).toThrow(ErroConflito);
    expect(() => garantirPapelExcluivel(coordenador)).not.toThrow();
  });
});

describe("organização", () => {
  it("valida o nome", () => {
    expect(validarNomeOrganizacao("  Construtora X ")).toBe("Construtora X");
    expect(() => validarNomeOrganizacao("A")).toThrow(ErroValidacao);
  });

  it("convidados não criam projetos", () => {
    expect(podeCriarProjeto("admin")).toBe(true);
    expect(podeCriarProjeto("membro")).toBe(true);
    expect(podeCriarProjeto("convidado")).toBe(false);
  });

  it("sempre resta um admin", () => {
    const ana: MembroOrganizacao = { usuarioId: "ana", email: "a@x.com", nome: null, papel: "admin" };
    const beto: MembroOrganizacao = { usuarioId: "beto", email: "b@x.com", nome: null, papel: "membro" };
    expect(() => garantirQueRestaAdminOrganizacao([ana, beto], "ana", null)).toThrow(ErroConflito);
    expect(() => garantirQueRestaAdminOrganizacao([ana, beto], "ana", "membro")).toThrow(ErroConflito);
    expect(() => garantirQueRestaAdminOrganizacao([ana, { ...beto, papel: "admin" }], "ana", null)).not.toThrow();
  });
});

describe("projeto: sempre resta um Administrador", () => {
  const ana: Membro = { usuarioId: "ana", email: "a@x.com", nome: null, papel: administrador };
  const beto: Membro = { usuarioId: "beto", email: "b@x.com", nome: null, papel: coordenador };

  it("impede remover ou rebaixar o único Administrador", () => {
    expect(() => garantirQueRestaAdministrador([ana, beto], "ana", null)).toThrow(ErroConflito);
    expect(() => garantirQueRestaAdministrador([ana, beto], "ana", leitor)).toThrow(ErroConflito);
  });

  it("permite quando há outro Administrador ou o alvo não é Administrador", () => {
    expect(() => garantirQueRestaAdministrador([ana, { ...beto, papel: administrador }], "ana", null)).not.toThrow();
    expect(() => garantirQueRestaAdministrador([ana, beto], "beto", null)).not.toThrow();
  });
});
