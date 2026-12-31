import { CEFR_LEVELS, type CefrLevel } from "@/modules/dashboard/domain";
import { HIGHEST_TESTED_LEVEL, middleLevel, type PlacementTest } from "@/modules/placement/domain";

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

/**
 * Mots anglais à connaître en tout pour chaque niveau : bornes basses de Milton et Alexiou (2009).
 * La liste officielle de Cambridge pour l'examen A2 Key en compte 1 599.
 */
const VOCABULARY_SIZE: Record<CefrLevel, number> = { A1: 0, A2: 1500, B1: 2750, B2: 3250, C1: 3750, C2: 4500 };

/** Mots à apprendre entre le niveau actuel et celui visé. */
export const wordsNeeded = (target: CefrLevel) => VOCABULARY_SIZE[target] - VOCABULARY_SIZE[CEFR_LEVELS[rank(target) - 1]];

/** Questions de compréhension à réussir par niveau, en lecture et en écoute. Notre choix : aucun nombre officiel n'existe. */
export const COMPREHENSION_NEEDED = 40;

/** Exercices de grammaire à réussir : 9 sur 10. */
export const grammarNeeded = (total: number) => Math.ceil((total * 9) / 10);

export const PARTS = {
  words: "Vocabulaire",
  reading: "Compréhension écrite",
  listening: "Compréhension orale",
  grammar: "Grammaire",
} as const;

export type Part = {
  name: keyof typeof PARTS;
  done: number;
  needed: number;
  /** Ce que l'application propose aujourd'hui. En dessous de « needed », la partie ne peut pas encore être remplie. */
  available: number;
};

const share = ({ done, needed }: Part) => (needed === 0 ? 1 : Math.min(1, done / needed));

/** Au dixième inférieur : 100 n'apparaît que si tout est vraiment rempli. */
const toPercent = (value: number) => Math.floor(value * 1000 + 1e-6) / 10;
export const partPercent = (part: Part) => toPercent(share(part));

export const formatPercent = (percent: number) => `${percent.toLocaleString("fr-FR")}\u00a0%`;

/**
 * Remplissage de la barre, de 0 à 100. Chaque partie compte autant et s'arrête à son exigence :
 * être très fort dans l'une ne remplace pas une autre.
 * « isRetrying » : tout est appris, il ne manque que des bonnes réponses depuis le test raté.
 */
export function fillBar(parts: readonly Part[], rightSinceFailure: number | null) {
  const learned = toPercent(parts.reduce((sum, part) => sum + share(part), 0) / parts.length);
  const ceiling = rightSinceFailure === null ? 100 : RETRY_START + rightSinceFailure;
  return { percent: Math.min(learned, ceiling, 100), isRetrying: learned === 100 && ceiling < 100 };
}

/** Avance d'une démonstration, en pourcentage de chaque exigence. */
export const advance = (part: Part, points: number): Part => ({
  ...part,
  done: part.done + Math.floor((part.needed * points) / 100),
});
