import { test, expect } from "@playwright/test";

test.describe("fluxo de tarefas", () => {
  test("criar → buscar → filtrar → excluir", async ({ page }) => {
    const titulo = `E2E ${Date.now()}`;

    await page.goto("/nova");
    await page.getByLabel(/título/i).fill(titulo);
    await page.getByLabel(/descrição/i).fill("Criada pelo Playwright");
    await page.getByRole("button", { name: /criar tarefa/i }).click();

    await expect(page).toHaveURL("/");
    await expect(page.getByText(titulo)).toBeVisible();

    await page.getByLabel(/buscar tarefas/i).fill(titulo);
    await expect(page).toHaveURL(new RegExp(`q=${encodeURIComponent(titulo)}`));
    await expect(page.locator(".task-item")).toHaveCount(1);

    await page.getByRole("button", { name: /pendentes/i }).click();
    await expect(page).toHaveURL(/status=pendente/);

    await page.getByRole("button", { name: /concluídas/i }).click();
    await expect(page).toHaveURL(/status=concluida/);
    await expect(page.getByText(titulo)).not.toBeVisible();

    await page.getByRole("button", { name: /todas/i }).click();
    await expect(page.getByText(titulo)).toBeVisible();

    page.on("dialog", (dialog) => dialog.accept());
    await page
      .getByRole("button", { name: /excluir/i })
      .first()
      .click();

    await expect(page.getByRole("status")).toHaveText(/excluída com sucesso/i);
  });

  test("validação impede criação sem título", async ({ page }) => {
    await page.goto("/nova");
    await page.getByRole("button", { name: /criar tarefa/i }).click();
    await expect(page.getByText(/o título é obrigatório/i)).toBeVisible();
    await expect(page).toHaveURL("/nova");
  });

  test("filtros persistem no cookie ao voltar sem query string", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /pendentes/i }).click();
    await expect(page).toHaveURL(/status=pendente/);

    await page.goto("/");
    await expect(page).toHaveURL(/status=pendente/);
    await expect(page.getByRole("button", { name: /pendentes/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("ordenação por título reordena a lista", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel(/ordenar tarefas/i).selectOption("titulo");
    await expect(page).toHaveURL(/ordem=titulo/);

    const titulos = await page.locator(".task-item strong").allTextContents();
    const sorted = [...titulos].sort((a, b) =>
      a.localeCompare(b, "pt-BR", { sensitivity: "base" }),
    );
    expect(titulos).toEqual(sorted);
  });
});
