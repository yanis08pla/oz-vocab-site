import { expect, test } from "@playwright/test";
import { expectNoOverflow } from "./helpers";

test("le petit test du week-end se fait une fois et nourrit l'estimation", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/essai?neuf=1");
  await page.waitForURL("/dashboard", { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Petit test du week-end" })).toBeVisible();
  await expectNoOverflow(page);
  await page.getByRole("link", { name: "Faire le test" }).click();
  await page.waitForURL("/placement/weekly");

  for (let asked = 1; asked <= 12; asked++) {
    await expect(page.getByText(`Question ${asked} sur 12`)).toBeVisible();
    // Sans écoute possible, la phrase s'affiche.
    const cannotListen = page.getByRole("button", { name: "Je ne peux pas écouter" });
    if (await cannotListen.isVisible()) {
      await cannotListen.click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lis la phrase. Que veut-elle dire ?");
    }
    const options = page.locator("fieldset label");
    await (asked % 3 === 0 ? options.filter({ hasText: "Je ne sais pas" }) : options.first()).click();
    await page.getByRole("button", { name: "Valider" }).click();
  }
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/bonnes? réponses? sur 12$/, { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "La correction" })).toBeVisible();
  await expect(page.locator("main ol > li")).toHaveCount(12);
  await expect(page.getByText("Ta réponse : je ne sais pas").first()).toBeVisible();
  await expectNoOverflow(page);

  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Petit test du week-end" })).toHaveCount(0);
  await page.goto("/placement/weekly");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ce petit test est déjà fait");
  // Les réponses figurent dans les données que la personne peut télécharger.
  const data = await (await page.request.get("/api/account/export")).json();
  expect(data.short_answers.answers).toHaveLength(10);
});

test("une phrase lue dans une leçon est enregistrée, et une adresse mal remplie est refusée", async ({ page }) => {
  const answer = { skill: "reading", level: 2, text: "This is a test.", isRight: true };
  expect((await page.request.post("/api/sentence", { data: answer, maxRedirects: 0 })).ok()).toBe(false);
  await page.goto("/essai?neuf=1");
  await page.waitForURL("/dashboard", { timeout: 30_000 });
  expect((await page.request.post("/api/sentence", { data: answer })).status()).toBe(204);
  expect((await page.request.post("/api/sentence", { data: { ...answer, level: 9 } })).status()).toBe(400);
});
