import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { QuestionForm } from "@/modules/placement/question-form";
import { formatPercent } from "@/modules/level/domain";
import { getLevelProgress } from "@/modules/level/queries";
import { getCurrentQuestion } from "@/modules/placement/queries";
import { StartButton } from "@/modules/placement/start-button";

export const metadata: Metadata = { title: "Test de niveau" };

export default async function PlacementPage() {
  const question = await getCurrentQuestion();
  if (question) return <QuestionForm key={question.id} question={question} />;
  const progress = await getLevelProgress();
  if (progress && !progress.isFull) {
    return (
      <>
        <PageHeader
          title={progress.next ? "Le prochain test n'est pas encore ouvert" : "Tu as atteint le plus haut niveau du test"}
          description={
            progress.next
              ? `Il apparaîtra dès que tes réponses montreront que tu as le niveau ${progress.next}. Ta barre est à ${formatPercent(progress.percent)}.`
              : "Tu peux continuer à apprendre des mots et de la grammaire."
          }
        />
        <Link href="/progress" className={buttonClass()}>
          Voir ma progression
        </Link>
      </>
    );
  }
  return (
    <>
      <PageHeader
        title="Quel est ton niveau ?"
        description="19 questions de vocabulaire, de grammaire et de lecture. Compte environ 8 minutes."
      />
      <ul className="mb-8 max-w-prose list-disc space-y-2 pl-5">
        <li>Les questions deviennent plus faciles ou plus difficiles selon tes réponses.</li>
        <li>Si tu hésites trop, réponds « Je ne sais pas » : le résultat sera plus juste.</li>
        <li>Tu peux t&apos;arrêter et reprendre plus tard, tes réponses sont enregistrées.</li>
      </ul>
      <div className="flex flex-wrap items-start gap-3">
        <StartButton label="Commencer le test" />
        <Link href="/dashboard" className={buttonClass("secondary")}>
          Plus tard
        </Link>
      </div>
    </>
  );
}
