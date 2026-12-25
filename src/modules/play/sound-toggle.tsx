"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useSounds } from "./sounds";

/** Coupe les sons de jeu, pas la prononciation des mots. */
export function SoundToggle() {
  const { isOn, toggle } = useSounds();
  const Icon = isOn ? Volume2 : VolumeX;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={isOn}
      aria-label="Sons de jeu"
      title={isOn ? "Couper les sons de jeu" : "Remettre les sons de jeu"}
      className="grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-sunken hover:text-ink"
    >
      <Icon aria-hidden className="size-5" />
    </button>
  );
}
