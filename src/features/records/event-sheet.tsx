"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { AppName } from "@/components/security/application";
import { Severity } from "@/components/security/severity";
import { Button } from "@/components/ui/button";
import { Properties } from "@/components/ui/details";
import { Sheet } from "@/components/ui/dialog";
import { QueryView, Skeleton } from "@/components/ui/states";
import { Copyable, Mono, Timestamp } from "@/components/ui/text";
import { categoryLabel, outcomeLabel } from "@/domain/labels";
import type { SecurityEvent } from "@/domain/types";
import { queries, usePermissions, useServiceMutation } from "@/hooks/queries";
import { usePreview } from "@/state/preview";
import { Notes } from "./notes";
import { RecordLink } from "./record-link";
import type { RecordSheetProps } from "./record-preview";
import { RelatedEvents } from "./related-events";
import { SheetSection } from "./sheet-section";
import { StartInvestigation } from "./start-investigation";

export function EventSheet({ id, onClose }: RecordSheetProps) {
  const query = useQuery(queries.event(id));
  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      recordId={id}
      eyebrow="Security event"
      title={query.data?.title ?? "Loading event"}
      footer={query.data && <NextStep event={query.data} />}
    >
      <QueryView query={query} skeleton={<Skeleton className="h-80 rounded-md" />}>
        {(event) => <EventDetails event={event} />}
      </QueryView>
    </Sheet>
  );
}

/** An event belongs to an incident already, or somebody can open one for it. */
function NextStep({ event }: { event: SecurityEvent }) {
  const [starting, setStarting] = useState(false);
  const { can } = usePermissions();
  const close = usePreview((state) => state.close);
  if (event.incidentId) {
    return (
      <Button asChild variant="primary">
        <Link href={`/incidents/${event.incidentId}`} onNavigate={close}>
          Open {event.incidentId}
        </Link>
      </Button>
    );
  }
  if (!can("incident.triage", event.applicationId)) {
    return <p className="text-data text-muted">Your role can read events, but not open an incident for them.</p>;
  }
  return (
    <>
      <Button variant="primary" onClick={() => setStarting(true)}>
        Begin investigation
      </Button>
      {starting && <StartInvestigation event={event} onClose={() => setStarting(false)} />}
    </>
  );
}

function EventDetails({ event }: { event: SecurityEvent }) {
  const { applicationId, account, sessionId, incidentId, request, metadata } = event;
  const extra = Object.entries(metadata);
  const { can } = usePermissions();
  const { data: rules } = useQuery(queries.rules(applicationId));
  const addNote = useServiceMutation((service, content: string) => service.events.addNote({ id: event.id, content }));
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
          ["Time", <Timestamp key="v" iso={event.occurredAt} full />],
          ["Type", <Mono key="v">{event.type}</Mono>],
          [
            "Matched rule",
            event.ruleId ? (rules?.find(({ id }) => id === event.ruleId)?.name ?? event.ruleId) : "None",
          ],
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
      <SheetSection title="Related events">
        <RelatedEvents
          of="event"
          id={event.id}
          applicationId={applicationId}
          at={event.occurredAt}
          traits={{ source_ip: event.sourceIp, account: account?.id, session: sessionId }}
        />
      </SheetSection>
      <SheetSection title="Notes">
        <Notes
          notes={event.notes ?? []}
          onAdd={can("incident.triage", applicationId) ? (content) => addNote.mutateAsync(content) : undefined}
        />
      </SheetSection>
    </div>
  );
}
