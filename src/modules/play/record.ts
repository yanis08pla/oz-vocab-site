"use client";

import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
/** Une clé par personne : plusieurs comptes peuvent partager le même appareil. */
export const recordKey = (game: string, user: string) => `oz-record:${game}:${user}`;

const read = (key: string) => {
  try {
    const value = Number(localStorage.getItem(key) ?? NaN);
    return Number.isInteger(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
};

/** Record d'un jeu, gardé sur l'appareil. */
export function useRecord(key: string) {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    () => read(key),
    () => null,
  );
}

/** Garde le résultat s'il est le meilleur, et dit s'il bat un ancien record. */
export function saveRecord(key: string, value: number, best: "highest" | "lowest") {
  const previous = read(key);
  if (value <= 0 || (previous !== null && (best === "highest" ? value <= previous : value >= previous))) return false;
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Stockage refusé par le navigateur : le résultat reste affiché, mais ne sera pas gardé.
  }
  listeners.forEach((notify) => notify());
  return previous !== null;
}
