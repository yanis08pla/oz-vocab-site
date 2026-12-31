import { CalendarCheck } from "lucide-react";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import type { WeeklyState } from "./queries";

/** Proposé le week-end, une seule fois, et jamais obligatoire. */
export function WeeklyCard({ state }: { state: WeeklyState }) {
  if (!state.week || state.isDone) return null;
  return (
    <section
      aria-labelledby="weekly-title"
      className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-2xl border border-line bg-surface p-5 sm:p-6"
    >
      <CalendarCheck aria-hidden className="size-10 shrink-0 text-primary max-sm:hidden" />
      <div className="min-w-0 flex-1 basis-60">
        <h2 id="weekly-title" className="text-2xl font-bold">
          Petit test du week-end
        </h2>
        <p className="mt-1 text-muted">
          12 questions à ton niveau, environ 4 minutes, pour mieux juger où tu en es.
          {state.week === "demo" && " Démonstration : il n'apparaît d'habitude que le samedi et le dimanche."}
        </p>
      </div>
      <Link href="/placement/weekly" className={buttonClass("primary", "min-h-14 px-7 text-lg")}>
        Faire le test
      </Link>
    </section>
  );
}
