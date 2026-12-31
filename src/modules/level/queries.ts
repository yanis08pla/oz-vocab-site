import "server-only";
import { cache } from "react";
import { z } from "zod";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { getHeadStart } from "@/modules/demo/head-start";
import { getLessons } from "@/modules/grammar/queries";
import { getTests } from "@/modules/placement/queries";
import { cannotListenHere } from "@/modules/limits/cookie";
import {
  advance,
  COMPREHENSION_NEEDED,
  fillBar,
  findStanding,
  grammarNeeded,
  levelsToLearn,
  wordsNeeded,
  type Part,
} from "./domain";

const studiedRows = z.array(
  z.object({
    review_history: z.array(z.object({ rating: z.string(), answered_correctly: z.boolean().nullable() })),
  }),
);

const exerciseRows = z.array(
  z.object({
    skill: z.enum(["reading", "listening"]),
    exercise_attempts: z.array(z.object({ score: z.number().nullable() })),
  }),
);

/** Niveau actuel et avancement vers le suivant, calculés à partir des réponses enregistrées. Null sans test terminé. */
export const getLevelProgress = cache(async () => {
  const user = await requireUser();
  const tests = await getTests();
  const standing = findStanding(tests);
  if (!standing) return null;
  const { level, next, failedAt } = standing;
  if (!next) return { level, next, isFull: false };

  const levels = levelsToLearn(next);
  const supabase = await createClient();
  const [catalog, studied, exercises, lessons, isListeningSkipped, headStart, ...rights] = await Promise.all([
    supabase
      .from("vocabulary_words")
      .select("id", { count: "exact", head: true })
      .is("owner_id", null)
      .eq("status", "published")
      .in("cefr_level", levels),
    supabase
      .from("user_vocabulary")
      .select("vocabulary_words!inner (id), review_history!inner (rating, answered_correctly)")
      .eq("user_id", user.id)
      .is("vocabulary_words.owner_id", null)
      .eq("vocabulary_words.status", "published")
      .in("vocabulary_words.cefr_level", levels)
      .order("reviewed_at", { referencedTable: "review_history", ascending: false })
      .limit(1, { referencedTable: "review_history" }),
    supabase
      .from("exercises")
      .select("skill, exercise_attempts (score)")
      .in("skill", ["reading", "listening"])
      .in("cefr_level", levels)
      .eq("status", "published")
      .order("attempted_at", { referencedTable: "exercise_attempts", ascending: false })
      .limit(1, { referencedTable: "exercise_attempts" }),
    getLessons(),
    cannotListenHere(user.id),
    level === "A1" ? getHeadStart(user) : 0,
    supabase
      .from("review_history")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("answered_correctly", true)
      .gt("reviewed_at", failedAt ?? "infinity"),
    supabase
      .from("grammar_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("is_correct", true)
      .gt("attempted_at", failedAt ?? "infinity"),
    supabase
      .from("exercise_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("score", 1)
      .gt("attempted_at", failedAt ?? "infinity"),
  ]);
  for (const { error } of [catalog, studied, exercises, ...rights]) {
    if (error) throw new Error(`Progression illisible : ${error.message}`);
  }

  // Un mot compte quand sa dernière réponse est juste, comme un exercice de grammaire.
  const known = studiedRows
    .parse(studied.data)
    .filter(({ review_history: [last] }) => last.answered_correctly ?? ["good", "easy"].includes(last.rating));
  const scope = lessons.filter(({ cefr_level }) => levels.includes(cefr_level));
  const comprehension = exerciseRows.parse(exercises.data);
  const understand = (skill: "reading" | "listening"): Part => {
    const all = comprehension.filter((exercise) => exercise.skill === skill);
    return {
      name: skill,
      done: all.filter(({ exercise_attempts: [last] }) => last?.score === 1).length,
      needed: COMPREHENSION_NEEDED,
      available: all.length,
    };
  };
  const grammarTotal = scope.reduce((sum, { exercises }) => sum + exercises, 0);
  const real: Part[] = [
    { name: "words", done: known.length, needed: wordsNeeded(next), available: catalog.count ?? 0 },
    understand("reading"),
    ...(isListeningSkipped ? [] : [understand("listening")]),
    {
      name: "grammar",
      done: scope.reduce((sum, { correct }) => sum + correct, 0),
      needed: grammarNeeded(grammarTotal),
      available: grammarTotal,
    },
  ];
  const parts = real.map((part) => advance(part, headStart));
  const { percent, isRetrying } = fillBar(
    parts,
    failedAt ? rights.reduce((sum, { count }) => sum + (count ?? 0), 0) : null,
  );
  return {
    level,
    next,
    levels,
    parts,
    percent,
    headStart,
    isRetrying,
    /** Le contenu manque encore pour remplir la barre. */
    isIncomplete: real.some(({ available, needed }) => available < needed),
    lesson: scope.find(({ correct, exercises }) => correct < exercises) ?? null,
    isFull: percent === 100,
  };
});
export type LevelProgress = NonNullable<Awaited<ReturnType<typeof getLevelProgress>>>;
