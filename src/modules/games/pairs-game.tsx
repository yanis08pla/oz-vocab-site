"use client";

import { useEffect, useState } from "react";
import { formatClock } from "@/modules/play/countdown";
import { recordKey, saveRecord, useRecord } from "@/modules/play/record";
import { GameResult } from "@/modules/play/result";
import { SoundToggle } from "@/modules/play/sound-toggle";
import { playCue } from "@/modules/play/sounds";
import type { GameWord, PairBoard } from "./domain";
import { BACK, GameIntro } from "./frame";
import { PairsBoard } from "./pairs-board";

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

type BoardsProps = { boards: PairBoard[]; onFinish: (seconds: number, missed: GameWord[]) => void };

function Boards({ boards, onFinish }: BoardsProps) {
  const [start] = useState(() => Date.now());
  const [seconds, setSeconds] = useState(0);
  const [index, setIndex] = useState(0);
  const [missed, setMissed] = useState<GameWord[]>([]);
  useEffect(() => {
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 200);
    return () => clearInterval(timer);
  }, [start]);

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex items-center justify-between gap-4">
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
      <PairsBoard
        key={index}
        board={boards[index]}
        onCleared={(wrong) => {
          const all = [...missed, ...wrong];
          setMissed(all);
          if (index + 1 === boards.length) onFinish(Math.max(1, seconds), all);
          else setIndex(index + 1);
        }}
      />
    </div>
  );
}
