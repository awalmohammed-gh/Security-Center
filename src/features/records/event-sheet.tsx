"use client";

import { useQuery } from "@tanstack/react-query";
import { AppName } from "@/components/security/application";
import { Severity } from "@/components/security/severity";
import { Properties } from "@/components/ui/details";
import { Sheet } from "@/components/ui/dialog";
import { QueryView, Skeleton } from "@/components/ui/states";
import { Copyable, Mono, Timestamp } from "@/components/ui/text";
import { categoryLabel, outcomeLabel } from "@/domain/labels";
import type { SecurityEvent } from "@/domain/types";
import { queries } from "@/hooks/queries";
import { RecordLink } from "./record-link";
import type { RecordSheetProps } from "./record-preview";
import { SheetSection } from "./sheet-section";

export function EventSheet({ id, onClose }: RecordSheetProps) {
  const query = useQuery(queries.event(id));
  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      recordId={id}
      eyebrow="Security event"
      title={query.data?.title ?? "Loading event"}
    >
      <QueryView query={query} skeleton={<Skeleton className="h-80 rounded-md" />}>
        {(event) => <EventDetails event={event} />}
      </QueryView>
    </Sheet>
  );
}

function EventDetails({ event }: { event: SecurityEvent }) {
  const { applicationId, account, sessionId, incidentId, request, metadata } = event;
  const extra = Object.entries(metadata);
  return (
    <div className="grid gap-5">
      <p className="text-body">{event.summary}</p>
      <Properties
        items={[
          ["Severity", <Severity key="v" severity={event.severity} />],
          ["Outcome", outcomeLabel[event.outcome]],
          ["Category", categoryLabel[event.category]],
          ["Application", <AppName key="v" id={applicationId} />],
          ["Event", <Copyable key="v" value={event.id} label="event id" />],
          ["Time", <Timestamp key="v" iso={event.occurredAt} />],
          ["Source IP", event.sourceIp && <Copyable key="v" value={event.sourceIp} label="IP address" />],
          [
            "Account",
            account && (
              <RecordLink key="v" record={{ kind: "account", id: account.id, applicationId }}>
                {account.label}
              </RecordLink>
            ),
          ],
          [
            "Session",
            sessionId && (
              <RecordLink key="v" record={{ kind: "session", id: sessionId, applicationId }}>
                <Mono>{sessionId}</Mono>
              </RecordLink>
            ),
          ],
          [
            "Incident",
            incidentId && (
              <RecordLink key="v" record={{ kind: "incident", id: incidentId, applicationId }}>
                <Mono>{incidentId}</Mono>
              </RecordLink>
            ),
          ],
        ]}
      />
      {request && (
        <SheetSection title="Request">
          <Properties
            items={[
              ["Method", <Mono key="v">{request.method}</Mono>],
              ["Endpoint", <Mono key="v">{request.endpoint}</Mono>],
              ["Response", <Mono key="v">{request.status}</Mono>],
            ]}
          />
          <p className="text-caption text-muted">Request content is never shown, because it can be harmful.</p>
        </SheetSection>
      )}
      {extra.length > 0 && (
        <SheetSection title="Details from the application">
          <Properties items={extra} />
        </SheetSection>
      )}
    </div>
  );
}
