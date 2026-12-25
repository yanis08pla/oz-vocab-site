import type { Metadata } from "next";
import { requireUser } from "@/lib/session";
import { buildChallenge } from "@/modules/challenge/domain";
import { getChallengeWords } from "@/modules/challenge/queries";
import { ChallengeRunner } from "@/modules/challenge/runner";
import { getDashboard } from "@/modules/dashboard/queries";

export const metadata: Metadata = { title: "Défi du jour" };

export default async function ChallengePage() {
  const [user, words, { stats }] = await Promise.all([requireUser(), getChallengeWords(), getDashboard()]);
  return <ChallengeRunner user={user.id} today={stats.today} questions={buildChallenge(words, stats.today)} />;
}
