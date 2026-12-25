import { monitoringStatusLabel, incidentStatusLabel, seriesLabel, severityLabel } from "@/domain/labels";
import { can } from "@/domain/permissions";
import {
  ACTIVITY_SERIES,
  OPEN_INCIDENT_STATUSES,
  SEVERITIES,
  type ApplicationScope,
  type EventOutcome,
  type MonitoringStatus,
} from "@/domain/types";
import { bucketSize } from "@/lib/time-range";
import type {
  ActivityBucket,
  DateWindow,
  OverviewMetrics,
  OverviewReport,
  ReportTable,
  SecurityCenterService,
} from "../contracts";
import { inWindow, type MockContext } from "./context";
import { HISTORY_DAYS } from "./database";

const HANDLED: EventOutcome[] = ["blocked", "challenged", "rate_limited"];
const zeroes = <K extends string>(keys: readonly K[]) =>
  Object.fromEntries(keys.map((key) => [key, 0])) as Record<K, number>;

/** Every number is counted from the same records the tables show, so they always agree. */
export function createAnalyticsApi(ctx: MockContext): SecurityCenterService["analytics"] {
  return {
    overview: (scope, window) => ctx.read(() => countOverview(ctx, scope, window)),
    activity: (scope, window) => ctx.read(() => countActivity(ctx, scope, window)),
    export: ({ report, scope, window }) =>
      ctx.write(["audit"], () => {
        const visible = ctx.inScope(scope);
        const { db } = ctx;
        // A member with a single application exports that one, even when "all" is chosen.
        const [only, ...others] = db.applications.filter((a) => visible(a.id));
        const applicationId = others.length === 0 ? only?.id : undefined;
        const target = `Security overview, ${REPORT_NAMES[report]}`;
        if (!can(ctx.actor(), "report.export")) {
          ctx.refuse("Report export", applicationId, target, "Your role does not allow exporting reports.");
        }
        ctx.audit({ action: "Report exported", applicationId, target, result: "success" });
        return buildReport(ctx, report, scope, window);
      }),
  };
}

function countOverview(ctx: MockContext, scope: ApplicationScope, window: DateWindow): OverviewMetrics {
  const { db } = ctx;
  const visible = ctx.inScope(scope);
  const from = Date.parse(window.from);
  const span = Date.parse(window.to) - from;
  const previous = {
    from: new Date(from - span).toISOString(),
    to: new Date(from - 1).toISOString(),
  };
  // Without a full earlier period, a comparison would be misleading.
  const hasPrevious = from - span >= db.epoch - HISTORY_DAYS * 86_400_000;

  const applications: OverviewMetrics["applications"] = {
    total: 0,
    ...zeroes(["operational", "delayed", "degraded", "disconnected", "not_configured"]),
  };
  for (const app of db.applications) {
    if (!visible(app.id)) continue;
    applications.total++;
    applications[app.monitoringStatus]++;
  }

  let total = 0;
  let earlier = 0;
  let handledRequests = 0;
  for (const event of db.events) {
    if (!visible(event.applicationId)) continue;
    if (inWindow(event.occurredAt, window)) {
      total++;
      if (HANDLED.includes(event.outcome)) handledRequests++;
    } else if (hasPrevious && inWindow(event.occurredAt, previous)) {
      earlier++;
    }
  }

  const bySeverity = zeroes(SEVERITIES);
  const open = db.incidents.filter(
    (i) => visible(i.applicationId) && OPEN_INCIDENT_STATUSES.includes(i.status),
  );
  for (const incident of open) bySeverity[incident.severity]++;

  return {
    applications,
    events: { total, previous: hasPrevious ? earlier : null },
    incidents: { open: open.length, bySeverity },
    handledRequests,
    revokedSessions: db.sessions.filter(
      (s) => visible(s.applicationId) && s.revokedAt && inWindow(s.revokedAt, window),
    ).length,
    pendingApprovals: db.actions.filter(
      (a) => visible(a.applicationId) && a.status === "awaiting_approval",
    ).length,
  };
}

function countActivity(ctx: MockContext, scope: ApplicationScope, window: DateWindow): ActivityBucket[] {
  const visible = ctx.inScope(scope);
  const from = Date.parse(window.from);
  const to = Date.parse(window.to);
  const step = bucketSize(window);
  // Buckets start at the window, not at round clock times, so every bar
  // covers the same span and the bars add up to the totals on the page.
  const buckets: ActivityBucket[] = [];
  for (let start = from; start < to; start += step) {
    buckets.push({
      start: new Date(start).toISOString(),
      end: new Date(Math.min(start + step, to)).toISOString(),
      counts: zeroes(ACTIVITY_SERIES),
    });
  }
  for (const event of ctx.db.events) {
    if (!event.series || !visible(event.applicationId) || !inWindow(event.occurredAt, window)) continue;
    const index = Math.floor((Date.parse(event.occurredAt) - from) / step);
    buckets[Math.min(index, buckets.length - 1)].counts[event.series]++;
  }
  return buckets;
}

const REPORT_NAMES: Record<OverviewReport, string> = {
  figures: "key figures",
  activity: "activity over time",
  incidents: "open incidents",
};

function buildReport(
  ctx: MockContext,
  report: OverviewReport,
  scope: ApplicationScope,
  window: DateWindow,
): ReportTable {
  const { db } = ctx;
  const name = (id: string) => db.application(id)?.name ?? id;
  const table: Record<OverviewReport, () => Pick<ReportTable, "columns" | "rows">> = {
    figures() {
      const { applications, events, incidents, ...counted } = countOverview(ctx, scope, window);
      const { total, ...byStatus } = applications;
      const statuses = Object.entries(byStatus) as [MonitoringStatus, number][];
      const now = "Right now";
      const period = `${window.from} to ${window.to}`;
      return {
        columns: ["Figure", "Value", "Period (UTC)"],
        rows: [
          ["Registered applications", total, now],
          ...statuses.map(([status, count]) => [`Applications: ${monitoringStatusLabel[status]}`, count, now]),
          ["Security events", events.total, period],
          ["Requests blocked, challenged or rate limited, confirmed", counted.handledRequests, period],
          ["Revoked sessions, confirmed", counted.revokedSessions, period],
          ["Open incidents", incidents.open, now],
          ...SEVERITIES.map((level) => [`Open incidents: ${severityLabel[level]}`, incidents.bySeverity[level], now]),
          ["Requests waiting for approval", counted.pendingApprovals, now],
        ],
      };
    },
    activity: () => ({
      columns: ["From (UTC)", "To (UTC)", ...ACTIVITY_SERIES.map((series) => seriesLabel[series])],
      rows: countActivity(ctx, scope, window).map(({ start, end, counts }) => [
        start,
        end,
        ...ACTIVITY_SERIES.map((series) => counts[series]),
      ]),
    }),
    incidents() {
      const visible = ctx.inScope(scope);
      return {
        columns: ["Incident", "Title", "Application", "Severity", "Status", "First detected (UTC)", "Last activity (UTC)", "Investigator"],
        rows: db.incidents
          .filter((i) => visible(i.applicationId) && OPEN_INCIDENT_STATUSES.includes(i.status))
          .map((i) => [
            i.id,
            i.title,
            name(i.applicationId),
            severityLabel[i.severity],
            incidentStatusLabel[i.status],
            i.firstDetectedAt,
            i.lastActivityAt,
            i.assigneeId ? db.memberName(i.assigneeId) : "Unassigned",
          ]),
      };
    },
  };
  const { columns, rows } = table[report]();
  const { applicationScope } = ctx.actor();
  const place =
    scope !== "all" ? name(scope) : applicationScope === "all" ? "All applications" : applicationScope.map(name).join(", ");
  return {
    fileName: `rexal-demo-${report}-${place}-${db.nowIso().slice(0, 10)}`.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    // On every row, so the label stays when rows are copied elsewhere.
    columns: [...columns, "Scope", "Data"],
    rows: rows.map((row) => [...row, place, "Simulated"]),
  };
}
