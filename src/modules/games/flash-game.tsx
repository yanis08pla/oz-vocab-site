"use client";

import { Check, X } from "lucide-react";
import { useEffect, useEffectEvent, useState, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { Countdown } from "@/modules/play/countdown";
import { recordKey, saveRecord, useRecord } from "@/modules/play/record";
import { GameResult } from "@/modules/play/result";
import { playCue } from "@/modules/play/sounds";
import { useCountdown } from "@/modules/play/use-countdown";
import type { FlashRound } from "./domain";
import { BACK, GameIntro } from "./frame";

const FLASH_SECONDS = 60;
/** Distance à partir de laquelle un glissement compte comme une réponse, en pixels. */
const SWIPE_DISTANCE = 80;

type Result = { round: FlashRound; isRight: boolean };

export function FlashGame({ rounds, user, onReplay }: { rounds: FlashRound[]; user: string; onReplay: () => void }) {
  const key = recordKey("eclair", user);
  const record = useRecord(key);
  const [isRunning, setIsRunning] = useState(false);
  const [finish, setFinish] = useState<{ results: Result[]; isRecord: boolean } | null>(null);

  if (finish) {
    const { results, isRecord } = finish;
    const score = results.filter(({ isRight }) => isRight).length;
    return (
      <GameResult
        title={score === 0 ? "Temps écoulé" : `${score} ${score > 1 ? "bonnes réponses" : "bonne réponse"} !`}
        description={
          isRecord
            ? "Tu bats ton record."
            : results.length === 0
              ? "Tu n'as pas encore répondu. Réessaie quand tu veux."
              : `Sur ${results.length} ${results.length > 1 ? "cartes" : "carte"}, en une minute.`
        }
        right={score}
        total={results.length}
        missed={results.filter(({ isRight }) => !isRight).map(({ round }) => round.word)}
        onReplay={onReplay}
        back={BACK}
      />
    );
  }
  if (!isRunning) {
    return (
      <GameIntro title="Vrai ou faux" record={record === null ? null : `Ton record : ${record}.`} onStart={() => setIsRunning(true)}>
        <p>La traduction est-elle juste ? Tu as une minute.</p>
        <p>
          Glisse la carte à droite pour « vrai », à gauche pour « faux ». Les boutons et les flèches du clavier
          marchent aussi.
        </p>
      </GameIntro>
    );
  }
  return (
    <Cards
      rounds={rounds}
      onFinish={(results) => {
        playCue("finish");
        const score = results.filter(({ isRight }) => isRight).length;
        setFinish({ results, isRecord: saveRecord(key, score, "highest") });
      }}
    />
  );
}

function Cards({ rounds, onFinish }: { rounds: FlashRound[]; onFinish: (results: Result[]) => void }) {
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<boolean | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [drag, setDrag] = useState<{ from: number; by: number } | null>(null);
  const left = useCountdown(FLASH_SECONDS, () => onFinish(results));
  const round = rounds[index];
  const isRight = answer === null ? null : answer === round.isTrue;
  const score = results.filter((result) => result.isRight).length;
  const streak = results.length - 1 - results.findLastIndex((result) => !result.isRight);

  const choose = (value: boolean) => {
    if (answer !== null) return;
    const isGood = value === round.isTrue;
    setAnswer(value);
    setDrag(null);
    setResults([...results, { round, isRight: isGood }]);
    playCue(isGood ? "right" : "wrong", streak + 1);
  };

  const advance = useEffectEvent(() => {
    if (index + 1 === rounds.length) onFinish(results);
    else {
      setIndex(index + 1);
      setAnswer(null);
    }
  });
  useEffect(() => {
    if (isRight === null) return;
    // Après une erreur, on laisse le temps de lire la bonne traduction.
    const timer = setTimeout(advance, isRight ? 300 : 1600);
    return () => clearTimeout(timer);
  }, [isRight]);

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.repeat || (event.key !== "ArrowRight" && event.key !== "ArrowLeft")) return;
    event.preventDefault();
    choose(event.key === "ArrowRight");
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  const release = (event: PointerEvent) => {
    if (!drag) return;
    const by = event.clientX - drag.from;
    if (Math.abs(by) >= SWIPE_DISTANCE) choose(by > 0);
    else setDrag(null);
  };
  // Une bonne réponse emporte la carte ; une erreur la laisse au centre, avec la correction.
  const shift = drag ? drag.by : isRight ? (answer ? 1 : -1) * 420 : 0;

  return (
    <div className="mx-auto max-w-2xl">
      <Countdown left={left} duration={FLASH_SECONDS} score={score} />
      <p className="mt-3 min-h-7 font-semibold text-primary">{streak >= 3 && `${streak} d'affilée !`}</p>
      <div className="overflow-x-clip py-4">
        <div
          key={index}
          onPointerDown={(event) => {
            if (answer !== null || event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            setDrag({ from: event.clientX, by: 0 });
          }}
          onPointerMove={(event) => drag && setDrag({ ...drag, by: event.clientX - drag.from })}
          onPointerUp={release}
          onPointerCancel={() => setDrag(null)}
          style={{ transform: `translateX(${shift}px) rotate(${shift / 24}deg)`, opacity: isRight ? 0 : 1 }}
          className={cn(
            "pop relative mx-auto flex min-h-64 max-w-md cursor-grab touch-pan-y flex-col items-center justify-center gap-3 rounded-3xl border-2 bg-surface p-6 text-center select-none",
            !drag && "transition-[transform,opacity] duration-300",
            isRight === false ? "border-danger" : "border-line-strong",
            drag && drag.by >= SWIPE_DISTANCE && "border-primary bg-primary-soft",
            drag && drag.by <= -SWIPE_DISTANCE && "border-danger bg-danger-soft",
          )}
        >
          <h1 lang="en" className="font-display text-4xl font-bold wrap-break-word">
            {round.word.lemma}
          </h1>
          <p className={cn("text-2xl wrap-break-word", isRight === false && !round.isTrue && "text-muted line-through")}>
            {round.shown}
          </p>
          {isRight === false && (
            <p className="text-xl font-semibold text-danger">
              {round.isTrue ? "C'était vrai." : round.word.translation}
            </p>
          )}
        </div>
      </div>
      <div className="mx-auto grid max-w-md grid-cols-2 gap-3">
        <Button variant="secondary" aria-disabled={answer !== null} onClick={() => choose(false)} className="min-h-16 text-lg">
          <X aria-hidden className="size-6 text-danger" />
          Faux
        </Button>
        <Button variant="secondary" aria-disabled={answer !== null} onClick={() => choose(true)} className="min-h-16 text-lg">
          <Check aria-hidden className="size-6 text-primary" />
          Vrai
        </Button>
      </div>
      <p role="status" className="sr-only">
        {isRight === null ? `${round.word.lemma} : ${round.shown} ?` : isRight ? "Juste." : `Non. ${round.word.lemma} : ${round.word.translation}.`}
      </p>
    </div>
  );
}
