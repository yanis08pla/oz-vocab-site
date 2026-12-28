import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/ui/back-link";
import { buildFlash, buildGaps, buildGuess, buildPairs, buildStories, GAMES, selectPool, type GameSlug, type GameWord } from "@/modules/games/domain";
import { BACK } from "@/modules/games/frame";
import { Game, type GameData } from "@/modules/games/game";
import { getGameWords, newSeed } from "@/modules/games/queries";
import { getAccount } from "@/modules/profile/queries";

type PageProps = { params: Promise<{ game: string }> };

/** Assez de mots pour varier les parties, sans noyer un débutant. */
const POOL_SIZE = 40;

const findGame = async ({ params }: PageProps) => {
  const { game } = await params;
  return GAMES.find(({ slug }) => slug === game);
};

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  return { title: (await findGame(props))?.title };
}

function prepare(game: GameSlug, words: GameWord[], seed: string): GameData {
  const pool = selectPool(words, POOL_SIZE, seed);
  switch (game) {
    case "guess":
      return { game, rounds: buildGuess(words, seed) };
    case "pairs":
      return { game, boards: buildPairs(pool, seed) };
    case "gap":
      return { game, rounds: buildGaps(pool, words, seed) };
    case "flash":
      return { game, rounds: buildFlash(pool, seed) };
    case "story":
      return { game, stories: buildStories(words, seed) };
  }
}

export default async function GamePage(props: PageProps) {
  const game = await findGame(props);
  if (!game) notFound();
  const [words, account, seed] = await Promise.all([getGameWords(), getAccount(), newSeed()]);
  const data = prepare(game.slug, words, seed);
  const isEmpty = "rounds" in data ? data.rounds.length === 0 : "boards" in data && data.boards.length === 0;
  if (isEmpty) {
    return (
      <>
        <BackLink href={BACK.href}>{BACK.label}</BackLink>
        <p className="text-xl">Il n&apos;y a pas encore assez de mots pour ce jeu.</p>
      </>
    );
  }
  return <Game key={seed} data={data} accent={account.accent} user={account.id} />;
}
