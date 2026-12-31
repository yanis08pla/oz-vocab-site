import "server-only";
import { cache } from "react";
import { z } from "zod";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { getHeadStart } from "@/modules/demo/head-start";
import { getLessons } from "@/modules/grammar/queries";
import { getTests } from "@/modules/placement/queries";
import { fillBar, findStanding, levelsToLearn } from "./domain";

const studiedRows = z.array(
  z.object({
    review_history: z.array(z.object({ rating: z.string(), answered_correctly: z.boolean().nullable() })),
  }),
);

/** Niveau actuel et avancement vers le suivant, calculés à partir des réponses enregistrées. Null sans test terminé. */
export const getLevelProgress = cache(async () => {
  const user = await requireUser();
  const tests = await getTests();
  const standing = findStanding(tests);
  if (!standing) return null;
  // Un seul test : il peut être refait librement, au cas où il se serait mal passé.
  const isFirst = tests.length === 1;
  const { level, next, failedAt } = standing;
  if (!next) return { level, next, canTest: isFirst };

  const levels = levelsToLearn(next);
  const supabase = await createClient();
  const [catalog, studied, lessons, rightWords, rightGrammar] = await Promise.all([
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
    getLessons(),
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
  ]);
  for (const { error } of [catalog, studied, rightWords, rightGrammar]) {
    if (error) throw new Error(`Progression illisible : ${error.message}`);
  }

  // Un mot compte quand sa dernière réponse est juste, comme un exercice de grammaire.
  const known = studiedRows
    .parse(studied.data)
    .filter(({ review_history: [last] }) => last.answered_correctly ?? ["good", "easy"].includes(last.rating));
  const scope = lessons.filter(({ cefr_level }) => levels.includes(cefr_level));
  const words = { done: known.length, total: catalog.count ?? 0 };
  const grammar = {
    done: scope.reduce((sum, { correct }) => sum + correct, 0),
    total: scope.reduce((sum, { exercises }) => sum + exercises, 0),
  };
  const headStart = level === "A1" ? await getHeadStart(user) : 0;
  const { percent, isRetrying } = fillBar({
    words,
    grammar,
    headStart,
    rightSinceFailure: failedAt ? (rightWords.count ?? 0) + (rightGrammar.count ?? 0) : null,
  });
  return {
    level,
    next,
    levels,
    words,
    grammar,
    percent,
    headStart,
    isRetrying,
    lesson: scope.find(({ correct, exercises }) => correct < exercises) ?? null,
    isFull: percent === 100,
    canTest: isFirst || percent === 100,
  };
});
export type LevelProgress = NonNullable<Awaited<ReturnType<typeof getLevelProgress>>>;
