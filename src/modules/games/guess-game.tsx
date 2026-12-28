"use client";

import { useEffect, useRef, useState } from "react";
import { playCue } from "@/modules/play/sounds";
import { GameResult, WordLinks } from "@/modules/play/result";
import { GuessWord } from "./guess-word";
import type { Accent } from "@/modules/vocabulary/domain";
import type { GuessRound } from "./domain";
import { BACK, GameFrame } from "./frame";

type GuessGameProps = { rounds: GuessRound[]; accent: Accent; onReplay: () => void };

export function GuessGame({ rounds, accent, onReplay }: GuessGameProps) {
  const [index, setIndex] = useState(0);
  const [guessed, setGuessed] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (index === 0) return;
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [index]);

  if (index === rounds.length) {
    return (
      <GameResult
        title={guessed === 0 ? `${rounds.length} mots découverts` : `${guessed} sur ${rounds.length} devinés !`}
        description="Ouvre la fiche d'un mot pour l'ajouter à ta liste."
        right={guessed}
        total={rounds.length}
        missed={[]}
        replayLabel="D'autres mots"
        onReplay={onReplay}
        back={BACK}
      >
        <WordLinks title="Les mots de la partie" words={rounds.map(({ word }) => word)} />
      </GameResult>
    );
  }
  const { word, choices } = rounds[index];
  return (
    <GameFrame done={index} total={rounds.length}>
      <GuessWord
        key={word.word_id}
        title="Nouveau mot : devine son sens"
        word={word}
        choices={choices}
        accent={accent}
        headingRef={heading}
        onGuess={(isRight) => isRight && setGuessed(guessed + 1)}
        onContinue={() => {
          if (index + 1 === rounds.length) playCue("finish");
          setIndex(index + 1);
        }}
      />
    </GameFrame>
  );
}
