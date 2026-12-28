"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { cn } from "@/lib/cn";
import { formatClock } from "@/modules/play/countdown";
import { Petals } from "@/modules/play/petals";
import { recordKey, saveRecord, useRecord } from "@/modules/play/record";
import { GameResult } from "@/modules/play/result";
import { SoundToggle } from "@/modules/play/sound-toggle";
import { playCue } from "@/modules/play/sounds";
import type { GameWord, PairBoard } from "./domain";
import { BACK, GameIntro } from "./frame";

type Finish = { seconds: number; missed: GameWord[]; isRecord: boolean };

export function PairsGame({ boards, user, onReplay }: { boards: PairBoard[]; user: string; onReplay: () => void }) {
  const key = recordKey("paires", user);
  const record = useRecord(key);
  const [isRunning, setIsRunning] = useState(false);
  const [finish, setFinish] = useState<Finish | null>(null);
  const total = boards.reduce((sum, { words }) => sum + words.length, 0);

  if (finish) {
    const missed = new Set(finish.missed.map(({ word_id }) => word_id)).size;
    return (
      <GameResult
        title={`${total} paires en ${formatClock(finish.seconds)} !`}
        description={
          finish.isRecord ? "Tu bats ton record." : missed === 0 ? "Sans une seule erreur." : `Ton record : ${formatClock(record ?? finish.seconds)}.`
        }
        right={total - missed}
        total={total}
        missed={finish.missed}
        onReplay={onReplay}
        back={BACK}
      />
    );
  }
  if (!isRunning) {
    return (
      <GameIntro
        title="Les paires"
        record={record === null ? null : `Ton record : ${formatClock(record)}.`}
        onStart={() => setIsRunning(true)}
      >
        <p>
          Touche un mot anglais, puis sa traduction. Il y a {boards.length} tableaux de 5 mots, et le chrono tourne.
        </p>
      </GameIntro>
    );
  }
  return (
    <Boards
      boards={boards}
      onFinish={(seconds, missed) => {
        playCue("finish");
        setFinish({ seconds, missed, isRecord: saveRecord(key, seconds, "lowest") });
      }}
    />
  );
}

type Side = "en" | "fr";
type Pick = { side: Side; id: string };

function Boards({ boards, onFinish }: { boards: PairBoard[]; onFinish: (seconds: number, missed: GameWord[]) => void }) {
  const [start] = useState(() => Date.now());
  const [seconds, setSeconds] = useState(0);
  const [index, setIndex] = useState(0);
  const [found, setFound] = useState<string[]>([]);
  const [picked, setPicked] = useState<Pick | null>(null);
  const [wrong, setWrong] = useState<Pick[]>([]);
  const [missed, setMissed] = useState<GameWord[]>([]);
  const { words, right } = boards[index];
  const isCleared = found.length === words.length;

  const isOver = isCleared && index + 1 === boards.length;
  useEffect(() => {
    if (isOver) return;
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 200);
    return () => clearInterval(timer);
  }, [start, isOver]);

  const next = useEffectEvent(() => {
    if (isOver) {
      onFinish(Math.max(1, seconds), missed);
      return;
    }
    setIndex(index + 1);
    setFound([]);
  });
  useEffect(() => {
    if (!isCleared) return;
    const timer = setTimeout(next, 600);
    return () => clearTimeout(timer);
  }, [isCleared]);

  useEffect(() => {
    if (wrong.length === 0) return;
    const timer = setTimeout(() => setWrong([]), 600);
    return () => clearTimeout(timer);
  }, [wrong]);

  const choose = (choice: Pick) => {
    if (found.includes(choice.id)) return;
    setWrong([]);
    if (!picked || picked.side === choice.side) {
      setPicked(picked?.id === choice.id ? null : choice);
      return;
    }
    setPicked(null);
    if (picked.id !== choice.id) {
      playCue("wrong");
      setWrong([picked, choice]);
      const word = words.find(({ word_id }) => word_id === (choice.side === "en" ? choice : picked).id)!;
      setMissed([...missed, word]);
      return;
    }
    const all = [...found, choice.id];
    playCue("right", all.length);
    setFound(all);
  };

  const tile = (side: Side, word: GameWord) => {
    const matches = (pick: Pick | null) => pick?.side === side && pick.id === word.word_id;
    const isFound = found.includes(word.word_id);
    const isPicked = matches(picked);
    const isWrong = wrong.some(matches);
    return (
      <button
        key={word.word_id}
        type="button"
        lang={side}
        aria-pressed={isPicked}
        aria-disabled={isFound}
        onClick={() => choose({ side, id: word.word_id })}
        className={cn(
          "relative min-h-16 w-full rounded-xl border px-3 py-2 text-lg leading-tight wrap-break-word transition-colors",
          isFound && "pop border-line bg-primary-soft text-muted",
          isPicked && "border-primary bg-primary font-semibold text-on-primary",
          isWrong && "shake border-danger bg-danger-soft text-danger",
          !isFound && !isPicked && !isWrong && "border-line-strong bg-surface hover:bg-sunken",
        )}
      >
        {side === "en" ? word.lemma : word.translation}
        {isFound && side === "fr" && found.at(-1) === word.word_id && <Petals kind="burst" />}
      </button>
    );
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center justify-between gap-4">
        <p role="timer" className="font-display text-4xl font-bold tabular-nums">
          {formatClock(seconds)}
        </p>
        <div className="flex items-center gap-2">
          <p className="text-lg font-semibold">
            Tableau {index + 1} sur {boards.length}
          </p>
          <SoundToggle />
        </div>
      </div>
      <h1 className="mt-4 mb-4 text-lg font-semibold text-muted">Relie chaque mot à sa traduction.</h1>
      <div key={index} className="grid grid-cols-2 gap-3 sm:gap-6">
        <div role="group" aria-label="Mots anglais" className="grid auto-rows-fr gap-3">
          {words.map((word) => tile("en", word))}
        </div>
        <div role="group" aria-label="Traductions" className="grid auto-rows-fr gap-3">
          {right.map((word) => tile("fr", word))}
        </div>
      </div>
      <p role="status" className="sr-only">
        {wrong.length > 0 ? "Ces deux mots ne vont pas ensemble." : `${found.length} paires trouvées sur ${words.length}.`}
      </p>
    </div>
  );
}
