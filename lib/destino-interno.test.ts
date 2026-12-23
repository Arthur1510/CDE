import { describe, expect, it } from "vitest";
import { destinoInterno } from "./destino-interno";

const SITE = "https://cde.exemplo.com";

describe("destino depois do link de e-mail", () => {
  it.each([
    ["/auth/update-password", "/auth/update-password"],
    ["/projetos/1?pasta=2#fim", "/projetos/1?pasta=2#fim"],
    [`${SITE}/organizacoes`, "/organizacoes"],
  ])("aceita %s, que é do próprio site", (destino, esperado) => {
    expect(destinoInterno(destino, SITE)).toBe(esperado);
  });

  it.each([
    [null],
    [""],
    ["https://falso.com/entrar"],
    ["//falso.com"],
    ["/\\falso.com"],
    ["/\t/falso.com"],
    ["/.//falso.com"],
    ["https://cde.exemplo.com.falso.com"],
    ["https://cde.exemplo.com@falso.com"],
    ["javascript:alert(1)"],
    ["https://"],
  ])("manda %j para a página inicial", (destino) => {
    expect(destinoInterno(destino, SITE)).toBe("/");
  });
});
