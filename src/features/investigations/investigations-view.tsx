"use client";

import { useQuery } from "@tanstack/react-query";
import { History, SearchX } from "lucide-react";
import Link from "next/link";
import { AppName } from "@/components/security/application";
import { Severity } from "@/components/security/severity";
import { ActionStatusText, IncidentStatusText } from "@/components/security/status";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchInput } from "@/components/ui/field";
import { PageHeader, Panel } from "@/components/ui/panel";
import { MultiSelect } from "@/components/ui/select";
import { QueryView, Skeleton } from "@/components/ui/states";
import { DemoTag, FilterChips } from "@/components/ui/tag";
import { Mono, Timestamp } from "@/components/ui/text";
import { CLOSED_INCIDENT_STATUSES } from "@/domain/incidents";
import { incidentStatusLabel, responseLabel, severityLabel } from "@/domain/labels";
import { SEVERITIES, type Incident, type ResponseAction } from "@/domain/types";
import { queries, useScope } from "@/hooks/queries";
import { useTable } from "@/hooks/use-table";
import { useSearchDraft, useUrlFilters } from "@/hooks/use-url-filters";
import { parseList } from "@/lib/filters";
import { formatDuration } from "@/lib/format";

const SORT_BY = { closed: ({ closedAt = "" }: Incident) => closedAt };

/** Finished cases, so the next similar one does not start from nothing. */
export function InvestigationsView() {
  const { scope } = useScope();
  const { params, change } = useUrlFilters();
  const search = params.get("q")?.trim() ?? "";
  const results = parseList(params.get("result"), CLOSED_INCIDENT_STATUSES);
  const severities = parseList(params.get("severity"), SEVERITIES);
  const [draft, setDraft] = useSearchDraft(search, (q) => change({ q }));

  const query = useQuery(
    queries.incidents({
      scope,
      search: search || undefined,
      severities,
      statuses: results.length > 0 ? results : CLOSED_INCIDENT_STATUSES,
    }),
  );
  const { data: actions } = useQuery(queries.actions(scope));
  const { data: team } = useQuery(queries.team());
  const { rows = [], pagination } = useTable(query.data, {
    sortBy: SORT_BY,
    initialSort: { key: "closed", direction: "desc" },
  });
  const reset = () => change({ q: undefined, result: undefined, severity: undefined });
  const filtered = search !== "" || results.length > 0 || severities.length > 0;
  return (
    <div className="grid grid-cols-1 gap-4">
      <PageHeader
        title="Investigation History"
        description="Closed incidents, with what was found and what was done about it."
        tags={<DemoTag />}
      />
      <Panel title="Closed incidents" description="Whatever the time range, last closed first" flush>
        <div className="grid gap-2 border-b border-line p-3">
          <div className="flex flex-wrap gap-2">
            <SearchInput
              label="Search investigations"
              placeholder="Finding, note, address, id…"
              value={draft}
              onValueChange={setDraft}
              className="w-full sm:w-72"
            />
            <MultiSelect
              label="Result"
              value={results}
              onValueChange={(result) => change({ result })}
              options={CLOSED_INCIDENT_STATUSES.map((value) => ({ value, label: incidentStatusLabel[value] }))}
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
              ...(search ? [{ id: "q", label: "Search", value: search, onRemove: () => change({ q: undefined }) }] : []),
              ...results.map((result) => ({
                id: result,
                label: "Result",
                value: incidentStatusLabel[result],
                onRemove: () => change({ result: results.filter((other) => other !== result) }),
              })),
              ...severities.map((severity) => ({
                id: severity,
                label: "Severity",
                value: severityLabel[severity],
                onRemove: () => change({ severity: severities.filter((other) => other !== severity) }),
              })),
            ]}
          />
        </div>
        <QueryView query={query} skeleton={<Skeleton className="m-4 h-96 rounded-md" />}>
          {({ length }) =>
            length > 0 ? (
              <>
                <ul aria-label="Closed incidents" className="divide-y divide-line">
                  {rows.map((incident) => (
                    <li key={incident.id}>
                      <Case
                        incident={incident}
                        investigator={team?.find(({ id }) => id === incident.assigneeId)?.name}
                        actions={actions?.filter(({ incidentId }) => incidentId === incident.id)}
                      />
                    </li>
                  ))}
                </ul>
                <Pagination noun="investigations" {...pagination} />
              </>
            ) : filtered ? (
              <EmptyState
                icon={SearchX}
                title="No investigation matches"
                action={<Button onClick={reset}>Reset filters</Button>}
              >
                Findings, notes, addresses, accounts and titles were searched.
              </EmptyState>
            ) : (
              <EmptyState icon={History} title="No closed incidents yet">
                An incident appears here once it is resolved or marked as a false positive.
              </EmptyState>
            )
          }
        </QueryView>
      </Panel>
    </div>
  );
}

interface CaseProps {
  incident: Incident;
  investigator?: string;
  /** Undefined while loading. */
  actions?: ResponseAction[];
}

function Case({ incident, investigator, actions }: CaseProps) {
  const { id, title, applicationId, severity, status, resolution, notes, closedAt, firstDetectedAt } = incident;
  const latest = notes.at(-1);
  return (
    <article aria-labelledby={`case-${id}`} className="@container px-4 py-4 text-data">
      <div className="grid grid-cols-1 gap-x-8 gap-y-3 @4xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 content-start gap-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <h3 id={`case-${id}`} className="text-panel">
              <Link href={`/incidents/${id}`} className="rounded-sm hover:text-accent">
                {title}
              </Link>
            </h3>
            <Mono className="text-muted">{id}</Mono>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-secondary">
            <IncidentStatusText status={status} />
            <Severity severity={severity} />
            <AppName id={applicationId} />
          </div>
          <p>
            <span className="text-muted">Finding: </span>
            {resolution ?? "Nothing was written down."}
          </p>
          {latest && (
            <p className="text-secondary">
              <span className="text-muted">
                {notes.length === 1 ? "Note" : `Latest of ${notes.length} notes`}, {latest.authorName}:{" "}
              </span>
              {latest.content}
            </p>
          )}
        </div>
        <div className="grid content-start gap-1.5 text-secondary">
          {closedAt && (
            <p>
              Closed <Timestamp iso={closedAt} />
            </p>
          )}
          {closedAt && (
            <p>
              After {formatDuration((Date.parse(closedAt) - Date.parse(firstDetectedAt)) / 60_000)}
              {investigator && `, by ${investigator}`}
            </p>
          )}
          {actions?.length === 0 && <p className="text-muted">No response action was needed.</p>}
          {actions && actions.length > 0 && (
            <ul aria-label="Responses" className="grid gap-1">
              {actions.map((action) => (
                <li key={action.id} className="flex flex-wrap items-center gap-x-2">
                  {responseLabel[action.kind]}: <ActionStatusText status={action.status} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </article>
  );
}
