import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { levelLabel } from "@/modules/placement/domain";
import { StartButton } from "@/modules/placement/start-button";
import { catalogHref, parseFilters } from "@/modules/vocabulary/domain";
import type { Count } from "./domain";
import type { LevelProgress } from "./queries";

/** La barre entre deux niveaux, ce qui la remplit, et le test quand elle est pleine. */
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
  const { level, next, levels, words, grammar, percent, headStart, isRetrying, isFull, lesson } = progress;
  const names = levels.join(" et ");
  return (
    <Panel title={`De ${level} à ${next}`}>
      <div className="flex items-center gap-4">
        <span className="font-display text-xl font-bold">{level}</span>
        <progress
          aria-label={`Progression vers le niveau ${next}`}
          max={100}
          value={percent}
          className="block h-5 min-w-0 flex-1 appearance-none overflow-hidden rounded-full bg-sunken [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-sunken [&::-webkit-progress-value]:bg-primary"
        />
        <span className="font-display text-xl font-bold">{next}</span>
      </div>
      <p className="mt-2 text-center font-display text-3xl font-bold tabular-nums">{percent} %</p>
      {headStart > 0 && (
        <p className="mt-3 rounded-xl bg-primary-soft px-4 py-3 text-base">
          Démonstration : la barre a une avance de {headStart} % pour te montrer le test.
        </p>
      )}

      {isFull ? (
        <div className="mt-5 space-y-4">
          <p className="max-w-prose text-xl">
            Ta barre est pleine. Passe le test pour atteindre {next} : 19 questions, environ 8 minutes.
          </p>
          <p className="max-w-prose text-muted">Si tu le rates, tu gardes ton niveau {level} et tu continues d&apos;apprendre.</p>
          <StartButton label={`Passer le test ${next}`} />
        </div>
      ) : (
        <>
          <p className="mt-5 max-w-prose">
            {isRetrying
              ? `Ton dernier test n'a pas encore donné ${next}. Chaque bonne réponse, en révision ou en grammaire, ajoute 1 % : ${100 - percent > 1 ? `encore ${100 - percent}` : "encore une"} avant de le repasser.`
              : `Apprends les mots et la grammaire ${names}. À 100 %, le test pour passer à ${next} s'ouvre.`}
          </p>
          <dl className="mt-5 grid gap-5 sm:grid-cols-2">
            <Share label={`Mots ${names}`} count={words} />
            <Share label={`Exercices de grammaire ${names}`} count={grammar} />
          </dl>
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
          <p className="mt-5 max-w-prose text-base text-muted">
            Un mot ou un exercice compte quand ta dernière réponse est juste. Il en faut 9 sur 10 pour remplir la barre.
          </p>
        </>
      )}
    </Panel>
  );
}

function Share({ label, count: { done, total } }: { label: string; count: Count }) {
  if (total === 0) return null;
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums">
        {done} sur {total}
      </dd>
    </div>
  );
}
