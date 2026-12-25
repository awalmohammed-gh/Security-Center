"use client";

import { useQuery } from "@tanstack/react-query";
import { ActivityChart } from "@/components/charts/activity-chart";
import { SeverityBreakdown } from "@/components/charts/breakdowns";
import { ChartPanel } from "@/components/charts/chart-panel";
import { PageHeader, Panel } from "@/components/ui/panel";
import { QueryView, Skeleton } from "@/components/ui/states";
import { DemoTag } from "@/components/ui/tag";
import { TimeRangePicker } from "@/components/ui/time-range-picker";
import { queries, useScope } from "@/hooks/queries";
import { ActiveIncidents } from "./active-incidents";
import { ApplicationHealth } from "./application-health";
import { Attention } from "./attention";
import { ExportMenu } from "./export-menu";
import { KeyFigures } from "./key-figures";
import { RecentActivity } from "./recent-activity";
import { RefreshButton } from "./refresh-button";

/** An open dashboard keeps its time range moving, even when nobody touches it. */
const KEEP_CURRENT = { refetchInterval: 60_000 };

export function DashboardView() {
  const { scope, timeRange, setTimeRange } = useScope();
  const overview = useQuery({ ...queries.overview(scope, timeRange), ...KEEP_CURRENT });
  const activity = useQuery({ ...queries.activity(scope, timeRange), ...KEEP_CURRENT });
  return (
    <div className="grid grid-cols-1 gap-4">
      <PageHeader
        title="Security Overview"
        description="Monitor security events, investigate threats, and manage protection across your connected applications."
        tags={<DemoTag />}
        actions={
          <>
            <RefreshButton updatedAt={overview.dataUpdatedAt} />
            <TimeRangePicker value={timeRange} onValueChange={setTimeRange} />
            <ExportMenu />
          </>
        }
      />
      <Attention />
      <KeyFigures query={overview} />
      {/* The columns follow the space beside the sidebar, not the size of the screen. */}
      <div className="@container">
        <div className="grid grid-cols-1 gap-4 @4xl:grid-cols-[minmax(0,1fr)_20rem]">
          {/* Two separate stacks, so a short panel leaves no gap under it. */}
          <div className="grid min-w-0 grid-cols-1 content-start gap-4">
            <ChartPanel
              title="Security activity"
              description="Events that point to an attack, or to a response"
              query={activity}
            >
              {(buckets, view) => <ActivityChart buckets={buckets} view={view} />}
            </ChartPanel>
            <ActiveIncidents scope={scope} />
          </div>
          <div className="grid min-w-0 grid-cols-1 content-start gap-4">
            <Panel title="Open incidents by severity" description="Right now, whatever the time range">
              <QueryView query={overview} skeleton={<Skeleton className="h-41 rounded-md" />}>
                {({ incidents }) => (
                  <SeverityBreakdown
                    counts={incidents.bySeverity}
                    hrefFor={(severity) => `/incidents?status=open,investigating&severity=${severity}`}
                  />
                )}
              </QueryView>
            </Panel>
            <ApplicationHealth scope={scope} />
          </div>
        </div>
      </div>
      <RecentActivity scope={scope} range={timeRange} />
    </div>
  );
}
