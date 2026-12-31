import type { CefrLevel } from "@/modules/dashboard/domain";
import { levelNumber } from "./domain";

/** Une phrase lue ou écoutée dans une leçon compte pour l'estimation du niveau. La perdre ne gêne pas la leçon. */
export function reportSentence(skill: "reading" | "listening", level: CefrLevel | null, text: string, isRight: boolean) {
  if (!level) return;
  void fetch("/api/sentence", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ skill, level: levelNumber(level), text, isRight }),
    keepalive: true,
  }).catch(() => undefined);
}
