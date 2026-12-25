import { MonitorCog, Radar, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { Timestamp } from "@/components/ui/text";
import { timelineKindLabel } from "@/domain/labels";
import type { TimelineEntry, TimelineKind } from "@/domain/types";
import { StatusGlyph } from "./status";

const SYMBOLS: Record<TimelineKind, ReactNode> = {
  detection: <Radar className="size-3.5 text-analytic" aria-hidden />,
  system: <MonitorCog className="size-3.5 text-secondary" aria-hidden />,
  investigator: <UserRound className="size-3.5 text-secondary" aria-hidden />,
  requested: <StatusGlyph shape="open" className="text-accent" />,
  confirmed: <StatusGlyph shape="done" className="text-ok" />,
  failed: <StatusGlyph shape="failed" className="text-crit" />,
};

/** What happened, in order. Detections, people and confirmed results each have their own symbol. */
export function Timeline({ entries }: { entries: TimelineEntry[] }) {
  return (
    <ol className="grid">
      {entries.map((entry, index) => (
        <li key={entry.id} className="grid grid-cols-[1.75rem_1fr] gap-x-3">
          <div className="grid grid-rows-[1.75rem_1fr] justify-items-center">
            <span className="grid size-7 place-items-center rounded-full border border-line bg-sunken">
              {SYMBOLS[entry.kind]}
            </span>
            {index < entries.length - 1 && <span aria-hidden className="w-px bg-line" />}
          </div>
          <div className="grid gap-0.5 pb-4">
            <div className="flex min-h-7 flex-wrap items-center justify-between gap-x-4">
              <p className="font-medium">{entry.title}</p>
              <Timestamp iso={entry.at} className="text-muted" />
            </div>
            {entry.detail && <p className="text-data text-secondary">{entry.detail}</p>}
            <p className="text-caption text-muted">
              {timelineKindLabel[entry.kind]} · {entry.actor}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
