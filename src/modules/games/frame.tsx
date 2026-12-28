import { type ReactNode } from "react";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { SoundToggle } from "@/modules/play/sound-toggle";

export const BACK = { href: "/review/games", label: "Retour aux jeux" };

/** Avancement d'un jeu sans chrono. */
export function GameFrame({ done, total, exit = BACK.href, children }: { done: number; total: number; exit?: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center justify-between gap-4">
        <BackLink href={exit}>Quitter</BackLink>
        <SoundToggle />
      </div>
      <progress
        aria-label="Avancement du jeu"
        max={total}
        value={done}
        className="mb-8 block h-2 w-full appearance-none overflow-hidden rounded-full bg-sunken [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-sunken [&::-webkit-progress-value]:bg-primary"
      />
      {children}
    </div>
  );
}

type GameIntroProps = { title: string; children: ReactNode; record: string | null; onStart: () => void };

/** Règles d'un jeu chronométré, avant le départ. */
export function GameIntro({ title, children, record, onStart }: GameIntroProps) {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <BackLink href={BACK.href}>{BACK.label}</BackLink>
        <h1 className="text-4xl font-bold tracking-tight">{title}</h1>
      </div>
      <div className="max-w-prose space-y-3 text-xl">{children}</div>
      {record && <p className="text-muted">{record}</p>}
      <div className="flex items-center gap-3">
        <Button onClick={onStart} className="min-h-14 px-8 text-lg">
          C&apos;est parti
        </Button>
        <SoundToggle isLabelled />
      </div>
    </div>
  );
}
