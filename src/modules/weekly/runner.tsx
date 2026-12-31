"use client";

import { Check, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { formatPercent } from "@/modules/level/domain";
import { useLimits } from "@/modules/limits/use-limits";
import { skillLabel } from "@/modules/placement/domain";
import { optionClass } from "@/modules/placement/option-class";
import { Petals } from "@/modules/play/petals";
import { playCue } from "@/modules/play/sounds";
import type { Accent } from "@/modules/vocabulary/domain";
import { ListenPrompt } from "@/modules/vocabulary/listen";
import { finishWeekly, type WeeklyAnswers, type WeeklyResult } from "./actions";
import type { WeeklyQuestion } from "./domain";

type Given = WeeklyAnswers["answers"][number];

/** Le petit test : comme le test de niveau, la correction ne vient qu'à la fin. */
export function WeeklyRunner({ questions: prepared, accent, user }: { questions: WeeklyQuestion[]; accent: Accent; user: string }) {
  // La page se recharge après l'envoi : on garde les questions posées pour montrer la correction.
  const [questions] = useState(prepared);
  const { limits, change } = useLimits(user);
  const [given, setGiven] = useState<Given[]>([]);
  const [choice, setChoice] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [result, setResult] = useState<WeeklyResult | null>(null);
  const series = useRef<string>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (given.length === 0) return;
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [given.length, result?.status]);

  const send = async (answers: Given[]) => {
    setIsSending(true);
    series.current ??= crypto.randomUUID();
    const outcome = await finishWeekly({ series: series.current, answers }).catch(() => ({ status: "failed" as const }));
    setIsSending(false);
    setResult(outcome);
    if (outcome.status === "done") playCue("finish");
  };

  if (result?.status === "closed" || questions.length === 0) {
    return (
      <>
        <PageHeader title="Ce petit test est déjà fait" description="Le prochain arrive le week-end prochain." />
        <Link href="/progress" className={buttonClass()}>
          Voir ma progression
        </Link>
      </>
    );
  }
  if (result?.status === "done") return <Report questions={questions} given={given} result={result} />;

  const question = questions[given.length];
  if (!question) {
    return (
      <div className="space-y-4">
        <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold outline-none">
          {isSending ? "Correction en cours…" : "Tes réponses ne sont pas encore envoyées"}
        </h1>
        {!isSending && (
          <>
            <Notice tone="error">L&apos;envoi a échoué. Vérifie ta connexion : tes réponses sont gardées sur cette page.</Notice>
            <Button onClick={() => send(given)}>Renvoyer</Button>
          </>
        )}
      </div>
    );
  }

  const isRead = question.skill === "listening" && limits.cannotListen;
  const skill = isRead ? "reading" : question.skill;
  const submit = () => {
    if (choice === null) return;
    const answer: Given = {
      id: question.id,
      skill,
      choice: choice === UNKNOWN ? null : choice,
      operation: crypto.randomUUID(),
    };
    const answers = [...given, answer];
    setGiven(answers);
    setChoice(null);
    if (answers.length === questions.length) void send(answers);
  };
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="flex justify-between gap-4 text-muted">
        <span>{skillLabel(skill)}</span>
        <span className="tabular-nums">
          Question {given.length + 1} sur {questions.length}
        </span>
      </div>
      <progress
        aria-label="Avancement du test"
        max={questions.length}
        value={given.length}
        className="mt-2 block h-2 w-full appearance-none overflow-hidden rounded-full bg-sunken [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-sunken [&::-webkit-progress-value]:bg-primary"
      />
      <h1 ref={heading} tabIndex={-1} className="mt-8 text-lg font-semibold outline-none">
        {isRead ? "Lis la phrase. Que veut-elle dire ?" : question.instruction}
      </h1>
      {question.text !== null && (
        <div className="mt-4">
          {skill === "listening" ? (
            <ListenPrompt
              key={question.id}
              text={question.text}
              accent={accent}
              canSlowDown
              onCannotListen={() => change({ cannotListen: true })}
            />
          ) : (
            <p lang="en" className="rounded-2xl border border-line bg-surface p-5 text-2xl leading-snug font-semibold">
              {question.text}
            </p>
          )}
        </div>
      )}
      <fieldset className="mt-4">
        <legend className={question.question ? "text-2xl leading-snug font-semibold" : "sr-only"}>
          {question.question ?? "Réponses"}
        </legend>
        <div className="mt-5 grid gap-2">
          {[...question.options, UNKNOWN].map((option) => (
            <label key={option} className={option === UNKNOWN ? `${optionClass} text-muted has-checked:text-ink` : optionClass}>
              <input
                type="radio"
                name="choice"
                className="sr-only"
                checked={choice === option}
                onChange={() => setChoice(option)}
              />
              {option}
            </label>
          ))}
        </div>
      </fieldset>
      <Button type="submit" disabled={choice === null} className="mt-6 w-full sm:w-auto">
        Valider
      </Button>
    </form>
  );
}

const UNKNOWN = "Je ne sais pas";

type ReportProps = { questions: WeeklyQuestion[]; given: Given[]; result: Extract<WeeklyResult, { status: "done" }> };

function Report({ questions, given, result: { corrections, next, percent } }: ReportProps) {
  const right = corrections.filter(({ isRight }) => isRight).length;
  return (
    <>
      {right * 2 >= corrections.length && <Petals kind="rain" />}
      <PageHeader
        title={`${right} ${right > 1 ? "bonnes réponses" : "bonne réponse"} sur ${corrections.length}`}
        description="Tes réponses comptent dans l'estimation de ton niveau. Ce petit test ne fait ni monter ni descendre de niveau à lui seul."
      />
      <div className="space-y-6">
        {next && (
          <Panel title={`Ta barre vers ${next} : ${formatPercent(percent)}`}>
            <Link href="/progress" className={buttonClass()}>
              Voir ma progression
            </Link>
          </Panel>
        )}
        <Panel title="La correction">
          <ol className="space-y-5">
            {corrections.map(({ skill, isRight, expected }, place) => {
              const { id, text, question } = questions[place];
              const choice = given[place].choice;
              return (
                <li key={id} className="flex gap-3">
                  {isRight ? (
                    <Check aria-label="Juste" className="mt-1 size-5 shrink-0 text-primary" />
                  ) : (
                    <X aria-label="Faux" className="mt-1 size-5 shrink-0 text-muted" />
                  )}
                  <div className="min-w-0">
                    <p className="text-base text-muted">{skillLabel(skill)}</p>
                    <p lang={text ? "en" : undefined} className="font-semibold wrap-break-word">
                      {text ?? question}
                    </p>
                    <p>{expected}</p>
                    {!isRight && <p className="text-base text-muted">Ta réponse : {choice ?? "je ne sais pas"}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        </Panel>
      </div>
    </>
  );
}
