"use client";

import { useQuery } from "@tanstack/react-query";
import { Pause, Play, Radio, SearchX } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AppName } from "@/components/security/application";
import { Severity } from "@/components/security/severity";
import { Button } from "@/components/ui/button";
import { DataTable, Pagination, type Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader, Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { DemoTag } from "@/components/ui/tag";
import { Mono, Timestamp } from "@/components/ui/text";
import { TimeRangePicker } from "@/components/ui/time-range-picker";
import { categoryLabel, outcomeLabel } from "@/domain/labels";
import type { SecurityEvent } from "@/domain/types";
import { StartInvestigation } from "@/features/records/start-investigation";
import { queries, usePermissions, useScope } from "@/hooks/queries";
import { usePaging } from "@/hooks/use-paging";
import type { Sort } from "@/hooks/use-table";
import { useUrlFilters } from "@/hooks/use-url-filters";
import type { EventSortKey } from "@/services/contracts";
import { usePreview } from "@/state/preview";
import { ActivityStatus } from "./activity-status";
import { NO_EVENT_FILTERS, readEventFilters } from "./event-filters";
import { FilterBar } from "./filter-bar";
import { useDemoTraffic } from "./use-demo-traffic";

export function ActivityView() {
  useDemoTraffic();
  const { scope, setScope, timeRange, setTimeRange } = useScope();
  const { can } = usePermissions();
  const { params, change } = useUrlFilters();
  const { record, show } = usePreview();
  const [pausedAt, setPausedAt] = useState<string>();
  const [sort, setSort] = useState<Sort>({ key: "occurredAt", direction: "desc" });
  const [toInvestigate, setToInvestigate] = useState<SecurityEvent>();

  const filters = readEventFilters(params);
  const { page, pageSize, ...paging } = usePaging(JSON.stringify([scope, timeRange, filters, sort]));
  // "Last 24 hours" moves on by itself, unless the display stands still.
  const refetchInterval = pausedAt ? (false as const) : 60_000;
  const list = { scope, range: timeRange, asOf: pausedAt, ...filters };
  const events = useQuery({
    ...queries.events({
      ...list,
      page,
      pageSize,
      sort: { key: sort.key as EventSortKey, direction: sort.direction },
    }),
    refetchInterval,
  });
  const summary = useQuery({ ...queries.eventSummary(list), refetchInterval });
  const waiting = useQuery({
    ...queries.eventSummary({ scope, ...filters, receivedAfter: pausedAt }),
    enabled: pausedAt !== undefined,
  });

  const columns: Column<SecurityEvent>[] = [
    {
      id: "title",
      header: "Event",
      primary: true,
      cell: ({ title }) => title,
      detail: ({ category, summary: text }) => `${categoryLabel[category]}. ${text}`,
    },
    { id: "occurredAt", header: "Time", sortable: "desc", cell: ({ occurredAt }) => <Timestamp iso={occurredAt} /> },
    {
      id: "applicationId",
      header: "Application",
      sortable: "asc",
      cell: ({ applicationId }) => <AppName id={applicationId} />,
    },
    {
      id: "source",
      header: "Source IP, session or account",
      cell: ({ sourceIp, sessionId, account }) => {
        const subject = sessionId ?? account?.id;
        return sourceIp || subject ? (
          <span className="grid @max-3xl:justify-items-end">
            {sourceIp && <Mono>{sourceIp}</Mono>}
            {subject && <Mono className="text-secondary">{subject}</Mono>}
          </span>
        ) : (
          <span className="text-muted">Not reported</span>
        );
      },
    },
    { id: "severity", header: "Severity", sortable: "desc", cell: ({ severity }) => <Severity severity={severity} /> },
    { id: "outcome", header: "Outcome", sortable: "asc", cell: ({ outcome }) => outcomeLabel[outcome] },
    {
      id: "investigation",
      header: "Investigation",
      cell: (event) =>
        event.incidentId ? (
          <Link
            href={`/incidents/${event.incidentId}`}
            className="rounded-sm font-mono text-accent underline decoration-accent/40 underline-offset-3 hover:decoration-accent"
          >
            {event.incidentId}
          </Link>
        ) : can("incident.triage", event.applicationId) ? (
          <Button size="sm" onClick={() => setToInvestigate(event)}>
            Investigate<span className="sr-only"> {event.title}</span>
          </Button>
        ) : (
          <span className="text-muted">None</span>
        ),
    },
  ];
  const table = {
    caption: "Security events",
    columns,
    rowKey: ({ id }: SecurityEvent) => id,
    sort,
    onSortChange: setSort,
  };
  const filtered = Object.values(filters).some((value) => (Array.isArray(value) ? value.length > 0 : value));

  return (
    <div className="grid grid-cols-1 gap-4">
      <PageHeader
        title="Live Activity"
        description="Every security event your applications report. An event is one observation. It becomes part of an incident only when a rule or a person decides so."
        tags={<DemoTag />}
        actions={
          <>
            <TimeRangePicker value={timeRange} onValueChange={setTimeRange} />
            <Button
              icon={pausedAt ? Play : Pause}
              onClick={() => setPausedAt(pausedAt ? undefined : new Date().toISOString())}
            >
              {pausedAt ? "Resume updates" : "Pause updates"}
            </Button>
          </>
        }
      />
      <ActivityStatus
        pausedAt={pausedAt}
        waiting={waiting.data?.total}
        onResume={() => setPausedAt(undefined)}
        summary={summary.data}
        failed={events.isError || summary.isError}
      />
      <Panel title="Security events" description="Times are in your local time zone" flush>
        <FilterBar filters={filters} onChange={change} />
        <QueryView query={events} skeleton={<DataTable {...table} rows={undefined} skeletonRows={12} empty={null} />}>
          {({ items, total }) => (
            <DataTable
              {...table}
              rows={items}
              onOpen={({ id, applicationId }) => show({ kind: "event", id, applicationId })}
              openKey={record?.kind === "event" ? record.id : undefined}
              empty={
                filtered ? (
                  <EmptyState
                    icon={SearchX}
                    title="No events match these filters"
                    action={
                      <Button
                        onClick={() => {
                          setScope("all");
                          change(NO_EVENT_FILTERS);
                        }}
                      >
                        Reset filters
                      </Button>
                    }
                  >
                    Remove a filter, or choose a longer time range.
                  </EmptyState>
                ) : (
                  <EmptyState icon={Radio} title="No events in this time range">
                    Choose a longer time range. If you expected events, check above whether the application is reporting.
                  </EmptyState>
                )
              }
              footer={<Pagination noun="events" page={page} pageSize={pageSize} total={total} {...paging} />}
            />
          )}
        </QueryView>
      </Panel>
      {toInvestigate && (
        <StartInvestigation event={toInvestigate} onClose={() => setToInvestigate(undefined)} />
      )}
    </div>
  );
}
