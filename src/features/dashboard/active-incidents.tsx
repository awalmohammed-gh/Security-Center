"use client";

import { useQuery } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { AppName } from "@/components/security/application";
import { Severity } from "@/components/security/severity";
import { IncidentStatusText } from "@/components/security/status";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { RelativeTime } from "@/components/ui/text";
import { OPEN_INCIDENT_STATUSES, SEVERITIES, type ApplicationScope, type Incident } from "@/domain/types";
import { queries } from "@/hooks/queries";
import { usePreview } from "@/state/preview";

const SHOWN = 6;

/** The open incidents that come first: by severity, then by the latest activity. */
export function ActiveIncidents({ scope }: { scope: ApplicationScope }) {
  const query = useQuery(queries.incidents({ scope, statuses: OPEN_INCIDENT_STATUSES }));
  const { data: team } = useQuery(queries.team());
  const { record, show } = usePreview();

  const columns: Column<Incident>[] = [
    {
      id: "title",
      header: "Incident",
      primary: true,
      cell: ({ title }) => title,
    },
    { id: "application", header: "Application", cell: ({ applicationId }) => <AppName id={applicationId} /> },
    { id: "severity", header: "Severity", cell: ({ severity }) => <Severity severity={severity} /> },
    { id: "status", header: "Status", cell: ({ status }) => <IncidentStatusText status={status} /> },
    { id: "detected", header: "Detected", cell: ({ firstDetectedAt }) => <RelativeTime iso={firstDetectedAt} /> },
    {
      id: "source",
      header: "Detected by",
      wideOnly: true,
      cell: ({ detectionSource }) => detectionSource,
    },
    {
      id: "investigator",
      header: "Investigator",
      cell: ({ assigneeId }) =>
        team?.find(({ id }) => id === assigneeId)?.name ?? <span className="text-muted">Nobody yet</span>,
    },
  ];
  const table = { caption: "Active incidents", columns, rowKey: ({ id }: Incident) => id };
  return (
    <Panel
      title="Active incidents"
      description="Open or under investigation, most severe first"
      flush
      actions={
        <Button size="sm" variant="ghost" asChild className="-mr-2">
          <Link href="/incidents">All incidents</Link>
        </Button>
      }
    >
      <QueryView query={query} skeleton={<DataTable {...table} rows={undefined} skeletonRows={SHOWN} empty={null} />}>
        {(incidents) => (
          <DataTable
            {...table}
            rows={incidents
              .toSorted(
                (a, b) =>
                  SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity) ||
                  b.lastActivityAt.localeCompare(a.lastActivityAt),
              )
              .slice(0, SHOWN)}
            onOpen={({ id, applicationId }) => show({ kind: "incident", id, applicationId })}
            openKey={record?.kind === "incident" ? record.id : undefined}
            empty={
              <EmptyState icon={ShieldCheck} title="No open incidents">
                Nothing needs an investigation right now. New incidents appear here by themselves.
              </EmptyState>
            }
            footer={
              incidents.length > SHOWN && (
                <p className="border-t border-line px-4 py-2 text-caption text-muted">
                  Showing {SHOWN} of {incidents.length}
                </p>
              )
            }
          />
        )}
      </QueryView>
    </Panel>
  );
}
