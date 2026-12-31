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
const openDemo = async (page: Page, points: number) => {
  await page.goto(`/essai?neuf=1&barre=${points}&vers=/progress`);
  await page.waitForURL("/progress", { timeout: 30_000 });
};

test("la barre pleine ouvre un test, qui fait passer au niveau suivant", async ({ page }) => {
  test.setTimeout(120_000);
  await openDemo(page, 0);
  await expect(page.getByRole("heading", { name: "De A1 à A2" })).toBeVisible();
  await expect(bar(page)).toHaveAttribute("value", "0");
  await expect(page.getByText(/^0 sur 1\s500 mots$/)).toBeVisible();
  await expect(page.getByText("190 mots disponibles pour l'instant.")).toBeVisible();
  await expect(page.getByText("Pas encore disponible dans l'application.")).toHaveCount(2);
  // Le test n'existe nulle part tant que la barre n'est pas pleine.
  await expect(page.getByRole("button", { name: /test/i })).toHaveCount(0);
  await page.goto("/placement/result");
  await expect(page.getByRole("button", { name: /test/i })).toHaveCount(0);
  await page.goto("/placement");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Le prochain test s'ouvre à 100 %");
  await expect(page.getByRole("button", { name: /test/i })).toHaveCount(0);

  // Sans pouvoir écouter, l'écoute n'est plus demandée.
  await page.goto("/profile");
  await page.getByLabel("Je ne peux pas écouter").check();
  await page.goto("/progress");
  await expect(page.getByRole("progressbar", { name: "Compréhension écrite" })).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Compréhension orale" })).toHaveCount(0);
  await expectNoOverflow(page);

  await openDemo(page, 100);
  await expect(bar(page)).toHaveAttribute("value", "100");
  await expect(page.getByText(/chaque partie a une avance de 100/)).toBeVisible();
  await expectNoOverflow(page);
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Passer le test", exact: true }).click();
  await page.waitForURL("/progress");
  await page.getByRole("button", { name: "Passer le test A2" }).click();
  await page.waitForURL("/placement");
  await takeTest(page, true);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Test réussi : tu passes à C1 ou plus !$/);
  await expect(page.getByRole("button", { name: "Refaire le test" })).toHaveCount(0);
  await expectNoOverflow(page);
});

test("un test raté garde le niveau, et la barre remonte avec les bonnes réponses", async ({ page }) => {
  test.setTimeout(120_000);
  await openDemo(page, 100);
  await page.getByRole("button", { name: "Passer le test A2" }).click();
  await page.waitForURL("/placement");
  await takeTest(page, false);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pas encore A2, continue d'apprendre");
  await expect(page.getByText("Tu gardes ton niveau A1.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Refaire le test" })).toHaveCount(0);
  await expectNoOverflow(page);
  await page.goto("/placement");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Le prochain test s'ouvre à 100 %");
  await page.getByRole("link", { name: "Voir ma progression" }).click();
  await page.waitForURL("/progress");
  await expect(bar(page)).toHaveAttribute("value", "80");
  await expect(page.getByText("encore 20 avant de le repasser")).toBeVisible();

  // Quatre mots appris : chaque bonne réponse vaut un point.
  await page.goto("/review");
  await page.getByRole("button", { name: "Commencer la leçon" }).click();
  await page.waitForURL("/review/session");
  const title = page.getByRole("heading", { level: 1 });
  let right = 0;
  for (let done = 0; done < 4; done++) {
    await expect(page.locator("main").getByRole("progressbar")).toHaveAttribute("value", String(done));
    while ((await title.textContent()) === "Nouveau mot") {
      const word = page.locator("main p[lang=en]").first();
      const before = `${await title.textContent()} ${await word.textContent()}`;
      await page.getByRole("button", { name: "Continuer", exact: true }).click();
      await expect.poll(async () => `${await title.textContent()} ${await word.textContent()}`).not.toBe(before);
    }
    await page.locator("main .grid > button").first().click();
    const isRight = (await title.textContent())!.startsWith("C'est juste");
    if (isRight) right++;
    await page.getByRole("button", { name: isRight ? "Je connais dans 2 jours" : "J'ai eu des difficultés" }).click();
  }
  await expect(page.locator("main").getByRole("progressbar")).toHaveAttribute("value", "4");
  await page.goto("/progress");
  await expect(bar(page)).toHaveAttribute("value", String(80 + right));
});
