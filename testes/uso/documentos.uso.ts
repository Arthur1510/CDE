import { readFile } from "node:fs/promises";
import { expect, pdf, test, unico } from "./apoio";

test("a escolha de usuário leva às organizações", async ({ tela, page }) => {
  await page.goto("/mock");
  await page.getByRole("button", { name: "Entrar como Carla" }).click();
  await expect(page).toHaveURL(/\/organizacoes$/);
  await tela.conferir("organizacoes");
});

test("achar onde enviar, enviar para uma pasta e ver o documento lá", async ({ tela, page }) => {
  await tela.entrarComo("carla");
  await tela.abrirDocumentos();
  if (test.info().project.name === "computador") {
    // no notebook, a tabela inteira cabe sem rolar para o lado
    await expect(page.getByRole("columnheader", { name: "Tamanho" })).toBeInViewport({ ratio: 1 });
  }
  await tela.conferir("documentos");

  await page.getByRole("button", { name: "Enviar arquivo" }).click();
  const dialogo = tela.dialogo("Enviar arquivo");
  await dialogo.getByRole("button", { name: "Enviar", exact: true }).click();
  await expect(dialogo.getByRole("alert").first()).toContainText("Escolha um arquivo.");
  await tela.conferir("enviar-arquivo");
  await dialogo.getByRole("button", { name: "Cancelar" }).click();

  const nome = unico("Corte");
  await tela.enviar(pdf(`${nome}.pdf`), "01 Arquitetura / Plantas");
  await expect(page.getByRole("status").first()).toContainText("01 Arquitetura / Plantas");
  await expect(page.getByRole("heading", { level: 2, name: "01 Arquitetura / Plantas" })).toBeVisible();
  await expect(tela.documento(nome)).toContainText("Em progresso");
});

test("caminho completo: compartilhar, publicar e revisar", async ({ tela, page }) => {
  const nome = unico("Fachada");
  await tela.entrarComo("carla");
  await tela.abrirDocumentos();
  await tela.enviar(pdf(`${nome}.pdf`), "Fora de pastas");
  const lista = page.url();

  await test.step("outra equipe não vê o que está Em progresso", async () => {
    await tela.entrarComo("diego");
    await page.goto(lista);
    await expect(page.getByRole("tab", { name: /^Todos/ })).toBeVisible();
    await expect(tela.documento(nome)).toHaveCount(0);
  });

  await test.step("a equipe compartilha", async () => {
    await tela.entrarComo("carla");
    await page.goto(lista);
    await tela.abrirDocumento(nome);
    await tela.conferir("documento-em-progresso");
    await tela.avancar("Compartilhar");
    await expect(page.getByRole("heading", { level: 2, name: "Estado: Compartilhado" })).toBeVisible();
    // quem compartilhou não publica, e a tela diz quem pode
    await expect(page.getByRole("button", { name: "Publicar", exact: true })).toHaveCount(0);
    await expect(page.getByText(/Quem pode: .*Bruno Martins/)).toBeVisible();
  });

  await test.step("o coordenador acha pela aba e publica", async () => {
    await tela.entrarComo("bruno");
    await page.goto(lista);
    await page.getByRole("tab", { name: /^Compartilhado/ }).click();
    await tela.abrirDocumento(nome);
    await tela.avancar("Publicar");
    await expect(page.getByRole("heading", { level: 2, name: "Estado: Publicado" })).toBeVisible();
    await tela.conferir("documento-publicado");
  });

  await test.step("uma revisão volta o documento para Em progresso", async () => {
    await tela.entrarComo("carla");
    await page.reload();
    await page.getByRole("button", { name: "Nova revisão" }).click();
    const dialogo = tela.dialogo("Nova revisão");
    await expect(dialogo.getByText("some para as outras equipes")).toBeVisible();
    await dialogo.locator('input[type="file"]').setInputFiles(pdf(`${nome}.pdf`, "segunda versao"));
    await dialogo.getByRole("button", { name: "Enviar", exact: true }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Estado: Em progresso" })).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: "R02" })).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: "R01" })).toBeVisible();

    await expect(page.getByRole("button", { name: "Baixar: R02" })).toBeInViewport({ ratio: 1 });
    const baixando = page.waitForEvent("download");
    await page.getByRole("button", { name: "Baixar: R01" }).click();
    const arquivo = await baixando;
    expect(arquivo.suggestedFilename()).toBe(`${nome}.pdf`);
    expect(await readFile(await arquivo.path(), "utf8")).toContain("conteudo");
  });
});

test("antes de enviar: nada de sucesso falso, pasta obrigatória e nome repetido explicado", async ({ tela, page }) => {
  const nome = unico("AUR_ARQ_PB_003_PLANTA_BAIXA_PAVIMENTO_TIPO").replace(" ", "_");
  await tela.entrarComo("carla");
  await tela.abrirDocumentos();
  await page.getByRole("button", { name: "Enviar arquivo" }).click();
  const dialogo = tela.dialogo("Enviar arquivo");
  const enviar = dialogo.getByRole("button", { name: "Enviar", exact: true });
  await dialogo.locator('input[type="file"]').setInputFiles(pdf(`${nome}.pdf`));
  await expect(dialogo.getByText("Falta clicar em Enviar")).toBeVisible();
  await expect(dialogo.getByText(/success/i)).toHaveCount(0);
  await enviar.click();
  await expect(dialogo.getByRole("alert").first()).toContainText("Escolha a pasta.");
  await dialogo.getByLabel("Pasta").selectOption({ label: "Fora de pastas" });
  await enviar.click();
  await expect(tela.documento(nome)).toBeVisible();
  if (test.info().project.name === "computador") {
    // um nome comprido, sem espaços, não empurra as outras colunas para fora
    await expect(page.getByRole("columnheader", { name: "Tamanho" })).toBeInViewport({ ratio: 1 });
  }
  await tela.conferir("nome-comprido");

  await page.getByRole("button", { name: "Enviar arquivo" }).click();
  await dialogo.locator('input[type="file"]').setInputFiles(pdf(`${nome}.pdf`));
  await dialogo.getByLabel("Pasta").selectOption({ label: "Fora de pastas" });
  await enviar.click();
  await expect(dialogo.getByRole("alert").first()).toContainText("nova revisão");
});

test("tema escuro e página que não existe", async ({ tela, page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await tela.entrarComo("carla");
  await tela.abrirDocumentos();
  await tela.conferir("documentos-escuro");
  await page.goto(`${page.url()}/nao-existe`);
  await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
});

test("IFC: vai compactado e volta idêntico", async ({ tela, page }) => {
  const nome = unico("Modelo");
  const original = Array.from({ length: 200_000 }, (_, i) => `#${i}=IFCCARTESIANPOINT((${i}.5,0.,0.));`).join("\n");
  await tela.entrarComo("diego");
  await tela.abrirDocumentos();
  let enviados = 0;
  page.on("request", (r) => {
    if (r.method() === "PUT") enviados = Number(r.headers()["content-length"] ?? r.postDataBuffer()?.length ?? 0);
  });
  await tela.enviar({ name: `${nome}.ifc`, mimeType: "", buffer: Buffer.from(original) }, "Fora de pastas");
  expect(enviados).toBeLessThan(original.length / 3);

  await tela.abrirDocumento(nome);
  await expect(page.getByRole("button", { name: /^Abrir: / })).toHaveCount(0);
  const baixando = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar: R01" }).click();
  const arquivo = await baixando;
  expect(arquivo.suggestedFilename()).toBe(`${nome}.ifc`);
  expect((await readFile(await arquivo.path(), "utf8")) === original).toBe(true);
});

test("arquivo recusado explica o motivo; Esc cancela e limpa", async ({ tela, page }) => {
  await tela.entrarComo("carla");
  await tela.abrirDocumentos();
  await page.getByRole("button", { name: "Enviar arquivo" }).click();
  const dialogo = tela.dialogo("Enviar arquivo");
  await dialogo.locator('input[type="file"]').setInputFiles({ name: "vazio.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(0) });
  await expect(dialogo.getByText("O arquivo está vazio.").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialogo).toBeHidden();
  await page.getByRole("button", { name: "Enviar arquivo" }).click();
  await expect(dialogo.getByTestId("arquivo-escolhido")).toHaveText("Nenhum arquivo escolhido");
});

test("pastas: criar, renomear, não excluir com documentos, excluir vazia", async ({ tela, page }) => {
  const nome = unico("Pasta");
  await tela.entrarComo("carla");
  await tela.abrirDocumentos();

  const criar = async (pasta: string) => {
    await page.getByRole("button", { name: "Nova pasta" }).click();
    const dialogo = tela.dialogo("Nova pasta");
    await dialogo.getByLabel("Nome da pasta").fill(pasta);
    await dialogo.getByRole("button", { name: "Criar pasta" }).click();
    await expect(dialogo).toBeHidden();
  };
  const abrir = async (pasta: string) => {
    if (test.info().project.name === "celular") await page.getByLabel("Pasta aberta").selectOption({ label: pasta });
    else await page.getByRole("navigation", { name: "Pastas do projeto" }).getByRole("link", { name: pasta }).click();
    await expect(page.getByRole("heading", { level: 2, name: pasta })).toBeVisible();
  };
  await criar(nome);
  await abrir(nome);
  await expect(page.getByText("Nenhum documento para você ver aqui.")).toBeVisible();
  await tela.conferir("pasta-vazia");

  await page.getByRole("button", { name: "Renomear pasta" }).click();
  await tela.dialogo("Renomear pasta").getByLabel("Nome da pasta").fill(`${nome} nova`);
  await tela.dialogo("Renomear pasta").getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("heading", { level: 2, name: `${nome} nova` })).toBeVisible();

  await tela.enviar(pdf(`${nome}.pdf`));
  await expect(tela.documento(nome)).toBeVisible();
  await page.getByRole("button", { name: "Excluir pasta" }).click();
  await tela.dialogo("Excluir pasta").getByRole("button", { name: "Excluir", exact: true }).click();
  await expect(tela.dialogo("Excluir pasta").getByRole("alert")).toContainText("vazias");
  await tela.dialogo("Excluir pasta").getByRole("button", { name: "Cancelar" }).click();

  const vazia = unico("Vazia");
  await page.goto(page.url().split("?")[0]);
  await criar(vazia);
  await abrir(vazia);
  await page.getByRole("button", { name: "Excluir pasta" }).click();
  await tela.dialogo("Excluir pasta").getByRole("button", { name: "Excluir", exact: true }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Todas as pastas" })).toBeVisible();
  await expect(page.getByRole("link", { name: vazia })).toHaveCount(0);
});

test("quem não pode enviar entende por quê", async ({ tela, page }) => {
  await tela.entrarComo("ana"); // administradora, fora das equipes
  await tela.abrirDocumentos();
  await expect(page.getByRole("button", { name: "Enviar arquivo" })).toHaveCount(0);
  await expect(page.getByText("participe de uma equipe")).toBeVisible();
  await tela.conferir("sem-equipe");
  await page.getByRole("link", { name: "Abrir equipes do projeto" }).click();
  await expect(page.getByRole("heading", { name: "Equipes", exact: true })).toBeInViewport();

  await tela.entrarComo("elisa"); // leitora
  await tela.abrirDocumentos();
  await expect(page.getByText("permite consultar documentos, mas não enviar")).toBeVisible();
  await expect(page.getByRole("button", { name: "Nova pasta" })).toHaveCount(0);
  await tela.conferir("leitora");
});
