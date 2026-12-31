"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/lib/form-state";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { replaceGoals } from "@/modules/goals/mutations";
import { suggestGoals } from "@/modules/goals/suggest";
import { getCurrentQuestion } from "@/modules/placement/queries";
import { isDemoOpen } from "./access";
import { addSimulation, resetSimulation, SIMULATIONS } from "./simulation";

const DAILY_MINUTES = 15;
/** Garde-fou : le test de niveau est plus court que cela. */
const MAX_QUESTIONS = 60;

/** Remplit un essai tout neuf : profil, objectifs et test de niveau passé sans rien savoir, donc au niveau débutant. */
export async function prepareDemo(timezone: string, rightBatches: number): Promise<boolean> {
  const user = await requireUser();
  if (!isDemoOpen() || !user.isTrial) return false;
  const supabase = await createClient();

  if ((await supabase.rpc("start_placement_test")).error) return false;
  for (let asked = 0; asked < MAX_QUESTIONS; asked++) {
    const question = await getCurrentQuestion();
    if (!question) break;
    const { error } = await supabase.rpc("answer_placement_question", { question: question.id, choice: null });
    if (error) return false;
  }

  // Après le test : ces réponses doivent être plus récentes que lui.
  await resetSimulation(user, rightBatches);

  const preferences = await supabase
    .from("user_preferences")
    .update({ daily_minutes: DAILY_MINUTES })
    .eq("user_id", user.id);
  if (preferences.error || !(await replaceGoals(supabase, user.id, suggestGoals(DAILY_MINUTES, 0)))) return false;
  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: "Démo",
      learning_reason: "travel",
      timezone: isTimeZone(timezone) ? timezone : "Europe/Paris",
      onboarded_at: new Date().toISOString(),
    })
    .eq("id", user.id);
  return !error;
}

const simulated = z.object({ kind: z.enum(SIMULATIONS), target: z.coerce.number().int().min(2).max(6) });

/** Ajoute dix réponses inventées à une démonstration. */
export async function simulateAnswers(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = simulated.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: "Choix inconnu." };
  await addSimulation(user, parsed.data.kind, parsed.data.target);
  revalidatePath("/progress");
  return { status: "success" };
}

function isTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat("fr", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
