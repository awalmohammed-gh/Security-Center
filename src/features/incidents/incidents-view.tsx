"use client";

import { useQuery } from "@tanstack/react-query";
import { PanelRightOpen, SearchX, ShieldCheck, UserPlus } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { AppName } from "@/components/security/application";
import { Severity } from "@/components/security/severity";
import { IncidentStatusText } from "@/components/security/status";
import { Button, IconButton } from "@/components/ui/button";
import { DataTable, Pagination, type Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchInput } from "@/components/ui/field";
import { PageHeader, Panel } from "@/components/ui/panel";
import { MultiSelect } from "@/components/ui/select";
import { QueryView } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { DemoTag, FilterChips } from "@/components/ui/tag";
import { Mono, RelativeTime } from "@/components/ui/text";
import { incidentStatusLabel, severityLabel } from "@/domain/labels";
import {
  INCIDENT_STATUSES,
  OPEN_INCIDENT_STATUSES,
  SEVERITIES,
  type Incident,
  type IncidentStatus,
} from "@/domain/types";
import { queries, usePermissions, useScope } from "@/hooks/queries";
import { useTable } from "@/hooks/use-table";
import { useSearchDraft, useUrlFilters } from "@/hooks/use-url-filters";
import { parseList } from "@/lib/filters";
import { usePreview } from "@/state/preview";
import { useAssign } from "./use-assign";

const SORT_BY: Record<string, (incident: Incident) => string | number> = {
  title: ({ title }) => title,
  // The list of severities starts with the worst.
  severity: ({ severity }) => -SEVERITIES.indexOf(severity),
  status: ({ status }) => INCIDENT_STATUSES.indexOf(status),
  detected: ({ firstDetectedAt }) => firstDetectedAt,
  activity: ({ lastActivityAt }) => lastActivityAt,
};

/** Each tab with the statuses it holds. "Needs work" is what the dashboard counts as open. */
const TABS: { value: string; label: string; statuses: IncidentStatus[] }[] = [
  { value: "all", label: "All", statuses: [...INCIDENT_STATUSES] },
  { value: "active", label: "Needs work", statuses: OPEN_INCIDENT_STATUSES },
  ...INCIDENT_STATUSES.map((status) => ({ value: status, label: incidentStatusLabel[status], statuses: [status] })),
];

const findTab = (statuses: IncidentStatus[]) =>
  TABS.find((tab) => tab.statuses.join() === statuses.join())?.value ?? "all";

export function IncidentsView() {
  const { scope } = useScope();
  const { params, change } = useUrlFilters();
  const { member, can } = usePermissions();
  const { data: team } = useQuery(queries.team());
  const { record, show } = usePreview();
  const { assign, isPending } = useAssign();

  const search = params.get("q")?.trim() ?? "";
  const severities = parseList(params.get("severity"), SEVERITIES);
  const tab = findTab(parseList(params.get("status"), INCIDENT_STATUSES));
  const [draft, setDraft] = useSearchDraft(search, (q) => change({ q }));

  // Loaded for every status at once, so the tabs can say how many each of them holds.
  const query = useQuery(queries.incidents({ scope, search: search || undefined, severities }));
  const inTab = (value: string) => {
    const { statuses } = TABS.find((candidate) => candidate.value === value)!;
    return query.data?.filter(({ status }) => statuses.includes(status));
  };
  const table = useTable(inTab(tab), { sortBy: SORT_BY, initialSort: { key: "detected", direction: "desc" }, pageSize: 25 });

  const columns: Column<Incident>[] = [
    {
      id: "title",
      header: "Incident",
      primary: true,
      sortable: "asc",
      cell: ({ title }) => title,
    },
    { id: "id", header: "ID", cell: ({ id }) => <Mono className="whitespace-nowrap">{id}</Mono> },
    { id: "application", header: "Application", cell: ({ applicationId }) => <AppName id={applicationId} /> },
    { id: "severity", header: "Severity", sortable: "desc", cell: ({ severity }) => <Severity severity={severity} /> },
    { id: "status", header: "Status", sortable: "asc", cell: ({ status }) => <IncidentStatusText status={status} /> },
    {
      id: "detected",
      header: "First detected",
      sortable: "desc",
      cell: ({ firstDetectedAt }) => <RelativeTime iso={firstDetectedAt} />,
    },
    {
      id: "activity",
      header: "Last activity",
      sortable: "desc",
      cell: ({ lastActivityAt }) => <RelativeTime iso={lastActivityAt} />,
    },
    {
      id: "investigator",
      header: "Investigator",
      className: "whitespace-nowrap",
      cell: ({ assigneeId }) =>
        team?.find(({ id }) => id === assigneeId)?.name ?? <span className="text-muted">Nobody yet</span>,
    },
    {
      id: "actions",
      header: "Actions",
      cell: (incident) => (
        <span className="-my-1 flex items-center gap-1 @3xl:justify-end">
          {!incident.assigneeId && member && can("incident.triage", incident.applicationId) && (
            <IconButton
              icon={UserPlus}
              size="sm"
              label={`Assign ${incident.id} to me`}
              disabled={isPending}
              onClick={() => assign(incident, member)}
            />
          )}
          <IconButton
            icon={PanelRightOpen}
            size="sm"
            label={`Quick look at ${incident.id}`}
            onClick={() => show({ kind: "incident", id: incident.id, applicationId: incident.applicationId })}
          />
        </span>
      ),
    },
  ];
  const shared = {
    caption: "Security incidents",
    columns,
    rowKey: ({ id }: Incident) => id,
    hrefFor: ({ id }: Incident) => `/incidents/${id}` as Route,
    sort: table.sort,
    onSortChange: table.onSortChange,
  };
  const reset = () => change({ q: undefined, severity: undefined });
  return (
    <div className="grid grid-cols-1 gap-4">
      <PageHeader
        title="Security Incidents"
        description={
          <>
            Cases that somebody investigates. One incident can hold many events, and most{" "}
            <Link href="/activity" className="text-accent underline decoration-accent/40 underline-offset-3">
              events
            </Link>{" "}
            never become one.
          </>
        }
        tags={<DemoTag />}
      />
      <Tabs
        label="Incidents by status"
        value={tab}
        onValueChange={(value) => {
          const { statuses } = TABS.find((candidate) => candidate.value === value)!;
          change({ status: value === "all" ? undefined : statuses });
        }}
        tabs={TABS.map(({ value, label }) => ({ value, label, count: inTab(value)?.length }))}
      >
        <Panel title="Incidents" description="Whatever the time range" flush>
          <div className="grid gap-2 border-b border-line p-3">
            <div className="flex flex-wrap gap-2">
              <SearchInput
                label="Search incidents"
                placeholder="Title, id, address, note…"
                value={draft}
                onValueChange={setDraft}
                className="w-full sm:w-64"
              />
              <MultiSelect
                label="Severity"
                value={severities}
                onValueChange={(severity) => change({ severity })}
                options={SEVERITIES.map((value) => ({ value, label: severityLabel[value] }))}
              />
            </div>
            <FilterChips
              onReset={reset}
              filters={[
                ...(search
                  ? [{ id: "q", label: "Search", value: search, onRemove: () => change({ q: undefined }) }]
                  : []),
                ...severities.map((severity) => ({
                  id: severity,
                  label: "Severity",
                  value: severityLabel[severity],
                  onRemove: () => change({ severity: severities.filter((other) => other !== severity) }),
                })),
              ]}
            />
          </div>
          <QueryView query={query} skeleton={<DataTable {...shared} rows={undefined} empty={null} />}>
            {() => (
              <DataTable
                {...shared}
                rows={table.rows}
                openKey={record?.kind === "incident" ? record.id : undefined}
                empty={
                  search || severities.length > 0 ? (
                    <EmptyState
                      icon={SearchX}
                      title="No incidents match these filters"
                      action={<Button onClick={reset}>Reset filters</Button>}
                    >
                      Remove a filter, or look in another tab.
                    </EmptyState>
                  ) : (
                    <EmptyState icon={ShieldCheck} title="No incidents here">
                      New incidents appear by themselves when a rule raises one. You can also open one from an event in
                      Live Activity.
                    </EmptyState>
                  )
                }
                footer={<Pagination noun="incidents" {...table.pagination} />}
              />
            )}
          </QueryView>
        </Panel>
      </Tabs>
    </div>
  );
}
