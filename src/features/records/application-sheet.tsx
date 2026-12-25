"use client";

import { useQuery } from "@tanstack/react-query";
import { CapabilityStateText, MonitoringStatusText } from "@/components/security/status";
import { Button } from "@/components/ui/button";
import { Properties } from "@/components/ui/details";
import { Sheet } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { QueryView, Skeleton } from "@/components/ui/states";
import { Copyable, RelativeTime } from "@/components/ui/text";
import { capabilityLabel, monitoringStatusHelp } from "@/domain/labels";
import { RESPONSE_CAPABILITIES } from "@/domain/types";
import { queries, useScope } from "@/hooks/queries";
import type { RecordSheetProps } from "./record-preview";
import { SheetSection } from "./sheet-section";

export function ApplicationSheet({ id, onClose }: RecordSheetProps) {
  const query = useQuery(queries.application(id));
  const { scope, setScope } = useScope();
  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      recordId={id}
      eyebrow="Connected application"
      title={query.data?.name ?? "Loading application"}
      footer={
        query.data &&
        (scope === id ? (
          <Button onClick={() => setScope("all")}>Show all applications</Button>
        ) : (
          <Button variant="primary" onClick={() => setScope(id)}>
            Show only {query.data.name}
          </Button>
        ))
      }
    >
      <QueryView query={query} skeleton={<Skeleton className="h-80 rounded-md" />}>
        {(app) => (
          <div className="grid gap-5">
            <p className="text-body">{app.description}</p>
            {app.monitoringStatus !== "operational" && (
              <Notice tone="warning" title={app.statusDetail ?? monitoringStatusHelp[app.monitoringStatus]}>
                {app.statusDetail && monitoringStatusHelp[app.monitoringStatus]}
              </Notice>
            )}
            <Properties
              items={[
                ["Monitoring", <MonitoringStatusText key="v" status={app.monitoringStatus} />],
                ["Last event", app.lastEventAt && <RelativeTime key="v" iso={app.lastEventAt} />],
                ["Environment", app.environment === "production" ? "Production" : "Staging"],
                ["Type", app.type],
                ["Technology", app.technology],
                ["Application id", <Copyable key="v" value={app.id} label="application id" />],
              ]}
            />
            <SheetSection title="Response options">
              <Properties
                items={RESPONSE_CAPABILITIES.map((capability) => [
                  capabilityLabel[capability],
                  <CapabilityStateText key="v" status={app.capabilities[capability]} />,
                ])}
              />
            </SheetSection>
          </div>
        )}
      </QueryView>
    </Sheet>
  );
}
