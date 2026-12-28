"use client";

import { Languages } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { ChoiceButton } from "@/components/ui/choice-button";
import { cn } from "@/lib/cn";
import { GameResult, WordLinks } from "@/modules/play/result";
import { playCue } from "@/modules/play/sounds";
import type { Accent } from "@/modules/vocabulary/domain";
import { ListenButton } from "@/modules/vocabulary/listen";
import type { Story } from "./domain";
import { BACK, GameFrame } from "./frame";

export function StoryGame({ stories, accent }: { stories: Story[]; accent: Accent }) {
  const [story, setStory] = useState<Story | null>(null);
  if (story) return <Reader key={story.slug} story={story} accent={accent} onLeave={() => setStory(null)} />;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <BackLink href={BACK.href}>{BACK.label}</BackLink>
        <h1 className="text-4xl font-bold tracking-tight">La mini-histoire</h1>
        <p className="mt-2 text-xl text-muted">
          Un dialogue d&apos;une minute, puis trois questions. Tu peux le lire sans le son.
        </p>
      </div>
      <ul className="grid gap-3">
        {stories.map((item) => {
          const known = item.words.filter(({ isFollowed }) => isFollowed).length;
          return (
            <li key={item.slug}>
              <ChoiceButton onClick={() => setStory(item)} className="w-full p-5">
                <span className="block font-display text-2xl font-bold">{item.title}</span>
                {known > 0 && (
                  <span className="block text-base text-muted">
                    Avec {known} {known > 1 ? "mots" : "mot"} de ta liste
                  </span>
                )}
              </ChoiceButton>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Reader({ story, accent, onLeave }: { story: Story; accent: Accent; onLeave: () => void }) {
  const [shown, setShown] = useState(1);
  /** Mauvaises réponses déjà essayées, question par question. */
  const [tries, setTries] = useState<Record<number, string[]>>({});
  const [solved, setSolved] = useState<number[]>([]);
  const [isOver, setIsOver] = useState(false);
  const [isTranslated, setIsTranslated] = useState(false);
  const last = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (shown === 1) return;
    last.current?.scrollIntoView({ block: "center" });
    last.current?.focus({ preventScroll: true });
  }, [shown]);

  const { steps, words } = story;
  if (isOver) {
    const right = solved.filter((place) => !tries[place]).length;
    return (
      <GameResult
        title="Histoire terminée !"
        description={`${right} ${right > 1 ? "bonnes réponses" : "bonne réponse"} du premier coup, sur ${solved.length}.`}
        right={right}
        total={solved.length}
        missed={[]}
        replayLabel="Une autre histoire"
        onReplay={onLeave}
        back={BACK}
      >
        <WordLinks title="Les mots de l'histoire" words={words} />
      </GameResult>
    );
  }

  const current = steps[shown - 1];
  const isWaiting = "ask" in current && !solved.includes(shown - 1);
  const [first] = steps.flatMap((step) => ("who" in step ? [step.who] : []));
  const answer = (place: number, choice: string, right: string) => {
    if (choice === right) {
      playCue("right", solved.length + 1);
      setSolved([...solved, place]);
    } else {
      playCue("wrong");
      setTries({ ...tries, [place]: [...(tries[place] ?? []), choice] });
    }
  };

  return (
    <GameFrame done={shown - 1} total={steps.length}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">{story.title}</h1>
        <Button variant="secondary" aria-pressed={isTranslated} onClick={() => setIsTranslated(!isTranslated)}>
          <Languages aria-hidden className="size-5" />
          {isTranslated ? "Cacher le français" : "Voir le français"}
        </Button>
      </div>
      <ol className="mt-6 space-y-4">
        {steps.slice(0, shown).map((step, place) => (
          <li key={place} ref={place === shown - 1 ? last : null} tabIndex={-1} className="outline-none">
            {"who" in step ? (
              <div className={cn("flex", step.who !== first && "justify-end")}>
                <div
                  className={cn(
                    "max-w-[88%] rounded-2xl border border-line px-4 py-3",
                    step.who === first ? "rounded-bl-sm bg-surface" : "rounded-br-sm bg-primary-soft",
                  )}
                >
                  <p className="font-semibold text-primary">{step.who}</p>
                  <div className="flex flex-wrap items-center gap-1">
                    <p lang="en" className="min-w-0 flex-1 text-xl">
                      {step.en}
                    </p>
                    <ListenButton text={step.en} accent={accent} />
                  </div>
                  {isTranslated && <p className="text-muted">{step.fr}</p>}
                </div>
              </div>
            ) : (
              <fieldset className="space-y-3 rounded-2xl border-2 border-accent p-4">
                <legend className="px-2 text-lg font-semibold">{step.ask}</legend>
                <div className="grid gap-2">
                  {step.answers.map((choice) => {
                    const isSolved = solved.includes(place);
                    const isWrong = tries[place]?.includes(choice);
                    return (
                      <ChoiceButton
                        key={choice}
                        disabled={isSolved || isWrong}
                        onClick={() => answer(place, choice, step.right)}
                        className={cn(
                          isWrong && "border-danger bg-danger-soft text-danger",
                          isSolved && choice === step.right && "pop border-primary bg-primary font-semibold text-on-primary",
                        )}
                      >
                        {choice}
                      </ChoiceButton>
                    );
                  })}
                </div>
                <p role="status" className="empty:hidden">
                  {solved.includes(place) ? "C'est juste !" : tries[place] ? "Pas tout à fait. Relis le dialogue et réessaie." : ""}
                </p>
              </fieldset>
            )}
          </li>
        ))}
      </ol>
      {!isWaiting && (
        <Button
          className="mt-6 w-full sm:w-auto"
          onClick={() => {
            if (shown < steps.length) setShown(shown + 1);
            else {
              playCue("finish");
              setIsOver(true);
            }
          }}
        >
          Continuer
        </Button>
      )}
    </GameFrame>
  );
}
