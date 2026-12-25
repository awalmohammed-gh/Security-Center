"use client";

import { useQuery } from "@tanstack/react-query";
import { AppIcon } from "@/components/security/application";
import { MonitoringStatusText, StatusGlyph } from "@/components/security/status";
import { Popover } from "@/components/ui/popover";
import { QueryView, Skeleton } from "@/components/ui/states";
import { RelativeTime } from "@/components/ui/text";
import { queries } from "@/hooks/queries";
import { cn } from "@/lib/cn";

/**
 * Two separate questions: does this console work, and do the applications
 * report to it. Neither says that an application is secure.
 */
export function HealthIndicator() {
  const health = useQuery(queries.health());
  const applications = useQuery(queries.applications());
  const responding = health.isSuccess;
  const label = health.isPending ? "Checking service" : responding ? "Service responding" : "Service not responding";
  return (
    <Popover
      label="Service health"
      className="w-80"
      trigger={
        <button
          type="button"
          aria-label={`Service health: ${label}`}
          className="flex h-9 shrink-0 items-center justify-center gap-2 rounded-md px-2.5 text-data text-secondary hover:bg-hover hover:text-ink pointer-coarse:h-11 pointer-coarse:min-w-11"
        >
          <HealthGlyph pending={health.isPending} responding={responding} />
          <span className="hidden 2xl:inline">{label}</span>
        </button>
      }
    >
      <section className="grid gap-1 px-4 py-3">
        <h2 className="text-panel">This console</h2>
        <p role="status" className="flex items-center gap-2 text-data">
          <HealthGlyph pending={health.isPending} responding={responding} />
          {label}
        </p>
        {health.data && (
          <p className="text-caption text-muted">
            {responding ? "Checked" : "Last response"} <RelativeTime iso={health.data.checkedAt} />
          </p>
        )}
        <p className="text-caption text-muted">
          This is the simulated service inside your browser tab. A real one is connected in Stage Two.
        </p>
      </section>
      <section className="grid min-h-0 gap-2 overflow-y-auto border-t border-line px-4 py-3">
        <div>
          <h2 className="text-panel">Reporting applications</h2>
          <p className="text-caption text-muted">Demo data. Reporting does not mean secure.</p>
        </div>
        <QueryView query={applications} skeleton={<Skeleton className="h-32 rounded-md" />}>
          {(apps) => (
            <ul className="grid gap-1.5 text-data">
              {apps.map((app) => (
                <li key={app.id} className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2">
                    <AppIcon icon={app.icon} />
                    <span className="truncate">{app.name}</span>
                  </span>
                  <MonitoringStatusText status={app.monitoringStatus} className="shrink-0" />
                </li>
              ))}
            </ul>
          )}
        </QueryView>
      </section>
    </Popover>
  );
}

function HealthGlyph({ pending, responding }: { pending: boolean; responding: boolean }) {
  return (
    <StatusGlyph
      shape={pending ? "open" : responding ? "done" : "failed"}
      className={cn(pending ? "text-muted" : responding ? "text-ok" : "text-crit")}
    />
  );
}
