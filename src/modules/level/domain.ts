import { CEFR_LEVELS, type CefrLevel } from "@/modules/dashboard/domain";
import { HIGHEST_TESTED_LEVEL, middleLevel, type PlacementTest } from "@/modules/placement/domain";
import { estimateSkill, type Answer, type SkillEstimate } from "./estimate";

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

export type JudgedSkill = "vocabulary" | "reading" | "listening" | "grammar";
export type Part = SkillEstimate & { skill: JudgedSkill };
export type Evidence = Record<JudgedSkill, Answer[]>;

/**
 * Réponses d'un test de niveau. La base ne donne pas le niveau de chaque question, seulement le bilan :
 * les bonnes réponses comptent au niveau trouvé, les autres au-dessus.
 */
export function testAnswers({ completedAt, results }: PlacementTest, skill: JudgedSkill): Answer[] {
  const result = results.find((item) => item.skill === skill);
  if (!result) return [];
  const level = rank(result.level) + 1;
  return Array.from({ length: result.answered }, (_, place) => {
    const isRight = place < result.correct;
    return {
      item: `test-${completedAt}-${place}`,
      at: Date.parse(completedAt),
      level: isRight || result.correct === 0 ? level : level + 1,
      isRight,
      guess: 0.15,
      weight: 1,
    };
  });
}

/** Après un test raté, on attend ce nombre de nouvelles réponses avant de le proposer encore. */
const FRESH_ANSWERS = 15;
const WAITING_LIMIT = 90;

/**
 * La barre est la moyenne des compétences, et le test s'ouvre quand toutes atteignent le niveau :
 * être très fort dans l'une ne remplace pas une autre.
 */
export function judge(evidence: Partial<Evidence>, target: CefrLevel, failedAt: string | null) {
  const parts = Object.entries(evidence).map(
    ([skill, answers]): Part => ({ skill: skill as JudgedSkill, ...estimateSkill(answers, rank(target) + 1) }),
  );
  const since = failedAt ? Date.parse(failedAt) : null;
  const fresh = Object.values(evidence).flat().filter(({ at }) => since !== null && at > since).length;
  const isRejudging = since !== null && fresh < FRESH_ANSWERS;
  const isReady = parts.every(({ progress }) => progress === 1);
  const average = Math.floor((parts.reduce((sum, { progress }) => sum + progress, 0) / parts.length) * 100);
  return {
    parts,
    percent: isReady && !isRejudging ? 100 : Math.min(average, isRejudging ? WAITING_LIMIT : 99),
    isRejudging,
    isFull: isReady && !isRejudging,
  };
}

/** Ce que l'estimation permet de dire, sans compter d'exercices. */
export function describePart({ progress, isJudged }: SkillEstimate, target: CefrLevel) {
  if (progress === 1) return `Niveau ${target} atteint`;
  if (!isJudged) return "Pas encore assez de réponses pour juger";
  return progress >= 0.6 ? "Tu t'en approches" : "À construire";
}

export const formatPercent = (percent: number) => `${percent.toLocaleString("fr-FR")}\u00a0%`;
