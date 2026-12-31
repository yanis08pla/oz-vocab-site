import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/cn";
import { levelLabel } from "@/modules/placement/domain";
import { StartButton } from "@/modules/placement/start-button";
import { catalogHref, parseFilters } from "@/modules/vocabulary/domain";
import { formatPercent, partPercent, PARTS, type Part } from "./domain";
import type { LevelProgress } from "./queries";

/** La barre entre deux niveaux, ses parties, et le test seulement quand elle est pleine. */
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
  const { level, next, levels, parts, percent, headStart, isRetrying, isIncomplete, isFull, lesson } = progress;
  const left = Math.ceil(100 - percent);
  return (
    <Panel title={`De ${level} à ${next}`}>
      <div className="flex items-center gap-4">
        <span className="font-display text-xl font-bold">{level}</span>
        <Bar label={`Progression vers le niveau ${next}`} percent={percent} className="h-5 min-w-0 flex-1" />
        <span className="font-display text-xl font-bold">{next}</span>
      </div>
      <p className="mt-2 text-center font-display text-3xl font-bold tabular-nums">{formatPercent(percent)}</p>
      {headStart > 0 && (
        <p className="mt-3 rounded-xl bg-primary-soft px-4 py-3 text-base">
          Démonstration : chaque partie a une avance de {formatPercent(headStart)}, ces chiffres ne sont pas les tiens.
        </p>
      )}

      {isFull ? (
        <div className="mt-5 space-y-4">
          <p className="max-w-prose text-xl">
            Tu as le vocabulaire et la compréhension du niveau {next}. Le test est ouvert : 19 questions, environ 8 minutes.
          </p>
          <p className="max-w-prose text-muted">Si tu le rates, tu gardes ton niveau {level} et tu continues d&apos;apprendre.</p>
          <StartButton label={`Passer le test ${next}`} />
        </div>
      ) : (
        <p className="mt-5 max-w-prose">
          {isRetrying
            ? `Ton dernier test n'a pas encore donné ${next}. Chaque bonne réponse, en révision, en compréhension ou en grammaire, ajoute 1\u00a0% : ${left > 1 ? `encore ${left}` : "encore une"} avant de le repasser.`
            : `Le test ${next} apparaîtra quand chaque partie sera remplie.`}
        </p>
      )}

      <ul className="mt-6 space-y-5">
        {parts.map((part) => (
          <PartRow key={part.name} part={part} />
        ))}
      </ul>

      {!isFull && (
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href={levels[0] === "A1" ? "/review" : catalogHref({ ...parseFilters({}), level: next })}
            className={buttonClass()}
          >
            {levels[0] === "A1" ? "Apprendre des mots" : `Choisir des mots ${next}`}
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
          <p>
            Oz Vocab n&apos;a pas encore assez de contenu pour aller jusqu&apos;à {next}. La barre avancera plus loin à mesure
            qu&apos;il sera ajouté.
          </p>
        )}
        <p>Un mot ou un exercice compte quand ta dernière réponse est juste.</p>
        {parts.some(({ name }) => name === "listening") && (
          <p>
            Tu ne peux pas écouter ? Dis-le dans{" "}
            <Link href="/profile" className="font-semibold text-primary underline underline-offset-4 hover:text-primary-hover">
              ton profil
            </Link>
            , et l&apos;écoute ne sera pas demandée.
          </p>
        )}
      </div>
    </Panel>
  );
}

function PartRow({ part }: { part: Part }) {
  const { name, done, needed, available } = part;
  const unit = name === "words" ? "mots" : "exercices";
  return (
    <li>
      <div className="flex items-baseline justify-between gap-4">
        <span className="font-semibold">{PARTS[name]}</span>
        <span className="text-right tabular-nums">
          {format(Math.min(done, needed))} sur {format(needed)} {unit}
        </span>
      </div>
      <Bar label={PARTS[name]} percent={partPercent(part)} className="mt-1.5 h-2.5 w-full" />
      {available < needed && (
        <p className="mt-1 text-base text-muted">
          {available === 0 ? "Pas encore disponible dans l'application." : `${format(available)} ${unit} disponibles pour l'instant.`}
        </p>
      )}
    </li>
  );
}

const format = (count: number) => count.toLocaleString("fr-FR");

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
