import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/cn";
import { CEFR_LEVELS, type CefrLevel } from "@/modules/dashboard/domain";
import { Simulator } from "@/modules/demo/simulator";
import { levelLabel, skillLabel } from "@/modules/placement/domain";
import { StartButton } from "@/modules/placement/start-button";
import { describePart, formatPercent, type Part } from "./domain";
import type { LevelProgress } from "./queries";

/** La barre entre deux niveaux, estimée en continu, et le test seulement quand le niveau est là. */
export function LevelPanel({ progress }: { progress: LevelProgress | null }) {
  if (!progress) {
    return (
      <Panel title="Mon niveau" description="Passe le test de niveau : ta barre partira de ton résultat.">
        <Link href="/placement" className={buttonClass()}>
          Passer le test de niveau
        </Link>
      </Panel>
    );
  }
  if (!progress.next) {
    return (
      <Panel title={`Mon niveau : ${levelLabel(progress.level)}`}>
        <p>Tu as atteint le niveau le plus haut que le test sait mesurer.</p>
      </Panel>
    );
  }
  const { level, next, parts, percent, isRejudging, isIncomplete, isFull, lesson, canSimulate, isSimulated } = progress;
  return (
    <Panel title={`De ${level} à ${next}`}>
      <div className="flex items-center gap-4">
        <span className="font-display text-xl font-bold">{level}</span>
        <Bar label={`Progression vers le niveau ${next}`} percent={percent} className="h-5 min-w-0 flex-1" />
        <span className="font-display text-xl font-bold">{next}</span>
      </div>
      <p className="mt-2 text-center font-display text-3xl font-bold tabular-nums">{formatPercent(percent)}</p>
      {isSimulated && (
        <p className="mt-3 rounded-xl bg-primary-soft px-4 py-3 text-base">
          Démonstration : cette barre contient des réponses simulées, ce ne sont pas tes vrais résultats.
        </p>
      )}

      {isFull ? (
        <div className="mt-5 space-y-4">
          <p className="max-w-prose text-xl">
            D&apos;après tes réponses, tu as le niveau {next}. Passe le test pour le confirmer : 19 questions, environ 8 minutes.
          </p>
          <p className="max-w-prose text-muted">Si tu le rates, tu gardes ton niveau {level} et tu continues d&apos;apprendre.</p>
          <StartButton label={`Passer le test ${next}`} />
        </div>
      ) : (
        <p className="mt-5 max-w-prose">
          {isRejudging
            ? `Ton dernier test n'a pas encore donné ${next}. Continue d'apprendre : ton niveau est rejugé à partir de tes nouvelles réponses.`
            : `Ton niveau est évalué à chaque réponse. Le test ${next} apparaîtra dès que tu auras ce niveau partout.`}
        </p>
      )}

      <ul className="mt-6 space-y-5">
        {parts.map((part) => (
          <PartRow key={part.skill} part={part} target={next} />
        ))}
      </ul>

      {!isFull && (
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/review" className={buttonClass()}>
            Continuer d&apos;apprendre
          </Link>
          {lesson && (
            <Link href={`/grammar/${lesson.slug}`} className={buttonClass("secondary")}>
              Leçon : {lesson.title_fr}
            </Link>
          )}
        </div>
      )}
      <div className="mt-6 max-w-prose space-y-2 text-base text-muted">
        {isIncomplete && !isFull && (
          <p>Oz Vocab n&apos;a pas encore assez de mots et de phrases {next} pour juger ce niveau. Le test attendra qu&apos;il y en ait.</p>
        )}
        <p>
          Réussir une question difficile fait plus monter la barre, et une erreur peut la faire baisser. La compréhension est
          jugée sur des phrases courtes pour l&apos;instant.
        </p>
        {parts.some(({ skill }) => skill === "listening") && (
          <p>
            Tu ne peux pas écouter ? Dis-le dans{" "}
            <Link href="/profile" className="font-semibold text-primary underline underline-offset-4 hover:text-primary-hover">
              ton profil
            </Link>
            , et l&apos;écoute ne sera pas demandée.
          </p>
        )}
      </div>
      {canSimulate && (
        <div className="mt-6">
          <Simulator target={CEFR_LEVELS.indexOf(next) + 1} />
        </div>
      )}
    </Panel>
  );
}

function PartRow({ part, target }: { part: Part; target: CefrLevel }) {
  const name = skillLabel(part.skill);
  return (
    <li>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span className="font-semibold">{name}</span>
        <span className="text-base text-muted">{describePart(part, target)}</span>
      </div>
      <Bar label={name} percent={Math.floor(part.progress * 100)} className="mt-1.5 h-2.5 w-full" />
    </li>
  );
}

function Bar({ label, percent, className }: { label: string; percent: number; className: string }) {
  return (
    <progress
      aria-label={label}
      max={100}
      value={percent}
      className={cn(
        "block appearance-none overflow-hidden rounded-full bg-sunken [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-sunken [&::-webkit-progress-value]:bg-primary",
        className,
      )}
    />
  );
}
