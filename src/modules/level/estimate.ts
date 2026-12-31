/**
 * Niveau estimé en continu pour une compétence, à partir des réponses enregistrées.
 *
 * Même modèle que le test de niveau : on calcule, pour chaque niveau possible, la probabilité d'obtenir ces
 * réponses. Réussir une question difficile pèse donc plus que réussir une question facile, et une bonne réponse
 * au hasard est prévue. La barre suit la borne prudente de l'estimation : elle monte quand le niveau monte,
 * mais aussi quand le doute diminue, si bien que quelques réponses chanceuses ne suffisent pas.
 */

export type Answer = {
  /** Question ou mot : seule la dernière réponse à chacun compte. */
  item: string;
  /** Instant de la réponse, en millisecondes. */
  at: number;
  /** Niveau de la question : 1 pour A1, 2 pour A2… */
  level: number;
  isRight: boolean;
  /** Chance de réussir sans savoir. */
  guess: number;
  /** De 0 à 1 : un mot vu une minute plus tôt renseigne moins qu'une question jamais vue. */
  weight: number;
};

export type SkillEstimate = {
  /** Avancement vers le niveau visé, de 0 à 1. */
  progress: number;
  /** Vrai quand il y a assez de réponses récentes, dont assez au niveau visé, pour se prononcer. */
  isJudged: boolean;
};

/** Les réponses anciennes s'effacent peu à peu : la moitié du poids après 40 réponses plus récentes. */
const HALF_LIFE = 40;
/** On conclut quand il y a 9 chances sur 10 que le niveau soit atteint. */
const DOUBT = 0.1;
/** Frontière entre deux niveaux, un peu au-dessus du milieu. */
const BORDER = 0.4;
/** Réponses pleines nécessaires pour se prononcer, en tout et au niveau visé. */
const ENOUGH = 10;
const ENOUGH_AT_LEVEL = 5;
/** Sans conclusion possible, la barre s'arrête avant la fin. */
const UNSURE_LIMIT = 0.9;

const STEP = 0.05;
const ABILITIES = Array.from({ length: Math.round(6 / STEP) + 1 }, (_, place) => place * STEP);

export const successChance = (ability: number, level: number, guess: number) =>
  guess + (1 - guess) / (1 + Math.exp(-2 * (ability - level + 0.5)));

export function estimateSkill(answers: readonly Answer[], target: number): SkillEstimate {
  const latest = new Map<string, Answer>();
  for (const answer of answers) {
    const known = latest.get(answer.item);
    if (!known || answer.at > known.at) latest.set(answer.item, answer);
  }
  // Avant toute réponse, on suppose le niveau actuel, avec beaucoup de doute.
  const current = target - 1;
  const scores = ABILITIES.map((ability) => -((ability - current) ** 2) / 2);
  let total = 0;
  let atLevel = 0;
  for (const answer of [...latest.values()].sort((a, b) => b.at - a.at)) {
    const weight = answer.weight * 0.5 ** (total / HALF_LIFE);
    ABILITIES.forEach((ability, place) => {
      const chance = successChance(ability, answer.level, answer.guess);
      scores[place] += weight * Math.log(answer.isRight ? chance : 1 - chance);
    });
    total += answer.weight;
    if (answer.level >= target) atLevel += weight;
  }
  if (total === 0) return { progress: 0, isJudged: false };

  const best = Math.max(...scores);
  const chances = scores.map((score) => Math.exp(score - best));
  const sum = chances.reduce((all, chance) => all + chance, 0);
  let below = 0;
  const cautious = ABILITIES[chances.findIndex((chance) => (below += chance / sum) >= DOUBT)];

  const start = current - 0.5;
  const isJudged = total >= ENOUGH && atLevel >= ENOUGH_AT_LEVEL;
  const progress = Math.min(1, Math.max(0, (cautious - start) / (target - BORDER - start)));
  return { progress: isJudged ? progress : Math.min(progress, UNSURE_LIMIT), isJudged };
}
