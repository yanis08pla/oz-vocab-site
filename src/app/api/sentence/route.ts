import { z } from "zod";
import { getSessionUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { getRecord } from "@/modules/weekly/queries";
import { addToRecord, itemKey, RECORD_KEY, thisMinute } from "@/modules/weekly/record";

const body = z.object({
  skill: z.enum(["reading", "listening"]),
  level: z.number().int().min(1).max(6),
  text: z.string().min(1).max(300),
  isRight: z.boolean(),
});

/** Une adresse plutôt qu'une action serveur : une action rechargerait la leçon en cours avec d'autres exercices. */
export async function POST(request: Request) {
  if (!(await getSessionUser())) return new Response(null, { status: 401 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const { text, ...answer } = parsed.data;
  const record = addToRecord(await getRecord(), [{ ...answer, item: itemKey(text), at: thisMinute() }]);
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ data: { [RECORD_KEY]: record } });
  return new Response(null, { status: error ? 502 : 204 });
}
