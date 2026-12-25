"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { AppWindow, Ban, HeartPulse, LogOut, ShieldAlert, Zap } from "lucide-react";
import { Metric, MetricStrip } from "@/components/security/metrics";
import { QueryView } from "@/components/ui/states";
import { monitoringStatusLabel } from "@/domain/labels";
import type { MonitoringStatus } from "@/domain/types";
import { formatNumber, percentChange } from "@/lib/format";
import type { OverviewMetrics } from "@/services/contracts";

export function KeyFigures({ query }: { query: UseQueryResult<OverviewMetrics> }) {
  return (
    // The strip brings its own frame. An error in its place needs one too.
    <div className="has-[>[role=alert]:only-child]:rounded-lg has-[>[role=alert]:only-child]:border has-[>[role=alert]:only-child]:border-line has-[>[role=alert]:only-child]:bg-surface">
      <QueryView query={query} skeleton={<Figures />}>
        {(metrics) => <Figures metrics={metrics} />}
      </QueryView>
    </div>
  );
}

/** "1 delayed, 1 degraded", leaving out what does not occur. */
const describe = (counts: OverviewMetrics["applications"], statuses: MonitoringStatus[]) =>
  statuses
    .filter((status) => counts[status] > 0)
    .map((status) => `${counts[status]} ${monitoringStatusLabel[status].toLowerCase()}`)
    .join(", ");

/** Without metrics it shows the same layout with placeholders. */
function Figures({ metrics }: { metrics?: OverviewMetrics }) {
  const change = metrics && percentChange(metrics.events.total, metrics.events.previous);
  return (
    <MetricStrip label="Key figures">
      <Connected applications={metrics?.applications} />
      <Metric
        icon={Zap}
        label="Security events"
        href="/activity"
        value={metrics && formatNumber(metrics.events.total)}
        change={typeof change === "number" ? { percent: change, versus: "previous period" } : undefined}
        detail={metrics && change === null && "No earlier period to compare with"}
      />
      <Metric
        icon={ShieldAlert}
        label="Open incidents"
        href="/incidents?status=open,investigating"
        value={metrics && formatNumber(metrics.incidents.open)}
        detail={metrics && `${metrics.incidents.bySeverity.critical} critical, ${metrics.incidents.bySeverity.high} high`}
      />
      <Metric
        icon={Ban}
        label="Blocked or challenged"
        href="/activity?outcome=blocked,challenged,rate_limited"
        value={metrics && formatNumber(metrics.handledRequests)}
        detail="Requests, rate-limited ones included. Confirmed only"
      />
      <Metric
        icon={LogOut}
        label="Revoked sessions"
        href="/sessions?status=revoked"
        value={metrics && formatNumber(metrics.revokedSessions)}
        detail="Confirmed by the application"
      />
      <Health applications={metrics?.applications} />
    </MetricStrip>
  );
}

const CONNECTED: MonitoringStatus[] = ["operational", "delayed", "degraded"];
const connectedCount = (counts: OverviewMetrics["applications"]) =>
  CONNECTED.reduce((sum, status) => sum + counts[status], 0);

/** Which applications have a working connection at all. */
function Connected({ applications }: { applications?: OverviewMetrics["applications"] }) {
  return (
    <Metric
      icon={AppWindow}
      label="Connected applications"
      href="/applications"
      value={applications && `${connectedCount(applications)} of ${applications.total}`}
      detail={applications && (describe(applications, ["disconnected", "not_configured"]) || "Every registered one")}
    />
  );
}

/** How well the connected ones report. Says nothing about how secure they are. */
function Health({ applications }: { applications?: OverviewMetrics["applications"] }) {
  const connected = applications ? connectedCount(applications) : 0;
  const problems = applications && describe(applications, ["delayed", "degraded"]);
  return (
    <Metric
      icon={HeartPulse}
      label="Monitoring health"
      href="/health"
      value={applications && (connected ? `${applications.operational} of ${connected}` : "None")}
      detail={applications && (connected ? `Operational${problems ? `, ${problems}` : ""}` : "Nothing is reporting")}
    />
  );
}
