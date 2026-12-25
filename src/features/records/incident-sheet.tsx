"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { AppName } from "@/components/security/application";
import { Severity } from "@/components/security/severity";
import { IncidentStatusText } from "@/components/security/status";
import { Timeline } from "@/components/security/timeline";
import { Button } from "@/components/ui/button";
import { Properties } from "@/components/ui/details";
import { Sheet } from "@/components/ui/dialog";
import { QueryView, Skeleton } from "@/components/ui/states";
import { Copyable, Mono, Timestamp } from "@/components/ui/text";
import { isClosed } from "@/domain/incidents";
import type { Incident } from "@/domain/types";
import { queries } from "@/hooks/queries";
import type { RecordSheetProps } from "./record-preview";
import { SheetSection } from "./sheet-section";

export function IncidentSheet({ id, onClose }: RecordSheetProps) {
  const query = useQuery(queries.incident(id));
  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      recordId={id}
      eyebrow="Security incident"
      title={query.data?.title ?? id}
      footer={
        query.data && (
          <Button asChild variant="primary">
            <Link href={`/incidents/${id}`} onNavigate={onClose}>
              {isClosed(query.data.status) ? "Open investigation record" : "Open investigation"}
            </Link>
          </Button>
        )
      }
    >
      <QueryView query={query} skeleton={<Skeleton className="h-96 rounded-md" />}>
        {(incident) => <IncidentDetails incident={incident} />}
      </QueryView>
    </Sheet>
  );
}

function IncidentDetails({ incident }: { incident: Incident }) {
  const { data: team } = useQuery(queries.team());
  const assignee = team?.find(({ id }) => id === incident.assigneeId)?.name;
  return (
    <div className="grid gap-5">
      <p className="text-body">{incident.description}</p>
      <Properties
        items={[
          ["Severity", <Severity key="v" severity={incident.severity} />],
          ["Status", <IncidentStatusText key="v" status={incident.status} />],
          ["Application", <AppName key="v" id={incident.applicationId} />],
          ["Incident", <Copyable key="v" value={incident.id} label="incident id" />],
          ["Investigator", assignee ?? <span className="text-muted">Nobody yet</span>],
          ["Detected by", incident.detectionSource],
          ["First detected", <Timestamp key="v" iso={incident.firstDetectedAt} />],
          ["Last activity", <Timestamp key="v" iso={incident.lastActivityAt} />],
        ]}
      />
      <SheetSection title="Why it was raised">
        <p className="text-data text-secondary">{incident.rationale}</p>
      </SheetSection>
      <SheetSection title="Affected">
        <ul className="grid gap-1.5 text-data">
          {incident.affected.map(({ label, reference }) => (
            <li key={`${label}-${reference}`} className="flex flex-wrap justify-between gap-x-4">
              <span>{label}</span>
              <Mono className="text-secondary">{reference}</Mono>
            </li>
          ))}
        </ul>
      </SheetSection>
      <SheetSection title="Timeline">
        <Timeline entries={incident.timeline} />
      </SheetSection>
    </div>
  );
}
