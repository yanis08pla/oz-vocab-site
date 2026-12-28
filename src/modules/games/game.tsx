"use client";

import { useRouter } from "next/navigation";
import type { Accent } from "@/modules/vocabulary/domain";
import type { FlashRound, GapRound, GuessRound, PairBoard, Story } from "./domain";
import { FlashGame } from "./flash-game";
import { GapGame } from "./gap-game";
import { GuessGame } from "./guess-game";
import { PairsGame } from "./pairs-game";
import { StoryGame } from "./story-game";

export type GameData =
  | { game: "guess"; rounds: GuessRound[] }
  | { game: "pairs"; boards: PairBoard[] }
  | { game: "gap"; rounds: GapRound[] }
  | { game: "flash"; rounds: FlashRound[] }
  | { game: "story"; stories: Story[] };

export function Game({ data, accent, user }: { data: GameData; accent: Accent; user: string }) {
  const router = useRouter();
  // Le serveur prépare une autre partie, et la page repart de zéro avec elle.
  const replay = () => router.refresh();
  switch (data.game) {
    case "guess":
      return <GuessGame rounds={data.rounds} accent={accent} onReplay={replay} />;
    case "pairs":
      return <PairsGame boards={data.boards} user={user} onReplay={replay} />;
    case "gap":
      return <GapGame rounds={data.rounds} accent={accent} onReplay={replay} />;
    case "flash":
      return <FlashGame rounds={data.rounds} user={user} onReplay={replay} />;
    case "story":
      return <StoryGame stories={data.stories} accent={accent} />;
  }
}
