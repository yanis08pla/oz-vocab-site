import { CEFR_LEVELS, type Skill } from "@/modules/dashboard/domain";
import { hasRecording, meaningChoices, pickOthers, type GameWord } from "@/modules/games/domain";
import { seededRandom, shuffle } from "@/modules/play/random";

export type GrammarQuestion = {
  id: string;
  level: number;
  isSeen: boolean;
  instruction: string;
  question: string | null;
  options: string[];
};

export type WeeklySkill = Extract<Skill, "vocabulary" | "grammar" | "reading" | "listening">;

/** Une question, sans dire la bonne réponse. */
export type WeeklyQuestion = {
  id: string;
  skill: WeeklySkill;
  instruction: string;
  /** Phrase ou mot anglais. Pour l'écoute, il ne s'affiche qu'à qui ne peut pas écouter. */
  text: string | null;
  question: string | null;
  options: string[];
};

/** Douze questions : la compréhension domine, car le reste se mesure déjà en apprenant. */
export const WEEKLY_PLAN: Record<WeeklySkill, number> = { vocabulary: 2, grammar: 2, reading: 4, listening: 4 };

export const levelNumber = (level: GameWord["level"]) => (level ? CEFR_LEVELS.indexOf(level) + 1 : 0);

/** Niveau de chaque question : plus la personne approche du niveau suivant, plus il y en a à ce niveau. */
export function planLevels(count: number, current: number, progress: number) {
  const part = progress < 0.3 ? 0.25 : progress < 0.7 ? 0.5 : 0.75;
  const next = Math.round(count * part);
  return Array.from({ length: count }, (_, place) => (place < count - next ? current : current + 1));
}

/** Prend pour chaque niveau demandé l'élément le plus proche, sans jamais le reprendre. */
function pickByLevel<T extends { level: number }>(levels: number[], items: readonly T[], isPreferred: (item: T, level: number) => boolean) {
  const left = [...items];
  return levels.flatMap((level) => {
    left.sort(
      (a, b) =>
        Math.abs(a.level - level) - Math.abs(b.level - level) ||
        Number(isPreferred(b, level)) - Number(isPreferred(a, level)),
    );
    return left.splice(0, 1);
  });
}

type WeeklySource = {
  words: readonly GameWord[];
  grammar: readonly GrammarQuestion[];
  /** Niveau actuel, 1 pour A1. */
  current: number;
  progress: Partial<Record<WeeklySkill, number>>;
  seed: string;
};

export function buildWeekly({ words, grammar, current, progress, seed }: WeeklySource): WeeklyQuestion[] {
  const random = seededRandom(seed);
  const levels = (skill: WeeklySkill) => planLevels(WEEKLY_PLAN[skill], current, progress[skill] ?? 0);
  const leveled = shuffle(words, random).flatMap((word) => (word.level ? [{ word, level: levelNumber(word.level) }] : []));

  // À son niveau, on préfère un mot déjà appris ; au niveau suivant, n'importe lequel.
  const chosenWords = pickByLevel(levels("vocabulary"), leveled, ({ word }, level) => level === current && word.reviewedAt !== null);
  const vocabulary = chosenWords.map(({ word }): WeeklyQuestion => ({
    id: word.word_id,
    skill: "vocabulary",
    instruction: "Choisis la bonne traduction.",
    text: word.lemma,
    question: null,
    options: shuffle([word, ...pickOthers(word, words, 3, random)], random).map(({ translation }) => translation),
  }));

  const chosenGrammar = pickByLevel(levels("grammar"), shuffle(grammar, random), ({ isSeen }) => !isSeen);
  const grammarQuestions = chosenGrammar.map(({ id, instruction, question, options }): WeeklyQuestion => ({
    id,
    skill: "grammar",
    instruction,
    text: null,
    question,
    options: shuffle(options, random),
  }));

  const sentences = leveled.flatMap(({ word, level }) =>
    word.examples.map((sentence, place) => ({ id: `${word.word_id}:${place}`, sentence, level })),
  );
  const all = sentences.map(({ sentence }) => sentence);
  const audible = pickByLevel(levels("listening"), sentences.filter(({ sentence }) => hasRecording(sentence.en)), () => false);
  const readable = pickByLevel(levels("reading"), sentences.filter((item) => !audible.includes(item)), () => false);
  const understand = (skill: "reading" | "listening") => ({ id, sentence }: (typeof sentences)[number]): WeeklyQuestion => ({
    id,
    skill,
    instruction: skill === "reading" ? "Lis la phrase. Que veut-elle dire ?" : "Écoute la phrase. Que veut-elle dire ?",
    text: sentence.en,
    question: null,
    options: meaningChoices(sentence, all, random),
  });
  return [...vocabulary, ...grammarQuestions, ...readable.map(understand("reading")), ...audible.map(understand("listening"))];
}

/** Samedi du week-end en cours dans ce fuseau, ou null en semaine. */
export function openWeekend(now: Date, timeZone: string): string | null {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone }).format(now);
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  if (weekday !== 6 && weekday !== 0) return null;
  return weekday === 6 ? day : new Date(Date.parse(`${day}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
}
