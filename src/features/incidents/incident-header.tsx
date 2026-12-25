"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ChevronDown, MessageSquarePlus, TriangleAlert, UserPlus, UserX } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AppIcon } from "@/components/security/application";
import { Severity } from "@/components/security/severity";
import { IncidentStatusText } from "@/components/security/status";
import { Button } from "@/components/ui/button";
import { Menu, MenuItem, MenuSeparator } from "@/components/ui/menu";
import { PageHeader } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/states";
import { DemoTag, Tag } from "@/components/ui/tag";
import { Mono, RelativeTime } from "@/components/ui/text";
import { isClosed } from "@/domain/incidents";
import { roleLabel } from "@/domain/labels";
import { can as memberCan } from "@/domain/permissions";
import type { Application, Incident } from "@/domain/types";
import { queries, usePermissions } from "@/hooks/queries";
import { cn } from "@/lib/cn";
import { StatusMenu } from "./status-change";
import { useAssign } from "./use-assign";

interface IncidentHeaderProps {
  incident: Incident;
  onWriteNote: () => void;
  onReviewResponses: () => void;
}

/** What it is, where it applies, who has it, and the next step. */
export function IncidentHeader({ incident, onWriteNote, onReviewResponses }: IncidentHeaderProps) {
  const { applicationId, status } = incident;
  const { can } = usePermissions();
  const { data: application } = useQuery(queries.application(applicationId));
  const closed = isClosed(status);
  return (
    <div className="grid gap-4">
      <Link
        href={closed ? "/investigations" : "/incidents"}
        className="inline-flex items-center gap-1.5 justify-self-start rounded-sm text-data text-secondary hover:text-ink pointer-coarse:min-h-11"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {closed ? "Investigation History" : "Security Incidents"}
      </Link>
      <PageHeader
        title={incident.title}
        tags={
          <>
            <Mono className="text-secondary">{incident.id}</Mono>
            {incident.escalated && (
              <Tag tone="warn" icon={TriangleAlert}>
                Escalated
              </Tag>
            )}
            <DemoTag />
          </>
        }
        actions={
          can("incident.triage", applicationId) &&
          application && (
            <>
              <Button variant="ghost" icon={MessageSquarePlus} onClick={onWriteNote}>
                Add note
              </Button>
              <Assign incident={incident} />
              <StatusMenu incident={incident} application={application} />
              {!closed && (
                <Button variant="primary" onClick={onReviewResponses}>
                  Review response options
                </Button>
              )}
            </>
          )
        }
      />
      <Summary incident={incident} application={application} />
    </div>
  );
}

function Summary({ incident, application }: { incident: Incident; application?: Application }) {
  const { data: team } = useQuery(queries.team());
  const assignee = team?.find(({ id }) => id === incident.assigneeId);
  const serious = (incident.severity === "critical" || incident.severity === "high") && !isClosed(incident.status);
  return (
    <section
      aria-label="Summary"
      className={cn(
        "@container overflow-clip rounded-lg border bg-surface text-data",
        serious ? "border-crit/45" : "border-line",
      )}
    >
      <div className="grid grid-cols-2 gap-px bg-line @xl:grid-cols-3 @5xl:grid-cols-[1.4fr_repeat(5,1fr)]">
        {/* First and largest: acting on the wrong application is the mistake to prevent. */}
        <div className="col-span-2 flex items-center gap-3 bg-raised px-4 py-3 @xl:col-span-3 @5xl:col-span-1">
          {application ? (
            <>
              <AppIcon icon={application.icon} className="size-9 bg-surface [&>svg]:size-4.5" />
              <div className="grid">
                <span className="text-caption text-secondary">Only affects</span>
                <span className="font-medium">
                  {application.name}{" "}
                  <span className="font-normal text-secondary">
                    · {application.environment === "production" ? "Production" : "Staging"}
                  </span>
                </span>
              </div>
            </>
          ) : (
            <Skeleton className="w-40" />
          )}
        </div>
        <Fact label="Severity">
          <Severity severity={incident.severity} />
        </Fact>
        <Fact label="Status">
          <IncidentStatusText status={incident.status} />
        </Fact>
        <Fact label="First detected">
          <RelativeTime iso={incident.firstDetectedAt} />
        </Fact>
        <Fact label="Last activity">
          <RelativeTime iso={incident.lastActivityAt} />
        </Fact>
        <Fact label="Investigator" className="@max-xl:col-span-2 @xl:@max-5xl:col-span-2">
          {assignee?.name ?? <span className="text-muted">Nobody yet</span>}
        </Fact>
      </div>
    </section>
  );
}

function Fact({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn("grid content-center gap-0.5 bg-surface px-4 py-3", className)}>
      <span className="text-caption text-muted">{label}</span>
      <span>{children}</span>
    </div>
  );
}

/** Analysts can take an incident. Only administrators can hand it to somebody else. */
function Assign({ incident }: { incident: Incident }) {
  const { applicationId, assigneeId } = incident;
  const { member, can } = usePermissions();
  const { data: team = [] } = useQuery(queries.team());
  const { assign, isPending } = useAssign();
  if (!member) return null;
  if (!can("incident.manage", applicationId)) {
    if (assigneeId === member.id) return null;
    return (
      <Button icon={UserPlus} loading={isPending} onClick={() => assign(incident, member)}>
        Assign to me
      </Button>
    );
  }
  const eligible = team.filter((other) => memberCan(other, "incident.triage", applicationId));
  return (
    <Menu
      trigger={
        <Button icon={UserPlus} loading={isPending}>
          Assign
          <ChevronDown className="size-4 text-muted" aria-hidden />
        </Button>
      }
    >
      {eligible.map((other) => (
        <MenuItem
          key={other.id}
          disabled={other.id === assigneeId}
          hint={other.id === assigneeId ? "Has it now" : roleLabel[other.role]}
          onSelect={() => assign(incident, other)}
        >
          {other.id === member.id ? `${other.name} (you)` : other.name}
        </MenuItem>
      ))}
      {assigneeId && (
        <>
          <MenuSeparator />
          <MenuItem icon={UserX} onSelect={() => assign(incident, null)}>
            Remove assignment
          </MenuItem>
        </>
      )}
    </Menu>
  );
}
