// Peças comuns dos roteiros. Cada roteiro cria os próprios documentos e pastas,
// com nome único: assim eles rodam ao mesmo tempo sem se atrapalhar.
import { test as base, expect, type Page } from "@playwright/test";

type Pessoa = "ana" | "bruno" | "carla" | "diego" | "elisa" | "gustavo";

export const unico = (nome: string) => `${nome} ${Math.random().toString(36).slice(2, 8)}`;

export const pdf = (nome: string, texto = "conteudo") => ({
  name: nome,
  mimeType: "application/pdf",
  buffer: Buffer.from(`%PDF-1.4\n${texto}`),
});

export class Tela {
  constructor(
    readonly page: Page,
    private readonly foto: (nome: string) => string,
  ) {}

  /** Troca a pessoa logada, sem passar pela tela de escolha. */
  async entrarComo(quem: Pessoa) {
    await this.page.context().addCookies([
      { name: "cde_mock_usuario", value: `u-${quem}`, domain: "localhost", path: "/" },
    ]);
  }

  /** Vai pelos links, como uma pessoa: organização → projeto → documentos. */
  async abrirDocumentos() {
    await this.page.goto("/organizacoes");
    await this.page.getByRole("main").getByRole("link", { name: /Construtora Exemplo/ }).click();
    await this.page.getByRole("main").getByRole("link", { name: /Aurora/ }).click();
    await this.page.getByRole("link", { name: "Documentos do projeto" }).click();
    await expect(this.page.getByRole("heading", { level: 1, name: "Documentos" })).toBeVisible();
  }

  dialogo(titulo: string) {
    return this.page.getByRole("dialog", { name: titulo });
  }

  async enviar(arquivo: { name: string; mimeType: string; buffer: Buffer }, pasta?: string) {
    await this.page.getByRole("button", { name: "Enviar arquivo" }).click();
    const dialogo = this.dialogo("Enviar arquivo");
    await dialogo.locator('input[type="file"]').setInputFiles(arquivo);
    if (pasta) await dialogo.getByLabel("Pasta").selectOption({ label: pasta });
    await dialogo.getByRole("button", { name: "Enviar", exact: true }).click();
    await expect(dialogo).toBeHidden();
  }

  documento(nome: string) {
    return this.page.getByRole("row").filter({ hasText: nome });
  }

  async abrirDocumento(nome: string) {
    await this.page.getByRole("link", { name: nome }).click();
    await expect(this.page.getByRole("heading", { level: 1, name: nome })).toBeVisible();
  }

  async avancar(verbo: "Compartilhar" | "Publicar") {
    await this.page.getByRole("button", { name: verbo, exact: true }).first().click();
    await this.dialogo(`${verbo} documento`).getByRole("button", { name: verbo, exact: true }).click();
  }

  /** Foto para o testador-de-uso olhar, e a garantia de que nada sai da tela. */
  async conferir(nome: string) {
    const sobra = await this.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(sobra, "a página não pode rolar para os lados").toBeLessThanOrEqual(0);
    const fora = await this.page.evaluate(() => {
      const janela = document.querySelector("dialog[open] .modus-wc-modal-box") ?? document.querySelector("dialog[open] > *");
      if (!janela) return [];
      const limite = janela.getBoundingClientRect();
      return [...janela.querySelectorAll("*")]
        .filter((e) => e.checkVisibility() && e.getBoundingClientRect().width > 0)
        .filter((e) => e.getBoundingClientRect().right > limite.right + 1 || e.getBoundingClientRect().bottom > limite.bottom + 1)
        .map((e) => `${e.tagName.toLowerCase()}.${e.className}`);
    });
    expect(fora, "nada pode sair da janela aberta").toEqual([]);
    await this.page.screenshot({ path: this.foto(nome), animations: "disabled" });
  }
}

export const test = base.extend<{ tela: Tela }>({
  tela: async ({ page }, usar, info) => {
    const erros: string[] = [];
    page.on("pageerror", (e) => erros.push(String(e)));
    page.on("console", (m) => m.type() === "error" && erros.push(m.text()));
    await usar(new Tela(page, (nome) => `testes/uso/telas/${info.project.name}/${nome}.png`));
    expect(erros, "o console do navegador deve ficar limpo").toEqual([]);
  },
});

export { expect };
