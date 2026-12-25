import type { WordClass } from "@/modules/vocabulary/domain";

/** Durée du défi, en secondes. */
export const CHALLENGE_SECONDS = 120;
/** Assez de questions pour qu'une personne rapide n'arrive jamais au bout. */
const QUESTION_COUNT = 120;
/** Mots tirés du catalogue, dans l'ordre d'apprentissage, quand la liste est encore courte. */
const MINIMUM_WORDS = 40;

export type ChallengeWord = {
  id: string;
  lemma: string;
  word_class: WordClass;
  translation: string;
  alternatives: string[];
  isFollowed: boolean;
};

export type Question = {
  wordId: string;
  lemma: string;
  translation: string;
  /** Langue du mot affiché. Les propositions sont dans l'autre langue. */
  from: "en" | "fr";
  choices: string[];
};

/** Hasard reproductible : le défi d'un jour est le même à chaque essai. */
function seededRandom(seed: string) {
  let state = 2166136261;
  for (const letter of seed) state = Math.imul(state ^ letter.charCodeAt(0), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], random: () => number) {
  const result = [...items];
  for (let place = result.length - 1; place > 0; place--) {
    const other = Math.floor(random() * (place + 1));
    [result[place], result[other]] = [result[other], result[place]];
  }
  return result;
}

const meanings = (word: ChallengeWord) => [word.translation, ...word.alternatives].map((text) => text.toLowerCase());

/** Deux mots qui partagent une traduction ne peuvent pas être proposés ensemble. */
const isAmbiguous = (a: ChallengeWord, b: ChallengeWord) =>
  a.lemma.toLowerCase() === b.lemma.toLowerCase() || meanings(a).some((meaning) => meanings(b).includes(meaning));

/**
 * Le défi du jour. « words » suit l'ordre d'apprentissage. Les mots de l'utilisateur passent
 * d'abord, puis les premiers du catalogue. Chaque tour change l'ordre et le sens de la traduction.
 */
export function buildChallenge(words: ChallengeWord[], day: string): Question[] {
  const followed = words.filter((word) => word.isFollowed);
  const others = words.filter((word) => !word.isFollowed);
  const pool = [...followed, ...others.slice(0, Math.max(0, MINIMUM_WORDS - followed.length))];
  const random = seededRandom(day);
  const questions: Question[] = [];
  for (let round = 0; questions.length < QUESTION_COUNT; round++) {
    const before = questions.length;
    for (const [place, word] of shuffle(pool, random).entries()) {
      const wrong: ChallengeWord[] = [];
      const candidates = shuffle(words, random);
      // Une mauvaise réponse de même nature oblige à connaître le sens.
      candidates.sort((a, b) => Number(b.word_class === word.word_class) - Number(a.word_class === word.word_class));
      for (const candidate of candidates) {
        if (wrong.length === 3) break;
        if (![word, ...wrong].some((chosen) => isAmbiguous(chosen, candidate))) wrong.push(candidate);
      }
      if (wrong.length < 3) continue;
      const from = (place + round) % 2 === 0 ? "en" : "fr";
      const answer = (item: ChallengeWord) => (from === "en" ? item.translation : item.lemma);
      questions.push({
        wordId: word.id,
        lemma: word.lemma,
        translation: word.translation,
        from,
        choices: shuffle([word, ...wrong], random).map(answer),
      });
    }
    if (questions.length === before) break;
  }
  return questions.slice(0, QUESTION_COUNT);
}

export const rightChoice = (question: Question) => (question.from === "en" ? question.translation : question.lemma);

/** Meilleur score du jour et record, gardés sur l'appareil. */
export type ChallengeScores = { day: string; best: number; record: number };

export function parseScores(text: string | null): ChallengeScores | null {
  try {
    const value: unknown = JSON.parse(text ?? "null");
    if (typeof value !== "object" || value === null) return null;
    const { day, best, record } = value as Record<string, unknown>;
    return typeof day === "string" && Number.isInteger(best) && Number.isInteger(record)
      ? { day, best: best as number, record: record as number }
      : null;
  } catch {
    return null;
  }
}

export function addScore(previous: ChallengeScores | null, day: string, score: number): ChallengeScores {
  return {
    day,
    best: Math.max(score, previous?.day === day ? previous.best : 0),
    record: Math.max(score, previous?.record ?? 0),
  };
}

export const formatClock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
