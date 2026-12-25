"use client";

import { useQuery } from "@tanstack/react-query";
import { SeverityIcon } from "@/components/security/severity";
import { QueryView, Skeleton } from "@/components/ui/states";
import { Tag } from "@/components/ui/tag";
import { RelativeTime } from "@/components/ui/text";
import { severityLabel } from "@/domain/labels";
import { ActivityLink } from "@/features/activity/activity-link";
import { queries } from "@/hooks/queries";
import { formatNumber } from "@/lib/format";
import type { SharedTrait } from "@/services/contracts";
import { RecordLink } from "./record-link";

const SHARED: Record<SharedTrait, string> = {
  source_ip: "Same address",
  account: "Same account",
  session: "Same session",
};

interface RelatedEventsProps {
  of: "event" | "incident";
  id: string;
  applicationId: string;
  /** When the event or incident happened. */
  at: string;
  /** What to search for in Live Activity. */
  traits: Partial<Record<SharedTrait, string>>;
}

/** Other events with something in common. It says what, and never that one person did it all. */
export function RelatedEvents({ of, id, applicationId, at, traits }: RelatedEventsProps) {
  const query = useQuery(queries.relatedEvents(of, id));
  const names = (Object.keys(SHARED) as SharedTrait[]).filter((trait) => traits[trait]);
  if (names.length === 0) {
    return <p className="text-data text-muted">No address, account or session was reported to compare with.</p>;
  }
  return (
    <QueryView query={query} skeleton={<Skeleton className="h-28 rounded-md" />}>
      {({ items, total }) =>
        total === 0 ? (
          <p className="text-data text-muted">Nothing else within a week shares its address, account or session.</p>
        ) : (
          <div className="grid gap-3">
            <p className="text-caption text-muted">
              {items.length < total && `The latest ${items.length} of ${formatNumber(total)}. `}
              Sharing an address or an account does not prove that the same person is behind it.
            </p>
            <ul className="grid gap-2 text-data">
              {items.map((event) => (
                <li key={event.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5">
                  <SeverityIcon severity={event.severity} />
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <RecordLink record={{ kind: "event", id: event.id, applicationId }}>
                      <span className="sr-only">{severityLabel[event.severity]}: </span>
                      {event.title}
                    </RecordLink>
                    {event.shared.map((trait) => (
                      <Tag key={trait}>{SHARED[trait]}</Tag>
                    ))}
                  </div>
                  <RelativeTime iso={event.occurredAt} className="text-muted" />
                </li>
              ))}
            </ul>
            <p className="flex flex-wrap gap-x-4 gap-y-1 text-data">
              <span className="text-muted">Show in Live Activity:</span>
              {names.map((trait) => (
                <ActivityLink
                  key={trait}
                  applicationId={applicationId}
                  since={at}
                  filters={trait === "source_ip" ? { ip: traits[trait] } : { subject: traits[trait] }}
                  className="rounded-sm text-accent underline decoration-accent/40 underline-offset-3 hover:decoration-accent"
                >
                  {SHARED[trait]}
                </ActivityLink>
              ))}
            </p>
          </div>
        )
      }
    </QueryView>
  );
}
