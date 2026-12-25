"use client";

import { useQuery } from "@tanstack/react-query";
import { AppName } from "@/components/security/application";
import { SeverityIcon } from "@/components/security/severity";
import { MonitoringStatusText, StatusGlyph } from "@/components/security/status";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/states";
import { RelativeTime } from "@/components/ui/text";
import { severityLabel } from "@/domain/labels";
import { EVENT_SEVERITIES } from "@/domain/types";
import { RecordLink } from "@/features/records/record-link";
import { queries, useScope } from "@/hooks/queries";
import { formatNumber, formatTime } from "@/lib/format";
import type { EventSummary } from "@/services/contracts";

interface ActivityStatusProps {
  pausedAt?: string;
  /** Events that arrived since the pause and match the filters. */
  waiting?: number;
  onResume: () => void;
  /** Undefined while loading, or when it could not be loaded. */
  summary?: EventSummary;
  /** The latest request failed, so nothing on the page is live. */
  failed: boolean;
}

/** Whether the list moves, who is reporting, and how much there is. */
export function ActivityStatus({ pausedAt, waiting, onResume, summary, failed }: ActivityStatusProps) {
  return (
    <section aria-label="Monitoring status" className="rounded-lg border border-line bg-surface text-data">
      <div className="flex min-h-12 flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2">
        {pausedAt ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-2 font-medium">
              <StatusGlyph shape="over" className="text-warn" />
              Display paused at {formatTime(pausedAt)}
            </span>
            <span className="text-secondary">Events still arrive and are kept.</span>
            {waiting ? (
              <Button size="sm" onClick={onResume}>
                Show {formatNumber(waiting)} new {waiting === 1 ? "event" : "events"}
              </Button>
            ) : (
              <span className="text-muted">Nothing new yet</span>
            )}
          </div>
        ) : failed ? (
          <span className="inline-flex items-center gap-2 font-medium">
            <StatusGlyph shape="failed" className="text-crit" />
            Not updating. New events cannot be loaded
          </span>
        ) : (
          <span className="inline-flex items-center gap-2 font-medium">
            <StatusGlyph shape="underway" className="text-accent" />
            Updating as events arrive
          </span>
        )}
        <Reporting />
      </div>
      <Volume summary={summary} failed={failed} />
    </section>
  );
}

/** A quiet list only means something when the applications are reporting. */
function Reporting() {
  const { scope } = useScope();
  const { data } = useQuery(queries.applications());
  if (!data) return <Skeleton className="w-64" />;
  const applications = data.filter(({ id }) => scope === "all" || scope === id);
  const reporting = applications.filter(({ monitoringStatus }) =>
    ["operational", "delayed", "degraded"].includes(monitoringStatus),
  );
  const last = applications.flatMap(({ lastEventAt }) => lastEventAt ?? []).sort().at(-1);
  const problems = applications.filter(({ monitoringStatus }) => monitoringStatus !== "operational");
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-1.5 text-secondary">
      {scope === "all" && (
        <span>
          {reporting.length} of {applications.length} applications reporting
        </span>
      )}
      {last && (
        <span>
          Last event <RelativeTime iso={last} />
        </span>
      )}
      <ul aria-label="Applications to be aware of" className="contents">
        {problems.map(({ id, name, monitoringStatus }) => (
          <li key={id} className="flex items-center gap-2">
            {scope === "all" ? (
              <RecordLink record={{ kind: "application", id, applicationId: id }}>{name}</RecordLink>
            ) : (
              <AppName id={id} />
            )}
            <MonitoringStatusText status={monitoringStatus} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The size of the filtered list, in the chosen time range. */
function Volume({ summary, failed }: Pick<ActivityStatusProps, "summary" | "failed">) {
  const number = (value: number | undefined) =>
    value === undefined && failed ? (
      <span className="text-muted">Unknown</span>
    ) : value === undefined ? (
      <Skeleton className="inline-block w-8 align-middle" />
    ) : (
      <span className="font-medium text-ink tabular-nums">{formatNumber(value)}</span>
    );
  return (
    <dl
      aria-label="Volume"
      className="flex flex-wrap gap-x-6 gap-y-1.5 border-t border-line px-4 py-2.5 text-secondary *:flex *:items-center *:gap-1.5"
    >
      <div>
        <dt>Events</dt>
        <dd>{number(summary?.total)}</dd>
      </div>
      {EVENT_SEVERITIES.map((severity) => (
        <div key={severity}>
          <dt className="flex items-center gap-1.5">
            <SeverityIcon severity={severity} />
            {severityLabel[severity]}
          </dt>
          <dd>{number(summary?.bySeverity[severity])}</dd>
        </div>
      ))}
      <div>
        <dt>Refused or limited</dt>
        <dd>{number(summary?.refused)}</dd>
      </div>
      <div>
        <dt>Source addresses</dt>
        <dd>{number(summary?.sources)}</dd>
      </div>
    </dl>
  );
}
