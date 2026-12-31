"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/lib/form-state";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { getLevelProgress } from "@/modules/level/queries";
import { EXERCISES, RATINGS, type Rating } from "./domain";

export async function startReview(): Promise<FormState> {
  await requireUser();
  const supabase = await createClient();
  await addHarderWords(supabase);
  const { data, error } = await supabase.rpc("start_review_session");
  if (error) return { status: "error", message: "La session n'a pas pu démarrer. Vérifie ta connexion et réessaie." };
  redirect(data ? "/review/session" : "/review");
}

const HARDER_WORDS = 3;

/** Dès que le vocabulaire avance bien, des mots du niveau suivant arrivent : sans eux, impossible de juger ce niveau. */
async function addHarderWords(supabase: Awaited<ReturnType<typeof createClient>>) {
  try {
    const progress = await getLevelProgress();
    if (!progress?.next || progress.parts.find(({ skill }) => skill === "vocabulary")!.progress < 0.5) return;
    const { data } = await supabase
      .from("vocabulary_words")
      .select("id, user_vocabulary (id, review_schedule (last_reviewed_at))")
      .is("owner_id", null)
      .eq("status", "published")
      .eq("cefr_level", progress.next)
      .order("learning_rank", { ascending: true, nullsFirst: false });
    const waiting = (data ?? []).filter(({ user_vocabulary: [own] }) => own && !own.review_schedule?.[0]?.last_reviewed_at);
    const unseen = (data ?? []).filter(({ user_vocabulary }) => user_vocabulary.length === 0);
    for (const { id } of unseen.slice(0, Math.max(0, HARDER_WORDS - waiting.length))) {
      await supabase.rpc("start_word", { target: id });
    }
  } catch (error) {
    // La leçon reste possible sans ces mots.
    console.error("Mots du niveau suivant non ajoutés", error);
  }
}

const answerSchema = z.object({
  session: z.uuid(),
  word: z.uuid(),
  rating: z.enum(RATINGS.map(({ value }) => value) as [Rating, ...Rating[]]),
  exercise: z.enum(EXERCISES),
  correct: z.boolean().nullable(),
  response_ms: z.number().int().min(0),
  operation: z.uuid(),
});
export type ReviewAnswer = z.infer<typeof answerSchema>;

/**
 * Enregistre une réponse. La page n'est pas rechargée : la session continue dans le navigateur.
 * « unavailable » : le mot a été retiré ou la session terminée depuis un autre onglet.
 */
export async function submitReview(answer: ReviewAnswer): Promise<"saved" | "unavailable" | "failed"> {
  await requireUser();
  const parsed = answerSchema.safeParse(answer);
  if (!parsed.success) return "failed";
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_review", parsed.data);
  if (!error) return "saved";
  return error.code === "P0002" ? "unavailable" : "failed";
}

/**
 * Note le mot « je connais parfaitement », puis le met de côté : il ne reviendra plus.
 * Après une coupure entre les deux, un nouvel appui reprend sans compter la réponse deux fois.
 */
export async function submitKnownWord(answer: Omit<ReviewAnswer, "rating">, wordId: string): Promise<"saved" | "unavailable" | "failed"> {
  const target = z.uuid().safeParse(wordId);
  if (!target.success) return "failed";
  const result = await submitReview({ ...answer, rating: "easy" });
  if (result !== "saved") return result;
  const supabase = await createClient();
  const { error } = await supabase.rpc("stop_word", { target: target.data });
  return error ? "failed" : "saved";
}
