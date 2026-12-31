import "server-only";
import { z } from "zod";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { CEFR_LEVELS } from "@/modules/dashboard/domain";
import { isDemoOpen } from "@/modules/demo/access";
import { getAccount } from "@/modules/profile/queries";
import { levelNumber, openWeekend, type GrammarQuestion } from "./domain";
import { parseRecord, RECORD_KEY } from "./record";

/** Toujours relu auprès du serveur : la session gardée par le navigateur peut être en retard. */
export async function getRecord() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) throw new Error(`Petits tests illisibles : ${error.message}`);
  return parseRecord(data.user.user_metadata[RECORD_KEY]);
}

export type WeeklyState = { week: string | null; isDone: boolean; isDemo: boolean };

/** Le petit test du week-end : ouvert ou non, déjà fait ou non. Une démonstration n'attend pas samedi. */
export async function getWeeklyState(): Promise<WeeklyState> {
  const [user, account, record] = await Promise.all([requireUser(), getAccount(), getRecord()]);
  const isDemo = isDemoOpen() && user.isTrial;
  const weekend = openWeekend(new Date(), account.timezone);
  const week = weekend ?? (isDemo ? "demo" : null);
  return { week, isDone: week !== null && record.week === week, isDemo };
}

const grammarRows = z.array(
  z.object({
    id: z.string(),
    prompt: z.object({ instruction: z.string(), question: z.string().nullable(), options: z.array(z.string()) }),
    grammar_lessons: z.object({ cefr_level: z.enum(CEFR_LEVELS) }),
    grammar_attempts: z.array(z.object({ id: z.string() })),
  }),
);

/** Exercices de grammaire à choix, sans leurs réponses. */
export async function getGrammarQuestions(): Promise<GrammarQuestion[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("grammar_exercises")
    .select("id, prompt, grammar_lessons!inner (cefr_level, status), grammar_attempts (id)")
    .eq("type", "choice")
    .eq("status", "published")
    .eq("grammar_lessons.status", "published")
    .limit(1, { referencedTable: "grammar_attempts" });
  if (error) throw new Error(`Questions de grammaire illisibles : ${error.message}`);
  return grammarRows.parse(data).map(({ id, prompt, grammar_lessons, grammar_attempts }) => ({
    id,
    ...prompt,
    level: levelNumber(grammar_lessons.cefr_level),
    isSeen: grammar_attempts.length > 0,
  }));
}
