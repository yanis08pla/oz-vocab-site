import { describe, expect, it } from "vitest";
import { buildWeekly, openWeekend, planLevels, type GrammarQuestion } from "@/modules/weekly/domain";
import { addToRecord, parseRecord, type SentenceAnswer } from "@/modules/weekly/record";
import recorded from "@/modules/vocabulary/recorded.json";
import { word } from "./game-words";

describe("le week-end", () => {
  it("commence le samedi et finit le dimanche soir, à l'heure de la personne", () => {
    expect(openWeekend(new Date("2027-01-01T12:00:00Z"), "Europe/Paris")).toBeNull();
    expect(openWeekend(new Date("2027-01-01T23:30:00Z"), "Europe/Paris")).toBe("2027-01-02");
    expect(openWeekend(new Date("2027-01-03T22:30:00Z"), "Europe/Paris")).toBe("2027-01-02");
    expect(openWeekend(new Date("2027-01-03T23:30:00Z"), "Europe/Paris")).toBeNull();
  });
});

describe("les questions", () => {
  const words = (["A1", "A2", "B1"] as const).flatMap((level, group) =>
    Array.from({ length: 12 }, (_, place) => word(group * 100 + place, { level })),
  );
  const grammar = [1, 1, 2, 2, 3].map(
    (level, place): GrammarQuestion => ({
      id: `g${place}`,
      level,
      isSeen: place % 2 === 0,
      instruction: "Complète.",
      question: "I ___.",
      options: ["am", "is", "are"],
    }),
  );
  const build = (progress: number, current = 1) =>
    buildWeekly({ words, grammar, current, progress: { vocabulary: progress, grammar: progress, reading: progress }, seed: "a" });

  it("deviennent plus difficiles quand la personne progresse", () => {
    expect(planLevels(4, 1, 0)).toEqual([1, 1, 1, 2]);
    expect(planLevels(4, 1, 0.5)).toEqual([1, 1, 2, 2]);
    expect(planLevels(4, 1, 0.9)).toEqual([1, 2, 2, 2]);
  });
  it("ne se répètent pas et proposent des réponses différentes", () => {
    const questions = build(0.5);
    expect(new Set(questions.map(({ id }) => id)).size).toBe(questions.length);
    for (const { options } of questions) expect(new Set(options).size).toBe(options.length);
    expect(questions.filter(({ skill }) => skill === "reading")).toHaveLength(4);
  });
  it("suivent le niveau de la personne", () => {
    const places = build(0.9, 2).filter(({ skill }) => skill === "reading").map(({ id }) => Number(/id-(\d+)/.exec(id)![1]));
    expect(places.filter((place) => place >= 200)).toHaveLength(3);
    expect(places.filter((place) => place >= 100 && place < 200)).toHaveLength(1);
  });
  it("ne font écouter que des phrases enregistrées", () => {
    expect(recorded.length).toBeGreaterThan(0);
    expect(build(0.5).some(({ skill }) => skill === "listening")).toBe(false);
  });
});

describe("les réponses gardées", () => {
  const answer = (item: string, changes: Partial<SentenceAnswer> = {}): SentenceAnswer => ({
    skill: "reading",
    level: 2,
    isRight: true,
    item,
    at: 30_000_000,
    ...changes,
  });
  it("se relisent telles quelles", () => {
    const answers = [answer("ab1z"), answer("cd2y", { skill: "listening", isRight: false, level: 1 })];
    expect(parseRecord(addToRecord({ answers: [], week: null }, answers, "2027-01-02"))).toEqual({ answers, week: "2027-01-02" });
  });
  it("remplacent l'ancienne réponse à la même phrase et restent peu nombreuses", () => {
    const first = parseRecord(addToRecord({ answers: [], week: null }, [answer("ab1z", { isRight: false })]));
    expect(parseRecord(addToRecord(first, [answer("ab1z")])).answers).toEqual([answer("ab1z")]);
    const many = Array.from({ length: 200 }, (_, place) => answer(`x${place.toString(36)}`));
    expect(addToRecord(first, many).a.length).toBeLessThan(900);
  });
  it("résistent à un contenu abîmé", () => {
    for (const value of [undefined, null, "x", { a: 3 }, { a: "zz r99 r21ab.k" }]) {
      expect(parseRecord(value).week).toBeNull();
    }
  });
});
