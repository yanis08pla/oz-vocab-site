import { CEFR_LEVELS, type CefrLevel } from "@/modules/dashboard/domain";
import { HIGHEST_TESTED_LEVEL, middleLevel, type PlacementTest } from "@/modules/placement/domain";

/** Part des mots et des exercices à réussir pour remplir la barre : 9 sur 10. */
const isEnough = (total: number) => Math.ceil((total * 9) / 10);
/** Après un test raté, la barre redescend ici, et chaque bonne réponse la remonte d'un point. */
const RETRY_START = 80;

const rank = (level: CefrLevel) => CEFR_LEVELS.indexOf(level);

export type Standing = {
  level: CefrLevel;
  /** Niveau à atteindre, ou null quand le test ne sait pas mesurer plus haut. */
  next: CefrLevel | null;
  /** Fin du dernier test, s'il n'a pas fait monter de niveau. Le tout premier ne peut pas être raté. */
  failedAt: string | null;
};

/** Niveau gardé : le plus haut jamais atteint. Les tests sont donnés du plus ancien au plus récent. */
export function findStanding(tests: readonly PlacementTest[]): Standing | null {
  if (tests.length === 0) return null;
  let level: CefrLevel = middleLevel(tests[0].results);
  let failedAt: string | null = null;
  for (const { results, completedAt } of tests.slice(1)) {
    const reached = middleLevel(results);
    const isHigher = rank(reached) > rank(level);
    if (isHigher) level = reached;
    failedAt = isHigher ? null : completedAt;
  }
  const isHighest = rank(level) >= rank(HIGHEST_TESTED_LEVEL);
  return { level, next: isHighest ? null : CEFR_LEVELS[rank(level) + 1], failedAt };
}

/** Ce qu'il faut apprendre pour atteindre un niveau. A1 est aussi le niveau des grands débutants : A2 comprend donc ses bases. */
export const levelsToLearn = (target: CefrLevel): CefrLevel[] => (target === "A2" ? ["A1", "A2"] : [target]);

export type Count = { done: number; total: number };

/**
 * Remplissage de la barre, de 0 à 100 : les mots et la grammaire comptent chacun pour moitié.
 * « isRetrying » : tout est appris, il ne manque que des bonnes réponses depuis le test raté.
 */
export function fillBar({
  words,
  grammar,
  headStart = 0,
  rightSinceFailure,
}: {
  words: Count;
  grammar: Count;
  /** Avance donnée à une démonstration, en points. */
  headStart?: number;
  /** Bonnes réponses depuis un test raté, ou null si aucun test n'est à repasser. */
  rightSinceFailure: number | null;
}) {
  const shares = [words, grammar]
    .filter(({ total }) => total > 0)
    .map(({ done, total }) => Math.min(1, done / isEnough(total)));
  if (shares.length === 0) return { percent: 0, isRetrying: false };
  const learned = headStart + Math.floor((100 * shares.reduce((sum, share) => sum + share, 0)) / shares.length + 1e-9);
  const ceiling = rightSinceFailure === null ? 100 : RETRY_START + rightSinceFailure;
  return { percent: Math.min(100, learned, ceiling), isRetrying: learned >= 100 && ceiling < 100 };
}
