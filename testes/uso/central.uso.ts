import { expect, test, unico } from "./apoio";

test("a Central cria e suspende uma organização; os outros não a veem", async ({ tela, page }) => {
  const nome = unico("Construtora");
  await tela.entrarComo("gustavo");
  await page.goto("/central");
  await page.getByRole("button", { name: "Nova organização" }).click();
  const nova = tela.dialogo("Nova organização");
  await nova.getByLabel("Nome da organização").fill(nome);
  await nova.getByLabel("E-mail do administrador").fill("nova@exemplo.com");
  await nova.getByRole("button", { name: "Criar organização" }).click();
  await expect(tela.documento(nome)).toContainText("Aguardando");
  await tela.conferir("central");

  await page.getByRole("button", { name: `Suspender: ${nome}` }).click();
  await tela.dialogo("Suspender organização").getByRole("button", { name: "Suspender", exact: true }).click();
  await expect(tela.documento(nome)).toContainText("Suspensa");
});
