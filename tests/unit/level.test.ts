import { describe, expect, it } from "vitest";
import type { CefrLevel } from "@/modules/dashboard/domain";
import { fillBar, findStanding, levelsToLearn } from "@/modules/level/domain";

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
const half = { done: 45, total: 100 };
const full = { done: 90, total: 100 };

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
  it("demande aussi les bases pour atteindre A2", () => {
    expect(levelsToLearn("A2")).toEqual(["A1", "A2"]);
    expect(levelsToLearn("B1")).toEqual(["B1"]);
  });
});

describe("la barre", () => {
  const bar = (words = full, grammar = full, rightSinceFailure: number | null = null, headStart = 0) =>
    fillBar({ words, grammar, rightSinceFailure, headStart });

  it("compte les mots et la grammaire pour moitié", () => {
    expect(bar({ done: 0, total: 100 }, { done: 0, total: 100 }).percent).toBe(0);
    expect(bar(full, { done: 0, total: 100 }).percent).toBe(50);
    expect(bar(half, half).percent).toBe(50);
  });
  it("n'est pleine qu'à 9 réussites sur 10", () => {
    expect(bar().percent).toBe(100);
    expect(bar({ done: 89, total: 100 }).percent).toBe(99);
    expect(bar({ done: 100, total: 100 }, half).percent).toBe(75);
  });
  it("ignore une partie sans contenu", () => {
    expect(bar({ done: 0, total: 0 }, half).percent).toBe(50);
    expect(bar({ done: 0, total: 0 }, { done: 0, total: 0 }).percent).toBe(0);
  });
  it("redescend à 80 après un test raté, puis remonte à chaque bonne réponse", () => {
    expect(bar(full, full, 0)).toEqual({ percent: 80, isRetrying: true });
    expect(bar(full, full, 19)).toEqual({ percent: 99, isRetrying: true });
    expect(bar(full, full, 20)).toEqual({ percent: 100, isRetrying: false });
    expect(bar(half, half, 0)).toEqual({ percent: 50, isRetrying: false });
  });
  it("ajoute l'avance d'une démonstration sans dépasser 100", () => {
    expect(bar(half, half, null, 20).percent).toBe(70);
    expect(bar(half, half, null, 98).percent).toBe(100);
  });
});
