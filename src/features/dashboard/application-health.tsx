"use client";

import { useQuery } from "@tanstack/react-query";
import { AppWindow } from "lucide-react";
import { AppIcon } from "@/components/security/application";
import { MonitoringStatusText } from "@/components/security/status";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { QueryView, Skeleton } from "@/components/ui/states";
import { RelativeTime } from "@/components/ui/text";
import { OPEN_INCIDENT_STATUSES, type Application, type ApplicationScope, type Integration } from "@/domain/types";
import { queries } from "@/hooks/queries";
import { usePreview } from "@/state/preview";

/** Whether events arrive from each application. Being connected does not make one healthy, or secure. */
export function ApplicationHealth({ scope }: { scope: ApplicationScope }) {
  const applications = useQuery(queries.applications());
  const { data: integrations } = useQuery(queries.integrations(scope));
  const { data: incidents } = useQuery(queries.incidents({ scope, statuses: OPEN_INCIDENT_STATUSES }));
  return (
    <Panel title="Application health" description="How well each one reports, not how secure it is" flush>
      <QueryView query={applications} skeleton={<Skeleton className="m-4 h-64 rounded-md" />}>
        {(all) => {
          const shown = all.filter(({ id }) => scope === "all" || scope === id);
          if (shown.length === 0) {
            return (
              <EmptyState icon={AppWindow} title="No applications">
                Ask a Platform Owner for access to an application.
              </EmptyState>
            );
          }
          return (
            <ul className="divide-y divide-line">
              {shown.map((application) => (
                <Row
                  key={application.id}
                  application={application}
                  connections={integrations?.filter(({ applicationId }) => applicationId === application.id)}
                  incidents={incidents?.filter(({ applicationId }) => applicationId === application.id).length}
                />
              ))}
            </ul>
          );
        }}
      </QueryView>
    </Panel>
  );
}

interface RowProps {
  application: Application;
  /** Undefined until they are loaded. */
  connections?: Integration[];
  incidents?: number;
}

function Row({ application, connections, incidents }: RowProps) {
  const { id, name, icon, monitoringStatus, lastEventAt } = application;
  const show = usePreview((state) => state.show);
  const working = connections?.filter(({ status }) => status === "connected").length;
  return (
    <li>
      <button
        type="button"
        onClick={() => show({ kind: "application", id, applicationId: id })}
        className="grid w-full grid-cols-[auto_1fr] gap-x-2.5 px-4 py-2.5 text-left text-data -outline-offset-2 hover:bg-hover"
      >
        <AppIcon icon={icon} className="mt-0.5" />
        <span className="grid min-w-0 gap-0.5">
          <span className="flex flex-wrap justify-between gap-x-3">
            <span className="font-medium">{name}</span>
            <MonitoringStatusText status={monitoringStatus} />
          </span>
          <span className="text-caption text-secondary">
            {lastEventAt ? (
              <>
                Last event <RelativeTime iso={lastEventAt} />
              </>
            ) : (
              "No events received"
            )}
          </span>
          <span className="flex flex-wrap gap-x-3 text-caption text-muted">
            {incidents !== undefined && <span>{incidents === 1 ? "1 open incident" : `${incidents} open incidents`}</span>}
            {connections && (
              <span>
                {connections.length === 0 ? "No integration" : `${working} of ${connections.length} integrations connected`}
              </span>
            )}
          </span>
        </span>
      </button>
    </li>
  );
}
