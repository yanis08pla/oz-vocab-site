"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { answerExercise } from "@/modules/grammar/actions";
import { getGameWords } from "@/modules/games/queries";
import { getLevelProgress } from "@/modules/level/queries";
import { levelNumber, WEEKLY_PLAN, type WeeklySkill } from "./domain";
import { getRecord, getWeeklyState } from "./queries";
import { addToRecord, itemKey, RECORD_KEY, thisMinute, type SentenceAnswer } from "./record";

const QUESTION_COUNT = Object.values(WEEKLY_PLAN).reduce((sum, count) => sum + count, 0);

const payload = z.object({
  series: z.uuid(),
  answers: z
    .array(
      z.object({
        id: z.string().max(60),
        skill: z.enum(["vocabulary", "grammar", "reading", "listening"]),
        choice: z.string().max(300).nullable(),
        operation: z.uuid(),
      }),
    )
    .min(1)
    .max(QUESTION_COUNT),
});
export type WeeklyAnswers = z.infer<typeof payload>;
export type WeeklyCorrection = { skill: WeeklySkill; isRight: boolean; expected: string };
export type WeeklyResult =
  | { status: "done"; corrections: WeeklyCorrection[]; next: string | null; percent: number }
  | { status: "closed" }
  | { status: "failed" };

/** Corrige le petit test sur le serveur et l'ajoute à l'estimation du niveau. Le renvoyer après une coupure est sans effet double. */
export async function finishWeekly(input: WeeklyAnswers): Promise<WeeklyResult> {
  await requireUser();
  const parsed = payload.safeParse(input);
  if (!parsed.success) return { status: "failed" };
  try {
    const { week, isDone } = await getWeeklyState();
    if (!week || isDone) return { status: "closed" };
    const words = new Map((await getGameWords()).map((word) => [word.word_id, word]));
    const at = thisMinute();
    const corrections: WeeklyCorrection[] = [];
    const saved: SentenceAnswer[] = [];
    for (const { id, skill, choice, operation } of parsed.data.answers) {
      if (skill === "grammar") {
        const correction = await answerExercise({
          exercise: id,
          answer: choice ?? "",
          series: parsed.data.series,
          response_ms: 0,
          operation,
        });
        if (!correction) return { status: "failed" };
        corrections.push({ skill, isRight: correction.correct, expected: correction.expected });
        continue;
      }
      const [wordId, place] = id.split(":");
      const word = words.get(wordId);
      const sentence = word?.examples[Number(place)];
      const expected = skill === "vocabulary" ? word?.translation : sentence?.fr;
      if (!word || !expected) return { status: "failed" };
      const isRight = choice === expected;
      corrections.push({ skill, isRight, expected });
      if (word.level) {
        const item = itemKey(skill === "vocabulary" ? word.lemma : sentence!.en);
        saved.push({ skill, level: levelNumber(word.level), isRight, item, at });
      }
    }
    const supabase = await createClient();
    const { error } = await supabase.auth.updateUser({ data: { [RECORD_KEY]: addToRecord(await getRecord(), saved, week) } });
    if (error) return { status: "failed" };
    revalidatePath("/dashboard");
    const progress = await getLevelProgress();
    return { status: "done", corrections, next: progress?.next ?? null, percent: progress?.next ? progress.percent : 100 };
  } catch (error) {
    console.error("Petit test non enregistré", error);
    return { status: "failed" };
  }
}
