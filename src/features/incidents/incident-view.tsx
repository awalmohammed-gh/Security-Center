"use client";

import { useQuery } from "@tanstack/react-query";
import { useRef } from "react";
import { Timeline } from "@/components/security/timeline";
import { Panel } from "@/components/ui/panel";
import { ErrorState, Loading, QueryView, Skeleton } from "@/components/ui/states";
import { IncidentStatusText } from "@/components/security/status";
import { Timestamp } from "@/components/ui/text";
import type { Incident } from "@/domain/types";
import { Notes } from "@/features/records/notes";
import { RelatedEvents } from "@/features/records/related-events";
import { queries, usePermissions, useServiceMutation } from "@/hooks/queries";
import { IncidentHeader } from "./incident-header";
import { ResponsePanel } from "./response-panel";
import { Affected, Detection, Evidence } from "./workspace";

export function IncidentView({ id }: { id: string }) {
  const query = useQuery(queries.incident(id));
  if (query.error && !query.data) {
    return (
      <ErrorState page error={query.error} onRetry={() => void query.refetch()} retrying={query.isFetching} />
    );
  }
  return (
    <QueryView query={query} skeleton={<Placeholders />}>
      {(incident) => <Investigation incident={incident} />}
    </QueryView>
  );
}

export const IncidentSkeleton = () => (
  <Loading label="Loading incident">
    <Placeholders />
  </Loading>
);

const Placeholders = () => (
  <div className="grid gap-4">
    <Skeleton className="w-36" />
    <Skeleton className="h-9 w-full max-w-lg" />
    <Skeleton className="h-16 rounded-lg" />
    <Skeleton className="h-96 rounded-lg" />
  </div>
);

function Investigation({ incident }: { incident: Incident }) {
  const { id, applicationId, affected } = incident;
  const { can } = usePermissions();
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const responseRef = useRef<HTMLDivElement>(null);
  const addNote = useServiceMutation((service, content: string) => service.incidents.addNote({ id, content }));
  const named = (kind: Incident["affected"][number]["kind"]) => affected.find((a) => a.kind === kind)?.reference;
  return (
    <div className="grid grid-cols-1 gap-4">
      <IncidentHeader
        incident={incident}
        onWriteNote={() => noteRef.current?.focus()}
        onReviewResponses={() => {
          responseRef.current?.focus({ preventScroll: true });
          responseRef.current?.scrollIntoView({ block: "start" });
        }}
      />
      {incident.closedAt && <Conclusion incident={incident} closedAt={incident.closedAt} />}
      <div className="@container">
        <div className="grid grid-cols-1 gap-4 @4xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="grid min-w-0 grid-cols-1 content-start gap-4">
            <Detection incident={incident} />
            <Evidence incident={incident} />
            <Panel title="Timeline" description="Detections, people and confirmed results keep their own symbol">
              <Timeline entries={incident.timeline} />
            </Panel>
            <Panel title="Related activity" description="Not part of this incident">
              <RelatedEvents
                of="incident"
                id={id}
                applicationId={applicationId}
                at={incident.firstDetectedAt}
                traits={{ source_ip: named("source_ip"), account: named("account"), session: named("session") }}
              />
            </Panel>
          </div>
          <div className="grid min-w-0 grid-cols-1 content-start gap-4">
            <div ref={responseRef} tabIndex={-1} className="rounded-lg">
              <ResponsePanel incident={incident} />
            </div>
            <Affected incident={incident} />
            <Panel title="Notes">
              <Notes
                fieldRef={noteRef}
                notes={incident.notes}
                onAdd={can("incident.triage", applicationId) ? (content) => addNote.mutateAsync(content) : undefined}
              />
            </Panel>
          </div>
        </div>
      </div>
    </div>
  );
}

/** For a closed incident the finding matters most, so it comes first. */
function Conclusion({ incident, closedAt }: { incident: Incident; closedAt: string }) {
  return (
    <Panel title="Finding">
      <div className="grid gap-1.5">
        <p className="text-body">{incident.resolution ?? "No finding was written down."}</p>
        <p className="flex flex-wrap items-center gap-x-3 text-data text-secondary">
          <IncidentStatusText status={incident.status} />
          <Timestamp iso={closedAt} />
        </p>
      </div>
    </Panel>
  );
}
