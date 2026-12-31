"use client";

import { Button } from "@/components/ui/button";
import { useFormAction } from "@/lib/use-form-action";
import { simulateAnswers } from "./actions";
import type { Simulation } from "./simulation";

const CHOICES: Array<{ value: Simulation; label: string }> = [
  { value: "justes", label: "10 réponses justes partout" },
  { value: "sauf-comprehension", label: "10 justes, mais une compréhension faible" },
  { value: "fausses", label: "10 erreurs partout" },
];

/** Boutons de la version d'essai, pour voir la barre réagir. */
export function Simulator({ target }: { target: number }) {
  return (
    <div className="rounded-xl bg-primary-soft p-4">
      <p className="font-semibold">Démonstration : simule des réponses</p>
      <p className="mt-1 text-base">Ces réponses sont inventées, pour voir la barre bouger. Ces boutons n&apos;existent pas sur le site officiel.</p>
      <div className="mt-3 grid gap-2">
        {CHOICES.map(({ value, label }) => (
          <SimulateButton key={value} value={value} label={label} target={target} />
        ))}
      </div>
    </div>
  );
}

function SimulateButton({ value, label, target }: { value: Simulation; label: string; target: number }) {
  const { pending, onSubmit } = useFormAction(simulateAnswers);
  return (
    <form method="post" onSubmit={onSubmit}>
      <input type="hidden" name="kind" value={value} />
      <input type="hidden" name="target" value={target} />
      <Button type="submit" variant="secondary" pending={pending} className="w-full">
        {label}
      </Button>
    </form>
  );
}
