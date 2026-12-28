import "server-only";
import { connection } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { ACCENT_LABELS, WORD_CLASSES, WORD_KINDS, type Accent, type WordClass } from "@/modules/vocabulary/domain";
import type { GameWord } from "./domain";

const accent = z.enum(Object.keys(ACCENT_LABELS) as [Accent, ...Accent[]]);
const rows = z.array(
  z.object({
    id: z.string(),
    lemma: z.string(),
    kind: z.enum(WORD_KINDS),
    word_class: z.enum(WORD_CLASSES.map(({ value }) => value) as [WordClass, ...WordClass[]]),
    vocabulary_pronunciations: z.array(z.object({ accent, ipa: z.string(), spelling: z.string().nullable() })),
    vocabulary_senses: z.array(
      z.object({
        translation_fr: z.string(),
        alternative_translations: z.array(z.string()),
        definition_en: z.string().nullable(),
        explanation_fr: z.string().nullable(),
        vocabulary_examples: z.array(z.object({ text_en: z.string(), text_fr: z.string() })),
      }),
    ),
    user_vocabulary: z.array(z.object({ status: z.string() })),
  }),
);

/** Mots du catalogue commun, dans l'ordre d'apprentissage. Les jeux ne font que lire. */
export async function getGameWords(): Promise<GameWord[]> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vocabulary_words")
    .select(
      `id, lemma, kind, word_class, vocabulary_pronunciations (accent, ipa, spelling),
       vocabulary_senses (translation_fr, alternative_translations, definition_en, explanation_fr,
         vocabulary_examples (text_en, text_fr)),
       user_vocabulary (status)`,
    )
    .is("owner_id", null)
    .eq("status", "published")
    .eq("vocabulary_senses.position", 1)
    .order("learning_rank", { ascending: true, nullsFirst: false })
    .order("id")
    .order("position", { referencedTable: "vocabulary_senses.vocabulary_examples" })
    .limit(1000);
  if (error) throw new Error(`Mots des jeux illisibles : ${error.message}`);
  return rows.parse(data).flatMap(({ id, lemma, kind, word_class, vocabulary_senses: [sense], ...word }) =>
    sense
      ? {
          word_id: id,
          lemma,
          kind,
          word_class,
          translation: sense.translation_fr,
          alternatives: sense.alternative_translations,
          definition: sense.definition_en,
          explanation: sense.explanation_fr,
          examples: sense.vocabulary_examples.map(({ text_en, text_fr }) => ({ en: text_en, fr: text_fr })),
          pronunciations: word.vocabulary_pronunciations,
          isFollowed: word.user_vocabulary.some(({ status }) => status !== "suspended"),
        }
      : [],
  );
}

/** Graine d'une nouvelle partie. Attendre la requête garantit une valeur différente à chaque visite. */
export async function newSeed() {
  await connection();
  return crypto.randomUUID();
}
