"use client";

import { useQuery } from "@tanstack/react-query";
import { AppWindow, Ban, Layers, SearchX, ShieldAlert, Zap } from "lucide-react";
import { useState } from "react";
import { ActivityChart } from "@/components/charts/activity-chart";
import { BarList, SeverityBreakdown } from "@/components/charts/breakdowns";
import { ChartPanel } from "@/components/charts/chart-panel";
import { AppName } from "@/components/security/application";
import { Metric, MetricStrip } from "@/components/security/metrics";
import { Severity } from "@/components/security/severity";
import { Button } from "@/components/ui/button";
import { DataTable, Pagination, type Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchInput } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { MultiSelect, Select } from "@/components/ui/select";
import { QueryView, Skeleton } from "@/components/ui/states";
import { FilterChips } from "@/components/ui/tag";
import { Mono, Timestamp } from "@/components/ui/text";
import { TimeRangePicker } from "@/components/ui/time-range-picker";
import { categoryLabel, outcomeLabel, severityLabel } from "@/domain/labels";
import {
  EVENT_CATEGORIES,
  EVENT_SEVERITIES,
  type ApplicationScope,
  type EventCategory,
  type EventSeverity,
  type SecurityEvent,
} from "@/domain/types";
import { queries, useScope } from "@/hooks/queries";
import { useDebounced } from "@/hooks/use-debounced";
import type { Sort } from "@/hooks/use-table";
import { formatNumber, percentChange } from "@/lib/format";
import type { EventSortKey } from "@/services/contracts";

export function Data() {
  const { scope, setScope, timeRange, setTimeRange } = useScope();
  const { data: applications = [] } = useQuery(queries.applications());
  const overview = useQuery(queries.overview(scope, timeRange));
  const activity = useQuery(queries.activity(scope, timeRange));
  const sources = useQuery(queries.networkSources(scope));

  const metrics = overview.data;
  const change = metrics && percentChange(metrics.events.total, metrics.events.previous);
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Select
          label="Application"
          value={scope}
          onValueChange={setScope}
          options={[
            { value: "all", label: "All applications" },
            ...applications.map(({ id, name }) => ({ value: id, label: name })),
          ]}
          className="w-52"
        />
        <TimeRangePicker value={timeRange} onValueChange={setTimeRange} />
      </div>
      <MetricStrip label="Key figures">
        <Metric
          icon={AppWindow}
          label="Applications"
          value={metrics && formatNumber(metrics.applications.total)}
          detail={metrics && `${metrics.applications.operational} operational, ${metrics.applications.disconnected} disconnected`}
        />
        <Metric
          icon={Zap}
          label="Security events"
          value={metrics && formatNumber(metrics.events.total)}
          change={typeof change === "number" ? { percent: change, versus: "previous period" } : undefined}
        />
        <Metric
          icon={ShieldAlert}
          label="Open incidents"
          value={metrics && formatNumber(metrics.incidents.open)}
          detail={
            metrics && `${metrics.incidents.bySeverity.critical} critical, ${metrics.incidents.bySeverity.high} high`
          }
        />
        <Metric
          icon={Ban}
          label="Blocked or challenged"
          value={metrics && formatNumber(metrics.handledRequests)}
          detail="Confirmed by a provider"
        />
        <Metric
          icon={Layers}
          label="Revoked sessions"
          value={metrics && formatNumber(metrics.revokedSessions)}
          detail="Confirmed by the application"
        />
        <Metric
          icon={ShieldAlert}
          label="Waiting for approval"
          value={metrics && formatNumber(metrics.pendingApprovals)}
          detail="Right now"
        />
      </MetricStrip>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <ChartPanel
          level={3}
          title="Security activity"
          description="Events that point to an attack, or to a response"
          query={activity}
        >
          {(buckets, view) => <ActivityChart buckets={buckets} view={view} />}
        </ChartPanel>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Panel level={3} title="Open incidents by severity">
            <QueryView query={overview} skeleton={<Skeleton className="h-39 rounded-md" />}>
              {({ incidents }) => <SeverityBreakdown counts={incidents.bySeverity} />}
            </QueryView>
          </Panel>
          <Panel level={3} title="Sources with most detections">
            <QueryView query={sources} skeleton={<Skeleton className="h-39 rounded-md" />}>
              {(items) =>
                items.length === 0 ? (
                  <EmptyState icon={SearchX} title="No sources to compare" />
                ) : (
                  <BarList
                    label="Detections by source"
                    items={items
                      .toSorted((a, b) => b.detections - a.detections)
                      .slice(0, 4)
                      .map((source) => ({
                        id: `${source.applicationId}-${source.ip}`,
                        label: <Mono>{source.ip}</Mono>,
                        value: source.detections,
                      }))}
                  />
                )
              }
            </QueryView>
          </Panel>
        </div>
      </div>
      {/* A new application starts from the first page, without the filters of the last one. */}
      <Events key={scope} scope={scope} />
    </>
  );
}

const COLUMNS: Column<SecurityEvent>[] = [
  { id: "title", header: "Event", primary: true, cell: (event) => event.title },
  { id: "occurredAt", header: "Time", sortable: "desc", cell: (event) => <Timestamp iso={event.occurredAt} /> },
  { id: "applicationId", header: "Application", sortable: "asc", cell: (event) => <AppName id={event.applicationId} /> },
  { id: "category", header: "Category", sortable: "asc", wideOnly: true, cell: (event) => categoryLabel[event.category] },
  { id: "severity", header: "Severity", sortable: "desc", cell: (event) => <Severity severity={event.severity} /> },
  { id: "outcome", header: "Outcome", sortable: "asc", cell: (event) => outcomeLabel[event.outcome] },
  {
    id: "sourceIp",
    header: "Source IP",
    cell: (event) => (event.sourceIp ? <Mono>{event.sourceIp}</Mono> : <span className="text-muted">None</span>),
  },
];

const NO_FILTERS = { search: "", categories: [] as EventCategory[], severities: [] as EventSeverity[] };

function Events({ scope }: { scope: ApplicationScope }) {
  const { timeRange } = useScope();
  const [filters, setFilters] = useState(NO_FILTERS);
  const [paging, setPaging] = useState({ page: 1, pageSize: 10 });
  const [sort, setSort] = useState<Sort>({ key: "occurredAt", direction: "desc" });
  const search = useDebounced(filters.search);
  const events = useQuery(
    queries.events({
      scope,
      range: timeRange,
      ...filters,
      search,
      ...paging,
      sort: { key: sort.key as EventSortKey, direction: sort.direction },
    }),
  );

  const change = (next: Partial<typeof NO_FILTERS>) => {
    setFilters((current) => ({ ...current, ...next }));
    setPaging((current) => ({ ...current, page: 1 }));
  };
  const table = {
    caption: "Security events",
    columns: COLUMNS,
    rowKey: (event: SecurityEvent) => event.id,
    sort,
    onSortChange: (next: Sort) => {
      setSort(next);
      setPaging((current) => ({ ...current, page: 1 }));
    },
  };
  return (
    <Panel level={3} title="Security events" flush>
      <div className="grid gap-2 border-b border-line p-3">
        <div className="flex flex-wrap gap-2">
          <SearchInput
            label="Search events"
            placeholder="Search events"
            value={filters.search}
            onValueChange={(value) => change({ search: value })}
            className="w-full sm:w-64"
          />
          <MultiSelect
            label="Category"
            value={filters.categories}
            onValueChange={(categories) => change({ categories })}
            options={EVENT_CATEGORIES.map((value) => ({ value, label: categoryLabel[value] }))}
          />
          <MultiSelect
            label="Severity"
            value={filters.severities}
            onValueChange={(severities) => change({ severities })}
            options={EVENT_SEVERITIES.map((value) => ({ value, label: severityLabel[value] }))}
          />
        </div>
        <FilterChips
          onReset={() => change(NO_FILTERS)}
          filters={[
            ...(filters.search
              ? [{ id: "search", label: "Search", value: filters.search, onRemove: () => change({ search: "" }) }]
              : []),
            ...filters.categories.map((category) => ({
              id: category,
              label: "Category",
              value: categoryLabel[category],
              onRemove: () => change({ categories: filters.categories.filter((c) => c !== category) }),
            })),
            ...filters.severities.map((severity) => ({
              id: severity,
              label: "Severity",
              value: severityLabel[severity],
              onRemove: () => change({ severities: filters.severities.filter((s) => s !== severity) }),
            })),
          ]}
        />
      </div>
      <QueryView query={events} skeleton={<DataTable {...table} rows={undefined} skeletonRows={10} empty={null} />}>
        {({ items, total }) => (
          <DataTable
            {...table}
            rows={items}
            empty={
              <EmptyState
                icon={SearchX}
                title="No events match"
                action={<Button onClick={() => change(NO_FILTERS)}>Reset filters</Button>}
              >
                Try fewer filters or a longer time range.
              </EmptyState>
            }
            footer={
              <Pagination
                noun="events"
                {...paging}
                total={total}
                onPageChange={(page) => setPaging((current) => ({ ...current, page }))}
                onPageSizeChange={(pageSize) => setPaging({ page: 1, pageSize })}
              />
            }
          />
        )}
      </QueryView>
    </Panel>
  );
}
