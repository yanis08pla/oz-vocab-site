import "server-only";
import { cookies } from "next/headers";
import type { SessionUser } from "@/lib/session";
import type { Answer } from "@/modules/level/estimate";
import { isDemoOpen } from "./access";

/**
 * Réponses inventées d'une démonstration, pour voir la barre bouger sans répondre à cent questions.
 * Gardées dans un cookie, jamais mélangées aux vraies données, et refusées sur le site officiel.
 */
const COOKIE = "oz-essai-reponses";
export const SIMULATIONS = ["justes", "sauf-comprehension", "fausses"] as const;
export type Simulation = (typeof SIMULATIONS)[number];
const BATCH = 10;
const KEPT = 20;

export const canSimulate = ({ isTrial }: Pick<SessionUser, "isTrial">) => isDemoOpen() && isTrial;

/** Un lot s'écrit « genre, niveau visé, seconde ». */
async function readBatches(user: SessionUser) {
  const [owner, ...batches] = ((await cookies()).get(COOKIE)?.value ?? "").split("_");
  return owner === user.id ? batches : [];
}

async function saveBatches(user: string, batches: string[]) {
  (await cookies()).set(COOKIE, [user, ...batches.slice(-KEPT)].join("_"), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.VERCEL_ENV !== undefined,
  });
}

export async function addSimulation(user: SessionUser, kind: Simulation, target: number) {
  if (!canSimulate(user)) return;
  await saveBatches(user.id, [...(await readBatches(user)), encode(kind, target)]);
}

/** Repart avec « count » lots de réponses justes vers A2. */
export async function resetSimulation(user: SessionUser, count: number) {
  if (!canSimulate(user)) return;
  const batches = Number.isInteger(count) ? Math.min(KEPT, Math.max(0, count)) : 0;
  await saveBatches(user.id, Array.from({ length: batches }, () => encode("justes", 2)));
}

const encode = (kind: Simulation, target: number) =>
  `${SIMULATIONS.indexOf(kind)}${target}${Math.ceil(Date.now() / 1000).toString(36)}`;

/** Deux réponses au niveau visé pour une au niveau actuel. */
export async function getSimulated(user: SessionUser, isComprehension: boolean): Promise<Answer[]> {
  if (!canSimulate(user)) return [];
  return (await readBatches(user)).flatMap((batch, place) => {
    const kind = SIMULATIONS[Number(batch[0])];
    const target = Number(batch[1]);
    const isRight = kind === "justes" || (kind === "sauf-comprehension" && !isComprehension);
    return Array.from({ length: BATCH }, (_, index) => ({
      item: `demo-${place}-${batch}-${index}`,
      // Deux lots de la même seconde gardent leur ordre.
      at: parseInt(batch.slice(2), 36) * 1000 + place,
      level: index % 3 === 0 ? target - 1 : target,
      isRight,
      guess: 0.25,
      weight: 1,
    }));
  });
}
