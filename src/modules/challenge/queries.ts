import "server-only";
import { z } from "zod";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { WORD_CLASSES, type WordClass } from "@/modules/vocabulary/domain";
import type { ChallengeWord } from "./domain";

const rows = z.array(
  z.object({
    id: z.string(),
    lemma: z.string(),
    word_class: z.enum(WORD_CLASSES.map(({ value }) => value) as [WordClass, ...WordClass[]]),
    vocabulary_senses: z.array(z.object({ translation_fr: z.string(), alternative_translations: z.array(z.string()) })),
    user_vocabulary: z.array(z.object({ status: z.string() })),
  }),
);

/** Mots du catalogue commun, dans l'ordre d'apprentissage. Le défi ne fait que lire. */
export async function getChallengeWords(): Promise<ChallengeWord[]> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vocabulary_words")
    .select("id, lemma, word_class, vocabulary_senses (translation_fr, alternative_translations), user_vocabulary (status)")
    .is("owner_id", null)
    .eq("status", "published")
    .eq("vocabulary_senses.position", 1)
    .order("learning_rank", { ascending: true, nullsFirst: false })
    .order("id")
    .limit(1000);
  if (error) throw new Error(`Mots du défi illisibles : ${error.message}`);
  return rows.parse(data).flatMap(({ vocabulary_senses: [sense], user_vocabulary: [mine], ...word }) =>
    sense
      ? {
          ...word,
          translation: sense.translation_fr,
          alternatives: sense.alternative_translations,
          isFollowed: mine !== undefined && mine.status !== "suspended",
        }
      : [],
  );
}
