import "server-only";
import { cache } from "react";
import { z } from "zod";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { CEFR_LEVELS, SKILLS, type Skill } from "@/modules/dashboard/domain";
import type { PlacementTest } from "./domain";

const skill = z.enum(SKILLS.map(({ value }) => value) as [Skill, ...Skill[]]);

const questionRow = z.object({
  id: z.string(),
  skill,
  prompt: z.object({
    instruction: z.string(),
    text: z.string().nullable(),
    question: z.string(),
    options: z.array(z.string()),
  }),
  answered: z.number(),
  total: z.number(),
});
export type PlacementQuestion = z.infer<typeof questionRow>;

/** Question en cours, ou null si aucun test n'est commencé. */
export async function getCurrentQuestion() {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("current_placement_question");
  if (error) throw new Error(`Question illisible : ${error.message}`);
  return z.array(questionRow).parse(data)[0] ?? null;
}

const assessmentRows = z.array(
  z.object({
    skill,
    cefr_level: z.enum(CEFR_LEVELS),
    confidence: z.number(),
    evidence: z.object({ answered: z.number(), correct: z.number(), missed_topics: z.array(z.string()) }),
  }),
);

const testRows = z.array(z.object({ completed_at: z.string(), skill_assessments: assessmentRows.min(1) }));

/** Tous les tests terminés, du plus ancien au plus récent. */
export const getTests = cache(async (): Promise<PlacementTest[]> => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("placement_tests")
    .select("completed_at, skill_assessments (skill, cefr_level, confidence, evidence)")
    .eq("user_id", user.id)
    .eq("status", "completed")
    .order("completed_at")
    .order("skill", { referencedTable: "skill_assessments" });
  if (error) throw new Error(`Résultats illisibles : ${error.message}`);
  return testRows.parse(data).map(({ completed_at, skill_assessments }) => ({
    completedAt: completed_at,
    results: skill_assessments.map((row) => ({
      skill: row.skill,
      level: row.cefr_level,
      confidence: row.confidence,
      answered: row.evidence.answered,
      correct: row.evidence.correct,
      missedTopics: row.evidence.missed_topics,
    })),
  }));
});
