"use client";

import { useQuery } from "@tanstack/react-query";
import { Activity } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AppName } from "@/components/security/application";
import { Severity } from "@/components/security/severity";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { SegmentedControl } from "@/components/ui/tabs";
import { Mono, RelativeTime } from "@/components/ui/text";
import { groupRepeats, type EventGroup } from "@/domain/group-events";
import { categoryLabel, outcomeLabel } from "@/domain/labels";
import type { ApplicationScope } from "@/domain/types";
import { queries } from "@/hooks/queries";
import type { TimeRange } from "@/lib/time-range";
import { usePreview } from "@/state/preview";

const SHOWN = 8;
/** More than are shown, because repeats share a line. */
const LOADED = 200;

const COLUMNS: Column<EventGroup>[] = [
  { id: "title", header: "Event", primary: true, cell: ({ latest }) => latest.title },
  { id: "count", header: "Count", align: "end", cell: ({ count }) => <span className="tabular-nums">{count}</span> },
  { id: "time", header: "Latest", cell: ({ latest }) => <RelativeTime iso={latest.occurredAt} /> },
  { id: "application", header: "Application", cell: ({ latest }) => <AppName id={latest.applicationId} /> },
  { id: "category", header: "Category", wideOnly: true, cell: ({ latest }) => categoryLabel[latest.category] },
  { id: "severity", header: "Severity", cell: ({ latest }) => <Severity severity={latest.severity} /> },
  { id: "outcome", header: "Outcome", cell: ({ latest }) => outcomeLabel[latest.outcome] },
  {
    id: "source",
    header: "Source",
    cell: ({ latest: { sourceIp } }) =>
      sourceIp ? <Mono>{sourceIp}</Mono> : <span className="text-muted">Not reported</span>,
  },
];

/** The latest events. Ordinary sign-ins are left out at first, or they would hide the rest. */
export function RecentActivity({ scope, range }: { scope: ApplicationScope; range: TimeRange }) {
  const [filter, setFilter] = useState<"notable" | "all">("notable");
  const { record, show } = usePreview();
  const query = useQuery(
    queries.events({
      scope,
      range,
      severities: filter === "notable" ? ["critical", "high", "medium"] : undefined,
      page: 1,
      pageSize: LOADED,
    }),
  );
  const table = { caption: "Recent activity", columns: COLUMNS, rowKey: ({ latest }: EventGroup) => latest.id };
  return (
    <Panel
      title="Recent activity"
      description="The latest events in the chosen time range, repeats joined. An event is not yet an incident"
      flush
      actions={
        <>
          <SegmentedControl
            label="Events to show"
            value={filter}
            onValueChange={setFilter}
            options={[
              { value: "notable", label: "Medium and above" },
              { value: "all", label: "All" },
            ]}
          />
          <Button size="sm" variant="ghost" asChild className="-mr-2">
            <Link href="/activity">Live activity</Link>
          </Button>
        </>
      }
    >
      <QueryView query={query} skeleton={<DataTable {...table} rows={undefined} skeletonRows={SHOWN} empty={null} />}>
        {({ items }) => (
          <DataTable
            {...table}
            rows={groupRepeats(items).slice(0, SHOWN)}
            onOpen={({ latest }) => show({ kind: "event", id: latest.id, applicationId: latest.applicationId })}
            openKey={record?.kind === "event" ? record.id : undefined}
            empty={
              <EmptyState icon={Activity} title={filter === "notable" ? "No notable events" : "No events"}>
                {filter === "notable"
                  ? "Nothing of medium severity or above was reported in this time range."
                  : "Choose a longer time range, or check that the application is reporting."}
              </EmptyState>
            }
          />
        )}
      </QueryView>
    </Panel>
  );
}
