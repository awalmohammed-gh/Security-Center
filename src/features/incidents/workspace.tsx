"use client";

import { useQuery } from "@tanstack/react-query";
import { Radio } from "lucide-react";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Properties } from "@/components/ui/details";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { QueryView, Skeleton } from "@/components/ui/states";
import { Copyable, Mono, Timestamp } from "@/components/ui/text";
import { groupRepeats, type EventGroup } from "@/domain/group-events";
import { outcomeLabel } from "@/domain/labels";
import { describeCondition } from "@/domain/signals";
import type { AffectedResource, Incident } from "@/domain/types";
import { ActivityLink } from "@/features/activity/activity-link";
import { RecordLink } from "@/features/records/record-link";
import { queries } from "@/hooks/queries";
import { formatNumber } from "@/lib/format";
import { usePreview } from "@/state/preview";

const CONFIDENCE: Record<NonNullable<Incident["confidence"]>, string> = {
  high: "High. The pattern rarely has a harmless cause",
  moderate: "Moderate. A harmless cause is possible",
  low: "Low. A harmless cause is likely",
};

/** What happened, why somebody should look at it, and what noticed it. */
export function Detection({ incident }: { incident: Incident }) {
  const { data: rules } = useQuery(queries.rules(incident.applicationId));
  const rule = rules?.find(({ id }) => id === incident.ruleId);
  return (
    <Panel title="Description and detection">
      <div className="grid gap-4">
        <div className="grid gap-2 text-body">
          <p>{incident.description}</p>
          <p className="text-secondary">{incident.rationale}</p>
        </div>
        <Properties
          className="border-t border-line pt-4"
          items={[
            ["Detected by", incident.detectionSource],
            ["Rule condition", rule && describeCondition(rule.condition)],
            ["Confidence", incident.confidence && CONFIDENCE[incident.confidence]],
            ["First detected", <Timestamp key="v" iso={incident.firstDetectedAt} full />],
          ]}
        />
      </div>
    </Panel>
  );
}

const SHOWN = 6;
/** More than are shown, because repeats share a line. */
const LOADED = 200;

const COLUMNS: Column<EventGroup>[] = [
  { id: "title", header: "Event", primary: true, cell: ({ latest }) => latest.title },
  { id: "count", header: "Count", align: "end", cell: ({ count }) => <span className="tabular-nums">{count}</span> },
  { id: "latest", header: "Latest", cell: ({ latest }) => <Timestamp iso={latest.occurredAt} /> },
  { id: "outcome", header: "Outcome", cell: ({ latest }) => outcomeLabel[latest.outcome] },
  {
    id: "source",
    header: "Source IP",
    cell: ({ latest: { sourceIp } }) =>
      sourceIp ? <Mono>{sourceIp}</Mono> : <span className="text-muted">Not reported</span>,
  },
];

/** The events the incident is built on. */
export function Evidence({ incident }: { incident: Incident }) {
  const { id, applicationId, firstDetectedAt } = incident;
  const query = useQuery(queries.events({ scope: applicationId, incidentId: id, page: 1, pageSize: LOADED }));
  const { record, show } = usePreview();
  const table = { caption: "Evidence", columns: COLUMNS, rowKey: ({ latest }: EventGroup) => latest.id };
  return (
    <Panel
      title="Evidence"
      description={
        query.data
          ? `${formatNumber(query.data.total)} ${query.data.total === 1 ? "event belongs" : "events belong"} to this incident, repeats joined`
          : "The events that belong to this incident"
      }
      flush
      actions={
        <ActivityLink
          applicationId={applicationId}
          since={firstDetectedAt}
          filters={{ incident: id }}
          className="rounded-sm text-data text-accent underline decoration-accent/40 underline-offset-3 hover:decoration-accent"
        >
          Show in Live Activity
        </ActivityLink>
      }
    >
      <QueryView query={query} skeleton={<DataTable {...table} rows={undefined} skeletonRows={3} empty={null} />}>
        {({ items }) => (
          <DataTable
            {...table}
            rows={groupRepeats(items).slice(0, SHOWN)}
            onOpen={({ latest }) => show({ kind: "event", id: latest.id, applicationId })}
            openKey={record?.kind === "event" ? record.id : undefined}
            empty={
              <EmptyState icon={Radio} title="No events are linked">
                The events may be older than this demonstration keeps.
              </EmptyState>
            }
          />
        )}
      </QueryView>
    </Panel>
  );
}

const KIND: Record<AffectedResource["kind"], string> = {
  account: "Account",
  session: "Session",
  endpoint: "API endpoint",
  service: "Service",
  source_ip: "Source address",
};

/** Whom and what it touches. Accounts and sessions open beside the page. */
export function Affected({ incident }: { incident: Incident }) {
  const { applicationId, affected } = incident;
  const sources = useQuery(queries.networkSources(applicationId));
  return (
    <Panel title="Affected resources">
      {affected.length === 0 ? (
        <p className="text-data text-muted">Nothing specific was reported.</p>
      ) : (
        <ul className="grid gap-3 text-data">
          {affected.map(({ kind, label, reference }) => {
            const source = kind === "source_ip" ? sources.data?.find(({ ip }) => ip === reference) : undefined;
            return (
              <li key={`${kind}-${reference}`} className="grid gap-0.5">
                <span className="text-caption text-muted">{KIND[kind]}</span>
                {kind === "account" || kind === "session" ? (
                  <span className="flex flex-wrap items-center gap-x-3">
                    <RecordLink record={{ kind, id: reference, applicationId }}>
                      {kind === "account" ? label : <Mono>{reference}</Mono>}
                    </RecordLink>
                    {kind === "account" && <Mono className="text-muted">{reference}</Mono>}
                  </span>
                ) : kind === "source_ip" ? (
                  <Copyable value={reference} label="IP address" />
                ) : (
                  <Mono>{reference}</Mono>
                )}
                {kind === "source_ip" && sources.isPending && <Skeleton className="w-48" />}
                {source && (
                  <span className="text-caption text-secondary">
                    {source.networkNote ?? "Nothing is known about this network."}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
