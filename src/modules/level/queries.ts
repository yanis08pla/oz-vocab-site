import "server-only";
import { cache } from "react";
import { z } from "zod";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { CEFR_LEVELS } from "@/modules/dashboard/domain";
import { canSimulate, getSimulated } from "@/modules/demo/simulation";
import { getLessons } from "@/modules/grammar/queries";
import { cannotListenHere } from "@/modules/limits/cookie";
import { getTests } from "@/modules/placement/queries";
import { getRecord } from "@/modules/weekly/queries";
import type { SentenceAnswer } from "@/modules/weekly/record";
import { findStanding, judge, testAnswers, type Evidence, type JudgedSkill } from "./domain";
import type { Answer } from "./estimate";

/** Au-delà, les réponses sont trop anciennes pour peser. */
const RECENT = 400;
/** En dessous, le catalogue ne permet pas de juger ce niveau. */
const ENOUGH_WORDS = 10;

const level = z.enum(CEFR_LEVELS);
const levelNumber = (value: z.infer<typeof level>) => CEFR_LEVELS.indexOf(value) + 1;

const reviewRows = z.array(
  z.object({
    answered_correctly: z.boolean(),
    rating: z.string(),
    exercise_type: z.string().nullable(),
    due_before: z.string().nullable(),
    reviewed_at: z.string(),
    user_vocabulary: z.object({
      word_id: z.string(),
      vocabulary_words: z.object({ cefr_level: level.nullable(), owner_id: z.string().nullable() }),
    }),
  }),
);

const grammarRows = z.array(
  z.object({
    exercise_id: z.string(),
    is_correct: z.boolean(),
    attempted_at: z.string(),
    grammar_exercises: z.object({ type: z.string(), grammar_lessons: z.object({ cefr_level: level }) }),
  }),
);

/** Une réponse à écrire se devine rarement ; un choix entre quatre, une fois sur quatre. */
const guessChance = (isTyped: boolean) => (isTyped ? 0.02 : 0.25);

/** Un mot vu juste avant renseigne peu ; retrouvé des jours plus tard, beaucoup plus. */
const vocabularyAnswers = (rows: z.infer<typeof reviewRows>): Answer[] =>
  rows.flatMap(({ user_vocabulary: { word_id, vocabulary_words: word }, ...row }) => {
    if (word.owner_id !== null || word.cefr_level === null) return [];
    const isKnownBefore = row.rating === "easy" && row.answered_correctly;
    return [
      {
        item: `word-${word_id}`,
        at: Date.parse(row.reviewed_at),
        level: levelNumber(word.cefr_level),
        isRight: row.answered_correctly,
        guess: guessChance(["type_word", "gap"].includes(row.exercise_type ?? "")),
        weight: row.due_before !== null ? 0.6 : isKnownBefore ? 0.5 : 0.2,
      },
    ];
  });

function grammarAnswers(rows: z.infer<typeof grammarRows>): Answer[] {
  const tries = new Map<string, number>();
  for (const { exercise_id } of rows) tries.set(exercise_id, (tries.get(exercise_id) ?? 0) + 1);
  return rows.map(({ exercise_id, is_correct, attempted_at, grammar_exercises: exercise }) => ({
    item: `grammar-${exercise_id}`,
    at: Date.parse(attempted_at),
    level: levelNumber(exercise.grammar_lessons.cefr_level),
    isRight: is_correct,
    guess: guessChance(exercise.type !== "choice"),
    weight: tries.get(exercise_id)! > 1 ? 0.4 : 0.8,
  }));
}

/** Comprendre une phrase courte est plus facile que comprendre un texte : elle pèse un peu moins. */
const sentenceAnswers = (answers: readonly SentenceAnswer[], wanted: JudgedSkill): Answer[] =>
  answers
    .filter(({ skill }) => skill === wanted)
    .map(({ item, at, level: value, isRight }) => ({
      item: `short-${item}`,
      at: at * 60_000,
      level: value,
      isRight,
      guess: 0.25,
      weight: wanted === "vocabulary" ? 1 : 0.6,
    }));

/** Niveau actuel et estimation du suivant, d'après toutes les réponses enregistrées. Null sans test terminé. */
export const getLevelProgress = cache(async () => {
  const user = await requireUser();
  const tests = await getTests();
  const standing = findStanding(tests);
  if (!standing) return null;
  const { next, failedAt } = standing;
  if (!next) return { level: standing.level, next, isFull: false as const };

  const supabase = await createClient();
  const [reviews, attempts, words, lessons, record, isListeningSkipped, simulated, simulatedComprehension] = await Promise.all([
    supabase
      .from("review_history")
      .select(
        `answered_correctly, rating, exercise_type, due_before, reviewed_at,
         user_vocabulary!inner (word_id, vocabulary_words!inner (cefr_level, owner_id))`,
      )
      .eq("user_id", user.id)
      .not("answered_correctly", "is", null)
      .order("reviewed_at", { ascending: false })
      .limit(RECENT),
    supabase
      .from("grammar_attempts")
      .select("exercise_id, is_correct, attempted_at, grammar_exercises!inner (type, grammar_lessons!inner (cefr_level))")
      .eq("user_id", user.id)
      .order("attempted_at", { ascending: false })
      .limit(RECENT),
    supabase
      .from("vocabulary_words")
      .select("id", { count: "exact", head: true })
      .is("owner_id", null)
      .eq("status", "published")
      .gte("cefr_level", next),
    getLessons(),
    getRecord(),
    cannotListenHere(user.id),
    getSimulated(user, false),
    getSimulated(user, true),
  ]);
  for (const { error } of [reviews, attempts, words]) {
    if (error) throw new Error(`Progression illisible : ${error.message}`);
  }

  const passed = (skill: JudgedSkill) => tests.flatMap((test) => testAnswers(test, skill));
  const evidence: Evidence = {
    vocabulary: [...vocabularyAnswers(reviewRows.parse(reviews.data)), ...simulated],
    reading: [...simulatedComprehension],
    listening: [...simulatedComprehension],
    grammar: [...grammarAnswers(grammarRows.parse(attempts.data)), ...simulated],
  };
  for (const skill of Object.keys(evidence) as JudgedSkill[]) {
    evidence[skill].push(...passed(skill), ...sentenceAnswers(record.answers, skill));
  }
  // À qui ne peut pas écouter, l'oral n'est pas demandé.
  const { vocabulary, reading, grammar } = evidence;
  const reachable = [standing.level, next];
  return {
    level: standing.level,
    next,
    ...judge(isListeningSkipped ? { vocabulary, reading, grammar } : evidence, next, failedAt),
    /** Le contenu manque encore pour juger ce niveau. */
    isIncomplete: (words.count ?? 0) < ENOUGH_WORDS,
    canSimulate: canSimulate(user),
    isSimulated: simulated.length > 0,
    lesson:
      lessons.find(({ cefr_level, correct, exercises }) => reachable.includes(cefr_level) && correct < exercises) ?? null,
  };
});
export type LevelProgress = NonNullable<Awaited<ReturnType<typeof getLevelProgress>>>;
