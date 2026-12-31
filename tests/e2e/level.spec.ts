import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { expectNoOverflow } from "./helpers";

/** Dans le fichier des questions, la première réponse est toujours la bonne. */
const rightAnswers = readFileSync("content/placement/questions.txt", "utf8")
  .split(/^# /m)
  .slice(1)
  .map((block) => {
    const line = (key: string) => new RegExp(`^${key}: (.+)$`, "m").exec(block)?.[1].trim() ?? "";
    return { question: line("q"), right: line("a") };
  });

async function takeTest(page: Page, isRight: boolean) {
  await expect(page.getByText("Question 1 sur 19")).toBeVisible();
  for (let asked = 1; asked <= 19; asked++) {
    await expect(page.getByText(`Question ${asked} sur 19`)).toBeVisible();
    let answer = "Je ne sais pas";
    if (isRight) {
      const question = (await page.locator("legend").first().textContent())!.trim();
      const options = (await page.locator("fieldset label").allTextContents()).map((text) => text.trim());
      answer = rightAnswers.find((item) => item.question === question && options.includes(item.right))!.right;
    }
    await page.locator("fieldset label").getByText(answer, { exact: true }).click();
    await page.getByRole("button", { name: "Valider" }).click();
  }
  await page.waitForURL("/placement/result");
}

const bar = (page: Page) => page.getByRole("progressbar", { name: /Progression vers le niveau/ });
const openDemo = async (page: Page, batches: number) => {
  await page.goto(`/essai?neuf=1&barre=${batches}&vers=/progress`);
  await page.waitForURL("/progress", { timeout: 30_000 });
};
const percent = async (page: Page) => Number(await bar(page).getAttribute("value"));

test("la barre suit les réponses, et le test s'ouvre quand le niveau est là", async ({ page }) => {
  test.setTimeout(120_000);
  await openDemo(page, 0);
  await expect(page.getByRole("heading", { name: "De A1 à A2" })).toBeVisible();
  await expect(bar(page)).toHaveAttribute("value", "0");
  await expect(page.getByText("Pas encore assez de réponses pour juger")).toHaveCount(4);
  // Le test n'existe nulle part tant que le niveau n'est pas là.
  await expect(page.getByRole("button", { name: /Passer le test/ })).toHaveCount(0);
  await page.goto("/placement");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Le prochain test n'est pas encore ouvert");
  await expect(page.getByRole("button", { name: /test/i })).toHaveCount(0);

  // Une compréhension faible bloque le test, même si tout le reste est là.
  await page.goto("/progress");
  const simulate = async (name: string) => {
    const button = page.getByRole("button", { name });
    await button.click();
    await expect(button).toBeEnabled();
  };
  for (let batch = 0; batch < 6; batch++) await simulate("10 justes, mais une compréhension faible");
  await expect(page.getByText("Niveau A2 atteint")).toHaveCount(2);
  await expect(page.getByRole("button", { name: /Passer le test/ })).toHaveCount(0);
  const before = await percent(page);
  expect(before).toBeGreaterThan(40);
  await simulate("10 erreurs partout");
  await expect.poll(() => percent(page)).toBeLessThan(before);
  await expectNoOverflow(page);

  // Sans pouvoir écouter, l'écoute n'est plus demandée.
  await page.goto("/profile");
  await page.getByLabel("Je ne peux pas écouter").check();
  await page.goto("/progress");
  await expect(page.getByRole("progressbar", { name: "Compréhension écrite" })).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Compréhension orale" })).toHaveCount(0);

  await openDemo(page, 6);
  await expect(bar(page)).toHaveAttribute("value", "100");
  await expect(page.getByText("Niveau A2 atteint")).toHaveCount(4);
  await expectNoOverflow(page);
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Passer le test", exact: true }).click();
  await page.waitForURL("/progress");
  await page.getByRole("button", { name: "Passer le test A2" }).click();
  await page.waitForURL("/placement");
  await takeTest(page, true);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Test réussi : tu passes à C1 ou plus !$/);
  await expectNoOverflow(page);
});

test("un test raté garde le niveau et fait baisser la barre", async ({ page }) => {
  test.setTimeout(120_000);
  await openDemo(page, 6);
  await page.getByRole("button", { name: "Passer le test A2" }).click();
  await page.waitForURL("/placement");
  await takeTest(page, false);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pas encore A2, continue d'apprendre");
  await expect(page.getByText("Tu gardes ton niveau A1.")).toBeVisible();
  await expectNoOverflow(page);
  await page.getByRole("link", { name: "Voir ma progression" }).click();
  await page.waitForURL("/progress");
  expect(await percent(page)).toBeLessThanOrEqual(90);
  await expect(page.getByText("rejugé à partir de tes nouvelles réponses")).toBeVisible();
  await expect(page.getByRole("button", { name: /Passer le test/ })).toHaveCount(0);
});
