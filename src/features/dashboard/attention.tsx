"use client";

import { useQuery } from "@tanstack/react-query";
import { ClipboardCheck, Unplug, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { RelativeTime } from "@/components/ui/text";
import { responseLabel } from "@/domain/labels";
import { canDecide } from "@/domain/responses";
import { queries, usePermissions, useScope } from "@/hooks/queries";
import { usePreview } from "@/state/preview";

/**
 * What needs a person before anything else: requests that wait for this member,
 * and applications whose silence makes the figures below incomplete.
 */
export function Attention() {
  const { scope } = useScope();
  const { member } = usePermissions();
  const { data: actions = [] } = useQuery(queries.actions(scope));
  const { data: applications = [] } = useQuery(queries.applications());
  const show = usePreview((state) => state.show);

  const waiting = actions
    .filter((action) => action.status === "awaiting_approval" && member && canDecide(member, action))
    .toSorted((a, b) => a.requestedAt.localeCompare(b.requestedAt));
  const [oldest] = waiting;
  const silent = applications.filter(
    ({ id, monitoringStatus }) =>
      (monitoringStatus === "disconnected" && (scope === "all" || scope === id)) ||
      // Expected while nobody has set it up, so it only matters when looking at it.
      (monitoringStatus === "not_configured" && scope === id),
  );
  if (!oldest && silent.length === 0) return null;
  return (
    <ul aria-label="Needs attention" className="divide-y divide-line rounded-lg border border-warn/35 bg-surface">
      {oldest && (
        <Item
          icon={ClipboardCheck}
          title={waiting.length === 1 ? "A request waits for your decision" : `${waiting.length} requests wait for your decision`}
          action={
            <Button size="sm" onClick={() => show({ kind: "action", id: oldest.id, applicationId: oldest.applicationId })}>
              Review request
            </Button>
          }
        >
          {oldest.requestedBy} asked to {responseLabel[oldest.kind].toLowerCase()} {oldest.target},{" "}
          <RelativeTime iso={oldest.requestedAt} />.
        </Item>
      )}
      {silent.map(({ id, name, monitoringStatus, lastEventAt }) => (
        <Item
          key={id}
          icon={Unplug}
          title={monitoringStatus === "disconnected" ? `${name} stopped reporting` : `${name} is not set up yet`}
          action={
            <Button size="sm" onClick={() => show({ kind: "application", id, applicationId: id })}>
              Show details<span className="sr-only"> of {name}</span>
            </Button>
          }
        >
          {monitoringStatus === "disconnected" && lastEventAt ? (
            <>
              The figures below leave out everything after its last event, <RelativeTime iso={lastEventAt} />.
            </>
          ) : (
            "It sends no events, so zeros here do not mean that nothing happened."
          )}
        </Item>
      ))}
    </ul>
  );
}

interface ItemProps {
  icon: LucideIcon;
  title: string;
  action: ReactNode;
  children: ReactNode;
}

function Item({ icon: Icon, title, action, children }: ItemProps) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 text-data">
      <Icon className="size-4 shrink-0 self-start text-warn max-sm:hidden sm:mt-0.5" aria-hidden />
      <div className="min-w-0 flex-1 basis-60">
        <p className="font-medium">{title}</p>
        <p className="text-secondary">{children}</p>
      </div>
      {action}
    </li>
  );
}
