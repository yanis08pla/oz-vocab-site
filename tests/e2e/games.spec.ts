import { expect, test, type Page } from "@playwright/test";
import { expectNoOverflow, newEmail, onboard, signUp } from "./helpers";

const title = (page: Page) => page.getByRole("heading", { level: 1 });

async function openGame(page: Page, name: string) {
  await signUp(page, newEmail());
  await onboard(page, "Lina");
  await page.goto("/review/games");
  await expect(page.getByRole("link", { name: /^Test / })).toHaveCount(5);
  await expectNoOverflow(page);
  await page.getByRole("link", { name: new RegExp(`^Test ${name}`) }).click();
  await page.waitForURL(/\/review\/games\/./);
  await expect(title(page)).toBeVisible();
  await expectNoOverflow(page);
}

/** Les jeux ne touchent pas aux révisions. */
async function expectReviewsUntouched(page: Page) {
  await page.getByRole("link", { name: "Retour aux jeux" }).click();
  await page.getByRole("link", { name: "Retour à Réviser" }).click();
  await page.waitForURL("/review");
  await expect(page.getByText("10 nouveaux mots.")).toBeVisible();
}

test("deviner : le sens d'abord, la fiche ensuite", async ({ page }) => {
  await openGame(page, "1 ?Deviner");
  let guessed = 0;
  for (let turn = 0; turn < 8; turn++) {
    await expect(title(page)).toHaveText("Nouveau mot : devine son sens");
    const word = (await page.locator("main p[lang=en]").first().textContent())!;
    await page.locator("main .grid > button").nth(turn % 5).click();
    await expect(title(page)).toHaveText(/Bien deviné|Pas tout à fait|Voici le mot/);
    if ((await title(page).textContent()) === "Bien deviné !") guessed++;
    // La fiche dévoilée est bien celle du mot demandé.
    await expect(page.locator("main p[lang=en]").first()).toHaveText(word);
    await expectNoOverflow(page);
    await page.getByRole("button", { name: "Continuer", exact: true }).click();
  }
  await expect(title(page)).toHaveText(guessed ? `${guessed} sur 8 devinés !` : "8 mots découverts");
  await expect(page.locator("main li a")).toHaveCount(8);
  await expectNoOverflow(page);
  await page.getByRole("button", { name: "D'autres mots" }).click();
  await expect(title(page)).toHaveText("Nouveau mot : devine son sens");
});

test("les paires : quinze mots à relier, avec un record", async ({ page }) => {
  await openGame(page, "2 ?Les paires");
  await page.getByRole("button", { name: "C'est parti" }).click();
  const english = page.getByRole("group", { name: "Mots anglais" }).getByRole("button");
  const french = page.getByRole("group", { name: "Traductions" }).getByRole("button");
  for (let board = 1; board <= 3; board++) {
    await expect(page.getByText(`Tableau ${board} sur 3`)).toBeVisible();
    await expectNoOverflow(page);
    for (let row = 0; row < 5; row++) {
      for (let place = 0; place < 5; place++) {
        if ((await french.nth(place).getAttribute("aria-disabled")) === "true") continue;
        await english.nth(row).click();
        await expect(english.nth(row)).toHaveAttribute("aria-pressed", "true");
        await french.nth(place).click();
        await expect(english.nth(row)).toHaveAttribute("aria-pressed", "false");
        // Au dernier mot, le tableau suivant arrive tout seul.
        if (row === 4 || (await french.nth(place).getAttribute("aria-disabled")) === "true") break;
      }
    }
  }
  await expect(title(page)).toHaveText(/^15 paires en \d+:\d\d !$/);
  await expectNoOverflow(page);
  await page.getByRole("button", { name: "Rejouer" }).click();
  await expect(page.getByText(/^Ton record : \d+:\d\d\.$/)).toBeVisible();
  await expectReviewsUntouched(page);
});

test("le mot à trou : deux indices, puis la réponse", async ({ page }) => {
  await openGame(page, "4 ?Le mot à trou");
  let right = 0;
  for (let turn = 0; turn < 8; turn++) {
    await expect(title(page)).toHaveText("Complète la phrase.");
    if (turn === 0) {
      await page.getByLabel("Le mot qui manque").fill("zzz");
      await page.getByRole("button", { name: "Vérifier" }).click();
    } else {
      await page.getByRole("button", { name: "Un indice" }).click();
      const clue = (await page.getByText(/^Il commence par/).textContent())!;
      const [, letter, , length] = /« (.) »( et compte (\d+) lettres)?/.exec(clue)!;
      await page.getByRole("button", { name: "Voir quatre choix" }).click();
      const choices = page.locator("main .grid > button");
      await expect(choices).toHaveCount(4);
      const texts = await choices.allTextContents();
      const place = texts.findIndex(
        (text) => text[0].toLowerCase() === letter.toLowerCase() && text.length === Number(length ?? 1),
      );
      await choices.nth(place).click();
    }
    await expect(title(page)).toHaveText(/C'est juste !|Pas encore/);
    if ((await title(page).textContent()) === "C'est juste !") right++;
    await expectNoOverflow(page);
    await page.getByRole("button", { name: "Continuer", exact: true }).click();
  }
  expect(right).toBeGreaterThanOrEqual(5);
  await expect(title(page)).toHaveText(`${right} sur 8 !`);
  await expect(page.getByRole("heading", { name: "Mots à revoir" })).toBeVisible();
  await expectReviewsUntouched(page);
});

test("vrai ou faux : la carte se glisse, et les boutons et le clavier marchent aussi", async ({ page }) => {
  await openGame(page, "5 ?Vrai ou faux");
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 5000);
  await page.getByRole("button", { name: "C'est parti" }).click();
  const verdict = page.locator("main p[role=status].sr-only");
  let right = 0;
  for (let turn = 0; turn < 6; turn++) {
    await expect(verdict).toHaveText(/\?$/);
    await expectNoOverflow(page);
    const before = (await verdict.textContent())!;
    if (turn < 2) {
      const box = (await title(page).boundingBox())!;
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      await page.mouse.move(x, y);
      await page.mouse.down();
      // Un petit geste ne compte pas : la carte revient.
      await page.mouse.move(x + 30, y);
      await page.mouse.up();
      await expect(verdict).toHaveText(before);
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + (turn ? 60 : -60), y);
      await page.mouse.move(x + (turn ? 120 : -120), y);
      await page.mouse.up();
    } else if (turn < 4) await page.keyboard.press(turn % 2 ? "ArrowRight" : "ArrowLeft");
    else await page.getByRole("button", { name: turn % 2 ? "Vrai" : "Faux", exact: true }).click();
    await expect(verdict).toHaveText(/^(Juste|Non)\./);
    if ((await verdict.textContent()) === "Juste.") right++;
    await page.clock.runFor(1700);
    await expect(verdict).toHaveText(/\?$/);
  }
  await page.clock.runFor(60_000);
  await expect(title(page)).toHaveText(
    right === 0 ? "Temps écoulé" : right === 1 ? "1 bonne réponse !" : `${right} bonnes réponses !`,
  );
  await expectNoOverflow(page);
});

test("la mini-histoire : un dialogue, sa traduction et trois questions", async ({ page }) => {
  await openGame(page, "6 ?La mini-histoire");
  await page.getByRole("button", { name: /Le téléphone perdu/ }).click();
  await expect(title(page)).toHaveText("Le téléphone perdu");
  await expect(page.getByText("Emma, je ne trouve pas mon téléphone !")).toBeHidden();
  await page.getByRole("button", { name: "Voir le français" }).click();
  await expect(page.getByText("Emma, je ne trouve pas mon téléphone !")).toBeVisible();

  const go = page.getByRole("button", { name: "Continuer", exact: true });
  const answers = ["Sous le lit et dans son sac", "Dans la main de Ben", "De dormir"];
  for (let step = 1; step < 10; step++) {
    if (await go.isVisible()) {
      await go.click();
      await expect(page.locator("main ol > li")).toHaveCount(step + 1);
      continue;
    }
    if (answers.length === 3) {
      await page.getByRole("button", { name: "Dans la voiture" }).click();
      await expect(page.getByText("Pas tout à fait.")).toBeVisible();
      await expect(go).toBeHidden();
    }
    await page.getByRole("button", { name: answers.shift()! }).click();
    await expect(go).toBeVisible();
    step--;
  }
  await expectNoOverflow(page);
  await page.getByRole("button", { name: answers.shift()! }).click();
  await go.click();
  await expect(title(page)).toHaveText("Histoire terminée !");
  await expect(page.getByText("2 bonnes réponses du premier coup, sur 3.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Les mots de l'histoire" })).toBeVisible();
  await expectNoOverflow(page);
  await page.getByRole("button", { name: "Une autre histoire" }).click();
  await expect(page.getByRole("button", { name: /Au restaurant/ })).toBeVisible();
});
