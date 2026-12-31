import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonClass } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { getGameWords, newSeed } from "@/modules/games/queries";
import { getLevelProgress } from "@/modules/level/queries";
import { getAccount } from "@/modules/profile/queries";
import { buildWeekly, levelNumber } from "@/modules/weekly/domain";
import { getGrammarQuestions, getWeeklyState } from "@/modules/weekly/queries";
import { WeeklyRunner } from "@/modules/weekly/runner";

export const metadata: Metadata = { title: "Petit test du week-end" };

export default async function WeeklyPage() {
  const [account, state, progress, words, grammar, seed] = await Promise.all([
    getAccount(),
    getWeeklyState(),
    getLevelProgress(),
    getGameWords(),
    getGrammarQuestions(),
    newSeed(),
  ]);
  if (!progress) redirect("/placement");
  if (!state.week) {
    return (
      <>
        <PageHeader
          title="Le petit test revient samedi"
          description="Il est proposé chaque week-end, avec des questions à ton niveau. Il n'est jamais obligatoire."
        />
        <Link href="/progress" className={buttonClass()}>
          Voir ma progression
        </Link>
      </>
    );
  }
  const parts = progress.next ? progress.parts.map(({ skill, progress: value }) => [skill, value] as const) : [];
  // Une fois le test fait, le même écran montre la correction ou dit que c'est fini.
  const questions = state.isDone ? [] : buildWeekly({
    words,
    grammar,
    current: levelNumber(progress.level),
    progress: Object.fromEntries(parts),
    seed,
  });
  return <WeeklyRunner key={account.id} questions={questions} accent={account.accent} user={account.id} />;
}
