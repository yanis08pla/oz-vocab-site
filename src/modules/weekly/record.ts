import { z } from "zod";
import { recordingKey } from "@/modules/vocabulary/recording-key.mjs";

/**
 * Réponses aux phrases à lire ou à écouter, et dernier petit test. Rangées dans les données du compte
 * (user_metadata), en écriture courte : elles voyagent avec la session et doivent rester légères.
 */
export type SentenceAnswer = {
  skill: "vocabulary" | "reading" | "listening";
  level: number;
  isRight: boolean;
  item: string;
  /** Instant de la réponse, en minutes. */
  at: number;
};

export type PracticeRecord = { answers: SentenceAnswer[]; week: string | null };

export const RECORD_KEY = "oz_pratique";
/** Assez pour juger : au-delà, une réponse ancienne ne pèse presque plus. */
const KEPT = 48;

export const thisMinute = () => Math.ceil(Date.now() / 60_000);
/** Identifiant court d'un mot ou d'une phrase. */
export const itemKey = (text: string) => recordingKey(text).slice(-4);

const CODES = { vocabulary: "v", reading: "r", listening: "l" } as const;
const SKILLS = { v: "vocabulary", r: "reading", l: "listening" } as const;
const stored = z.object({ a: z.string().catch(""), s: z.string().nullable().catch(null) });

const encode = ({ skill, level, isRight, item, at }: SentenceAnswer) =>
  `${CODES[skill]}${level}${isRight ? 1 : 0}${item}.${at.toString(36)}`;

function decode(text: string): SentenceAnswer[] {
  const found = /^([vrl])([1-6])([01])([0-9a-z]+)\.([0-9a-z]+)$/.exec(text);
  if (!found) return [];
  const [, code, level, right, item, at] = found;
  return [
    { skill: SKILLS[code as keyof typeof SKILLS], level: Number(level), isRight: right === "1", item, at: parseInt(at, 36) },
  ];
}

export function parseRecord(value: unknown): PracticeRecord {
  const parsed = stored.safeParse(value);
  if (!parsed.success) return { answers: [], week: null };
  return { answers: parsed.data.a.split(" ").flatMap(decode), week: parsed.data.s };
}

/** Ajoute des réponses ; la plus récente à une même phrase remplace l'ancienne, et les plus vieilles s'effacent. */
export function addToRecord(record: PracticeRecord, answers: readonly SentenceAnswer[], week = record.week) {
  const sameItem = (a: SentenceAnswer, b: SentenceAnswer) => a.skill === b.skill && a.item === b.item;
  const kept = [...record.answers.filter((old) => !answers.some((fresh) => sameItem(old, fresh))), ...answers];
  return { a: kept.slice(-KEPT).map(encode).join(" "), s: week };
}
