"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/cn";
import { MimosaBranch } from "@/modules/play/mimosa-branch";
import { Petals } from "@/modules/play/petals";
import { SoundToggle } from "@/modules/play/sound-toggle";
import { playCue } from "@/modules/play/sounds";
import { CHALLENGE_SECONDS, formatClock, rightChoice, type Question } from "./domain";
import { saveScore, useScores } from "./scores";

type Result = { question: Question; isRight: boolean };
type RunnerProps = { user: string; today: string; questions: Question[] };

export function ChallengeRunner({ user, today, questions }: RunnerProps) {
  const scores = useScores(user);
  const [phase, setPhase] = useState<"ready" | "running" | "done">("ready");
  const [results, setResults] = useState<Result[]>([]);
  const [isRecord, setIsRecord] = useState(false);

  const finish = (all: Result[]) => {
    setResults(all);
    setIsRecord(saveScore(user, today, all.filter(({ isRight }) => isRight).length));
    setPhase("done");
    playCue("finish");
  };

  if (phase === "running") return <Game questions={questions} onFinish={finish} />;
  if (phase === "done") {
    return <Score results={results} isRecord={isRecord} onReplay={() => setPhase("running")} />;
  }
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-4xl font-bold tracking-tight">Défi du jour</h1>
      <p className="text-xl">
        Tu as 2 minutes. Trouve le plus de traductions possible, dans les deux sens. Il n&apos;y a rien à
        écouter : tu peux jouer sans le son.
      </p>
      {scores && (
        <p className="text-muted">
          {scores.day === today && `Ton score aujourd'hui : ${scores.best}. `}
          Ton record : {scores.record}.
        </p>
      )}
      <div className="flex items-center gap-3">
        <Button onClick={() => setPhase("running")} className="min-h-14 px-8 text-lg">
          C&apos;est parti
        </Button>
        <SoundToggle isLabelled />
      </div>
      <p className="max-w-prose text-muted">
        Le défi est un jeu : il ne change pas tes dates de révision. Tes scores sont gardés sur cet appareil.
      </p>
    </div>
  );
}

function Game({ questions, onFinish }: { questions: Question[]; onFinish: (results: Result[]) => void }) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [left, setLeft] = useState(CHALLENGE_SECONDS);
  const heading = useRef<HTMLHeadingElement>(null);
  const question = questions[index];
  const right = rightChoice(question);
  const score = results.filter(({ isRight }) => isRight).length;
  const streak = results.length - 1 - results.findLastIndex(({ isRight }) => !isRight);

  const stop = useEffectEvent(() => onFinish(results));
  useEffect(() => {
    const end = Date.now() + CHALLENGE_SECONDS * 1000;
    // L'heure de fin est fixe : le chrono reste juste même si l'onglet passe en arrière-plan.
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(seconds);
      if (seconds === 0) {
        clearInterval(timer);
        stop();
      }
    }, 200);
    return () => clearInterval(timer);
  }, []);

  const advance = useEffectEvent(() => {
    if (index + 1 >= questions.length) {
      onFinish(results);
      return;
    }
    setIndex(index + 1);
    setPicked(null);
  });
  useEffect(() => {
    if (picked === null) return;
    // Après une erreur, on laisse le temps de lire la bonne réponse.
    const timer = setTimeout(advance, picked === right ? 450 : 1600);
    return () => clearTimeout(timer);
  }, [picked, right]);

  useEffect(() => heading.current?.focus({ preventScroll: true }), [index]);

  const choose = (choice: string) => {
    if (picked !== null) return;
    const isRight = choice === right;
    setPicked(choice);
    setResults([...results, { question, isRight }]);
    playCue(isRight ? "right" : "wrong", streak + 1);
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center justify-between gap-4">
        <p
          role="timer"
          className={cn("font-display text-4xl font-bold tabular-nums", left <= 10 && "text-danger")}
        >
          {formatClock(left)}
        </p>
        <div className="flex items-center gap-2">
          <p className="text-lg font-semibold tabular-nums">Score : {score}</p>
          <SoundToggle />
        </div>
      </div>
      <progress
        aria-label="Temps restant"
        max={CHALLENGE_SECONDS}
        value={left}
        className="mt-2 block h-2 w-full appearance-none overflow-hidden rounded-full bg-sunken [&::-moz-progress-bar]:bg-accent [&::-webkit-progress-bar]:bg-sunken [&::-webkit-progress-value]:bg-accent"
      />
      <p className="mt-3 min-h-7 font-semibold text-primary">{streak >= 3 && `${streak} d'affilée !`}</p>
      <h1
        ref={heading}
        tabIndex={-1}
        lang={question.from}
        className="flex min-h-28 items-center font-display text-4xl font-bold wrap-break-word outline-none"
      >
        {question.from === "en" ? question.lemma : question.translation}
      </h1>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {question.choices.map((choice) => (
          <button
            key={`${index}-${choice}`}
            type="button"
            lang={question.from === "en" ? "fr" : "en"}
            aria-disabled={picked !== null}
            onClick={() => choose(choice)}
            className={cn(
              "relative min-h-16 rounded-xl border px-4 py-3 text-left text-lg wrap-break-word transition-colors",
              picked === null && "border-line-strong bg-surface hover:bg-sunken",
              picked !== null && choice === right && "pop border-primary bg-primary font-semibold text-on-primary",
              picked === choice && choice !== right && "border-danger bg-danger-soft text-danger",
              picked !== null && choice !== right && picked !== choice && "border-line bg-surface text-muted",
            )}
          >
            {choice}
            {picked === choice && choice === right && <Petals kind="burst" />}
          </button>
        ))}
      </div>
      <p role="status" className="sr-only">
        {picked !== null && (picked === right ? "Juste." : `Non, c'était : ${right}.`)}
      </p>
    </div>
  );
}

function Score({ results, isRecord, onReplay }: { results: Result[]; isRecord: boolean; onReplay: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);
  const score = results.filter(({ isRight }) => isRight).length;
  const missed = [
    ...new Map(results.filter(({ isRight }) => !isRight).map(({ question }) => [question.wordId, question])).values(),
  ];
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {score > 0 && <Petals kind="rain" />}
      <div>
        <h1 ref={heading} tabIndex={-1} className="text-4xl font-bold tracking-tight outline-none">
          {score === 0 ? "Temps écoulé" : `${score} ${score > 1 ? "bonnes réponses" : "bonne réponse"} !`}
        </h1>
        <p className="mt-2 text-xl text-muted">
          {isRecord
            ? "Tu bats ton record."
            : results.length === 0
              ? "Tu n'as pas encore répondu. Réessaie quand tu veux."
              : `Sur ${results.length} ${results.length > 1 ? "questions" : "question"}, en 2 minutes.`}
        </p>
      </div>
      <MimosaBranch open={score} total={results.length} />
      <div className="flex flex-wrap gap-3">
        <Button onClick={onReplay}>Rejouer</Button>
        <Link href="/dashboard" className={buttonClass("secondary")}>
          Retour à l&apos;accueil
        </Link>
      </div>
      {missed.length > 0 && (
        <Panel title="Mots à revoir">
          <ul className="divide-y divide-line">
            {missed.map(({ wordId, lemma, translation }) => (
              <li key={wordId}>
                <Link
                  href={`/vocabulary/${wordId}`}
                  className="flex min-h-12 flex-wrap items-center gap-x-3 py-2 hover:underline"
                >
                  <span lang="en" className="font-semibold">
                    {lemma}
                  </span>
                  <span className="text-muted">{translation}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
