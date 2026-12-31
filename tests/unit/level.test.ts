import { describe, expect, it } from "vitest";
import type { CefrLevel } from "@/modules/dashboard/domain";
import { describePart, findStanding, judge, testAnswers } from "@/modules/level/domain";
import { estimateSkill, type Answer } from "@/modules/level/estimate";

const test = (level: CefrLevel, day: number) => ({
  completedAt: `2026-12-0${day}`,
  results: (["vocabulary", "grammar", "reading"] as const).map((skill) => ({
    skill,
    level,
    confidence: 1,
    answered: 5,
    correct: 5,
    missedTopics: [],
  })),
});

describe("le niveau", () => {
  it("vient du premier test, qui ne peut pas être raté", () => {
    expect(findStanding([])).toBeNull();
    expect(findStanding([test("A1", 1)])).toEqual({ level: "A1", next: "A2", failedAt: null });
  });
  it("monte avec un test réussi et se garde après un test raté", () => {
    expect(findStanding([test("A1", 1), test("A2", 2)])).toEqual({ level: "A2", next: "B1", failedAt: null });
    expect(findStanding([test("A2", 1), test("A1", 2)])).toEqual({ level: "A2", next: "B1", failedAt: "2026-12-02" });
    expect(findStanding([test("A1", 1), test("A1", 2), test("B1", 3)])?.failedAt).toBeNull();
  });
  it("s'arrête au plus haut niveau que le test mesure", () => {
    expect(findStanding([test("C1", 1)])?.next).toBeNull();
  });
});

const answers = (count: number, changes: Partial<Answer> = {}): Answer[] =>
  Array.from({ length: count }, (_, place) => ({
    item: `item-${changes.level ?? 2}-${changes.isRight ?? true}-${place}`,
    at: Date.parse("2026-12-10") + place,
    level: 2,
    isRight: true,
    guess: 0.25,
    weight: 1,
    ...changes,
  }));

describe("l'estimation d'une compétence", () => {
  it("ne dit rien sans réponse, ni sur un coup de chance", () => {
    expect(estimateSkill([], 2)).toEqual({ progress: 0, isJudged: false });
    const lucky = estimateSkill(answers(4), 2);
    expect(lucky.isJudged).toBe(false);
    expect(lucky.progress).toBeLessThan(1);
  });
  it("atteint le niveau avec des réponses justes et régulières au niveau visé", () => {
    expect(estimateSkill(answers(20), 2)).toEqual({ progress: 1, isJudged: true });
  });
  it("ne donne pas le niveau à qui ne réussit que le facile", () => {
    expect(estimateSkill(answers(60, { level: 1 }), 2).progress).toBeLessThan(1);
  });
  it("baisse après des erreurs", () => {
    const wrong = answers(8, { isRight: false, at: Date.parse("2026-12-20") });
    expect(estimateSkill([...answers(20), ...wrong], 2).progress).toBeLessThan(0.9);
  });
  it("ne compte que la dernière réponse à une même question", () => {
    const same = answers(20, { item: "seule" });
    expect(estimateSkill(same, 2).isJudged).toBe(false);
  });
});

describe("la barre", () => {
  const good = answers(20);
  const all = { vocabulary: good, reading: good, listening: good, grammar: good };

  it("ouvre le test quand toutes les compétences ont le niveau", () => {
    expect(judge(all, "A2", null)).toMatchObject({ percent: 100, isFull: true });
  });
  it("reste incomplète si la compréhension est faible", () => {
    const { percent, isFull } = judge({ ...all, reading: answers(20, { isRight: false }) }, "A2", null);
    expect(isFull).toBe(false);
    expect(percent).toBeLessThanOrEqual(75);
  });
  it("ne demande pas l'écoute à qui ne peut pas écouter", () => {
    expect(judge({ vocabulary: good, reading: good, grammar: good }, "A2", null).isFull).toBe(true);
  });
  it("attend de nouvelles réponses après un test raté", () => {
    expect(judge(all, "A2", "2026-12-15")).toMatchObject({ percent: 90, isRejudging: true, isFull: false });
    expect(judge(all, "A2", "2026-12-09")).toMatchObject({ percent: 100, isRejudging: false, isFull: true });
  });
  it("tient compte des tests de niveau passés", () => {
    const failed = { ...test("A1", 1) };
    failed.results = failed.results.map((result) => ({ ...result, correct: 0 }));
    expect(testAnswers(failed, "vocabulary").map(({ level, isRight }) => [level, isRight])).toEqual(Array(5).fill([1, false]));
    expect(testAnswers(test("B1", 1), "reading").every(({ level, isRight }) => level === 3 && isRight)).toBe(true);
    expect(testAnswers(test("B1", 1), "listening")).toEqual([]);
  });
  it("se décrit sans compter d'exercices", () => {
    expect(describePart({ progress: 1, isJudged: true }, "A2")).toBe("Niveau A2 atteint");
    expect(describePart({ progress: 0.8, isJudged: false }, "A2")).toBe("Pas encore assez de réponses pour juger");
    expect(describePart({ progress: 0.8, isJudged: true }, "A2")).toBe("Tu t'en approches");
    expect(describePart({ progress: 0.2, isJudged: true }, "A2")).toBe("À construire");
  });
});
