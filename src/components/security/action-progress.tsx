"use client";

import { Tag } from "@/components/ui/tag";
import { Timestamp } from "@/components/ui/text";
import { actionStatusHelp, actionStatusLabel, responseLabel } from "@/domain/labels";
import type { ActionStatus, ResponseAction } from "@/domain/types";
import { cn } from "@/lib/cn";
import { ActionStatusText, StatusGlyph, actionLook } from "./status";

/** Steps still to come, so an unfinished action never looks finished. */
const AHEAD: Partial<Record<ActionStatus, string[]>> = {
  awaiting_approval: ["Decision by an approver", "Sent to the application", "Result confirmed"],
  approved: ["Sent to the application", "Result confirmed"],
  requested: ["Processing", "Result confirmed"],
  processing: ["Result confirmed"],
};

/** Follows one response action from the request to its confirmed result. */
export function ActionProgress({ action }: { action: ResponseAction }) {
  const ahead = AHEAD[action.status] ?? [];
  return (
    <section aria-label={responseLabel[action.kind]} className="rounded-md border border-line bg-sunken">
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 border-b border-line px-3 py-2.5">
        <div className="grid">
          <h3 className="text-panel">{responseLabel[action.kind]}</h3>
          <p className="text-data text-secondary">{action.target}</p>
        </div>
        {action.simulated && <Tag tone="analytic">Simulated</Tag>}
      </header>
      <div role="status" className="grid gap-0.5 px-3 pt-2.5">
        <ActionStatusText status={action.status} className="font-medium" />
        <p className="text-data text-secondary">{actionStatusHelp[action.status]}</p>
      </div>
      <ol className="grid gap-2 px-3 py-3">
        {action.history.map(({ status, at, actor, detail }) => {
          const [shape, colour] = actionLook[status];
          return (
            <li key={`${status}-${at}`} className="grid grid-cols-[0.875rem_1fr_auto] gap-x-2.5 text-data">
              <StatusGlyph shape={shape} className={cn("mt-0.75", colour)} />
              <div>
                {actionStatusLabel[status]} <span className="text-muted">· {actor}</span>
                {detail && <p className="text-caption text-secondary">{detail}</p>}
              </div>
              <Timestamp iso={at} className="text-muted" />
            </li>
          );
        })}
        {ahead.map((step) => (
          <li key={step} className="grid grid-cols-[0.875rem_1fr] gap-x-2.5 text-data text-muted">
            <StatusGlyph shape="waiting" className="mt-0.75" />
            <span>
              {step} <span className="sr-only">(not yet)</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
