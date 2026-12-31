import { describe, expect, it } from "vitest";
import type { CefrLevel } from "@/modules/dashboard/domain";
import {
  advance,
  fillBar,
  findStanding,
  formatPercent,
  grammarNeeded,
  levelsToLearn,
  partPercent,
  wordsNeeded,
  type Part,
} from "@/modules/level/domain";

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
  it("demande aussi les bases pour atteindre A2", () => {
    expect(levelsToLearn("A2")).toEqual(["A1", "A2"]);
    expect(levelsToLearn("B1")).toEqual(["B1"]);
  });
});

describe("la barre", () => {
  const part = (name: Part["name"], done: number, needed = 100): Part => ({ name, done, needed, available: 500 });
  const bar = (counts: number[], right: number | null = null) =>
    fillBar(counts.map((done, place) => part((["words", "reading", "listening", "grammar"] as const)[place], done)), right);

  it("demande chaque partie : une force ne cache pas une faiblesse", () => {
    expect(bar([0, 0, 0, 0]).percent).toBe(0);
    expect(bar([500, 0, 0, 0]).percent).toBe(25);
    expect(bar([500, 500, 500, 99]).percent).toBe(99.7);
    expect(bar([100, 100, 100, 100]).percent).toBe(100);
  });
  it("ne demande pas l'écoute à qui ne peut pas écouter", () => {
    expect(fillBar([part("words", 100), part("reading", 100), part("grammar", 100)], null).percent).toBe(100);
  });
  it("montre aussi les petits pas", () => {
    expect(partPercent(part("words", 10, 1500))).toBe(0.6);
    expect(formatPercent(0.6)).toBe("0,6\u00a0%");
  });
  it("demande le vocabulaire réel de chaque niveau", () => {
    expect((["A2", "B1", "B2", "C1"] as const).map(wordsNeeded)).toEqual([1500, 1250, 500, 500]);
    expect(grammarNeeded(190)).toBe(171);
  });
  it("redescend à 80 après un test raté, puis remonte à chaque bonne réponse", () => {
    const full = [100, 100, 100, 100];
    expect(bar(full, 0)).toEqual({ percent: 80, isRetrying: true });
    expect(bar(full, 19)).toEqual({ percent: 99, isRetrying: true });
    expect(bar(full, 20)).toEqual({ percent: 100, isRetrying: false });
    expect(bar([50, 50, 50, 50], 0)).toEqual({ percent: 50, isRetrying: false });
  });
  it("ajoute l'avance d'une démonstration à chaque partie", () => {
    expect(advance(part("words", 3, 1500), 100).done).toBe(1503);
  });
});
