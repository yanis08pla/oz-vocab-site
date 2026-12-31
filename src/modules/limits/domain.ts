/** Ce que la personne ne peut pas faire là où elle est : écouter, ou parler. */
export type Limits = { cannotListen: boolean; cannotSpeak: boolean };

/** Copie de « cannotListen » lisible par le serveur : la barre de niveau ne demande alors pas d'écoute. */
export const LISTENING_COOKIE = "oz-sans-ecoute";

export const NO_LIMITS: Limits = { cannotListen: false, cannotSpeak: false };

export function parseLimits(text: string | null): Limits {
  try {
    const value: unknown = JSON.parse(text ?? "null");
    if (typeof value !== "object" || value === null) return NO_LIMITS;
    const { cannotListen, cannotSpeak } = value as Record<string, unknown>;
    return { cannotListen: cannotListen === true, cannotSpeak: cannotSpeak === true };
  } catch {
    return NO_LIMITS;
  }
}
