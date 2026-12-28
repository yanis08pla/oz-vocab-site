import { ArrowLeftRight, BookOpen, Lightbulb, Shapes, TextCursorInput } from "lucide-react";
import Link from "next/link";
import { GAMES } from "./domain";

const ICONS = { guess: Lightbulb, pairs: Shapes, gap: TextCursorInput, flash: ArrowLeftRight, story: BookOpen };

export function GameLinks() {
  return (
      <ul className="grid gap-3 sm:grid-cols-2">
        {GAMES.map(({ test, slug, title, summary }) => {
          const Icon = ICONS[slug];
          return (
            <li key={slug}>
              <Link
                href={`/review/games/${slug}`}
                className="flex h-full items-start gap-4 rounded-xl border border-line-strong p-4 transition-colors hover:bg-sunken"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-[#10231d]">
                  <Icon aria-hidden className="size-6" />
                </span>
                <span>
                  <span className="block font-semibold text-primary">Test {test}</span>
                  <span className="block text-lg font-semibold">{title}</span>
                  <span className="text-muted">{summary}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
  );
}
