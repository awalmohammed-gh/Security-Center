import { ACTIVITY_SERIES, SEVERITIES, type EventOutcome } from "@/domain/types";
import { bucketSize } from "@/lib/time-range";
import type { ActivityBucket, OverviewMetrics, SecurityCenterService } from "../contracts";
import { inWindow, type MockContext } from "./context";
import { HISTORY_DAYS } from "./database";

const HANDLED: EventOutcome[] = ["blocked", "challenged", "rate_limited"];
const zeroes = <K extends string>(keys: readonly K[]) =>
  Object.fromEntries(keys.map((key) => [key, 0])) as Record<K, number>;

/** Every number is counted from the same records the tables show, so they always agree. */
export function createAnalyticsApi(ctx: MockContext): SecurityCenterService["analytics"] {
  return {
    overview: (scope, window) =>
      ctx.read(() => {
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
          (i) => visible(i.applicationId) && (i.status === "open" || i.status === "investigating"),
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
      }),

    activity: (scope, window) =>
      ctx.read(() => {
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
      }),
  };
}
