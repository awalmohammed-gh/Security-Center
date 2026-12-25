"use client";

import { useQuery } from "@tanstack/react-query";
import { LogOut, MonitorSmartphone } from "lucide-react";
import { useState } from "react";
import { ActionProgress } from "@/components/security/action-progress";
import { AppName, AppliesTo } from "@/components/security/application";
import { SessionStatusText } from "@/components/security/status";
import { Timeline } from "@/components/security/timeline";
import { Button } from "@/components/ui/button";
import { DataTable, Pagination, type Column } from "@/components/ui/data-table";
import { Properties } from "@/components/ui/details";
import { ConfirmDialog, Sheet } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { Panel } from "@/components/ui/panel";
import { QueryView, Skeleton } from "@/components/ui/states";
import { Tag } from "@/components/ui/tag";
import { Copyable, Mono, RelativeTime, Timestamp } from "@/components/ui/text";
import { actionAvailability } from "@/domain/responses";
import type { AppSession } from "@/domain/types";
import { queries, usePermissions, useScope, useServiceMutation } from "@/hooks/queries";
import { useTable } from "@/hooks/use-table";
import type { RevokeSessionsInput } from "@/services/contracts";

const COLUMNS: Column<AppSession>[] = [
  { id: "account", header: "Account", primary: true, sortable: "asc", cell: ({ account }) => account.label },
  { id: "application", header: "Application", cell: (session) => <AppName id={session.applicationId} /> },
  { id: "status", header: "Status", sortable: "asc", cell: (session) => <SessionStatusText status={session.status} /> },
  {
    id: "risk",
    header: "Risk",
    sortable: "desc",
    cell: ({ riskReasons }) =>
      riskReasons.length > 0 ? (
        <Tag tone="warn">
          {riskReasons.length} {riskReasons.length === 1 ? "indicator" : "indicators"}
        </Tag>
      ) : (
        <span className="text-muted">No rule matched</span>
      ),
  },
  { id: "sourceIp", header: "Source IP", wideOnly: true, cell: (session) => <Mono>{session.sourceIp}</Mono> },
  {
    id: "lastActivity",
    header: "Last activity",
    sortable: "desc",
    align: "end",
    cell: (session) => <RelativeTime iso={session.lastActivityAt} />,
  },
];

const SORT_BY: Record<string, (session: AppSession) => string | number> = {
  account: ({ account }) => account.label,
  status: ({ status }) => status,
  risk: ({ riskReasons }) => riskReasons.length,
  lastActivity: ({ lastActivityAt }) => lastActivityAt,
};

export function Response() {
  const { scope } = useScope();
  const sessions = useQuery(queries.sessions(scope));
  const incident = useQuery(queries.incident("INC-1046"));
  const table = useTable(sessions.data, { sortBy: SORT_BY, initialSort: { key: "risk", direction: "desc" } });
  const [openId, setOpenId] = useState<string>();

  const shared = {
    caption: "Sessions",
    columns: COLUMNS,
    rowKey: (session: AppSession) => session.id,
    sort: table.sort,
    onSortChange: table.onSortChange,
  };
  return (
    <>
      <Panel level={3} title="Sessions" description="Choose one to see its details beside the list." flush>
        <QueryView query={sessions} skeleton={<DataTable {...shared} rows={undefined} empty={null} />}>
          {() => (
            <DataTable
              {...shared}
              rows={table.rows}
              onOpen={(session) => setOpenId(session.id)}
              openKey={openId}
              empty={
                <EmptyState icon={MonitorSmartphone} title="No sessions reported">
                  This application does not share its sessions with Rexal, or none are active.
                </EmptyState>
              }
              footer={<Pagination noun="sessions" {...table.pagination} />}
            />
          )}
        </QueryView>
      </Panel>
      {openId && <SessionSheet id={openId} onClose={() => setOpenId(undefined)} />}
      <Panel level={3} title="Timeline" description="Detections, people and confirmed results keep their own symbol.">
        <QueryView query={incident} skeleton={<Skeleton className="h-60 rounded-md" />}>
          {({ timeline }) => <Timeline entries={timeline} />}
        </QueryView>
      </Panel>
    </>
  );
}

function SessionSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const query = useQuery(queries.session(id));
  const session = query.data;
  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      recordId={id}
      eyebrow="Session"
      title={session?.account.label ?? "Loading session"}
      footer={session && <RevokeSession session={session} />}
    >
      <QueryView query={query} skeleton={<Skeleton className="h-80 rounded-md" />}>
        {(data) => <SessionDetails session={data} />}
      </QueryView>
    </Sheet>
  );
}

function SessionDetails({ session }: { session: AppSession }) {
  // Looked up instead of remembered, so an unfinished action is still here after reopening.
  const { data: actions = [] } = useQuery(queries.actions(session.applicationId));
  const latest = actions
    .filter(({ targetIds }) => targetIds.includes(session.id))
    .toSorted((a, b) => b.requestedAt.localeCompare(a.requestedAt))[0];
  return (
    <div className="grid gap-4">
      {latest && <ActionProgress action={latest} />}
      <Properties
        items={[
          ["Status", <SessionStatusText key="v" status={session.status} />],
          ["Application", <AppName key="v" id={session.applicationId} />],
          ["Session", <Copyable key="v" value={session.id} label="session id" />],
          ["Account", <Copyable key="v" value={session.account.id} label="account id" />],
          ["Role", session.account.role],
          ["Source IP", <Copyable key="v" value={session.sourceIp} label="IP address" />],
          ["Approximate location", session.approximateLocation],
          ["Client", session.client],
          ["Created", <Timestamp key="v" iso={session.createdAt} />],
          ["Last activity", <Timestamp key="v" iso={session.lastActivityAt} />],
        ]}
      />
      {session.riskReasons.length > 0 && (
        <Notice tone="warning" title="Why this session was flagged">
          <ul className="list-disc pl-4">
            {session.riskReasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </Notice>
      )}
    </div>
  );
}

function RevokeSession({ session }: { session: AppSession }) {
  const [open, setOpen] = useState(false);
  const { authority } = usePermissions();
  const { data: application } = useQuery(queries.application(session.applicationId));
  const revoke = useServiceMutation((service, input: RevokeSessionsInput) => service.sessions.revoke(input));

  const mayDo = authority(session.applicationId);
  if (!application || mayDo === "none") {
    return <p className="text-data text-muted">Your role can review sessions, but not act on them.</p>;
  }
  const availability = actionAvailability(application, "revoke_session");
  const reason =
    session.status !== "active"
      ? "This session is not active."
      : availability === "unsupported"
        ? `${application.name} does not support revoking sessions.`
        : undefined;
  return (
    <>
      <Button variant="destructive" icon={LogOut} disabledReason={reason} onClick={() => setOpen(true)}>
        {mayDo === "execute" ? "Revoke session" : "Ask to revoke session"}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Revoke this session?"
        scope={
          <AppliesTo
            application={application}
            targets={[
              ["Account", session.account.label],
              ["Session", session.id],
            ]}
          />
        }
        effects={[
          "The person is signed out on this device. Unsaved work there is lost.",
          "Other sessions of the account stay active, and it can sign in again.",
        ]}
        reversibility="A revoked session cannot be restored. The person has to sign in again."
        notice={
          <>
            {availability === "unverified" && (
              <Notice tone="warning" title="This capability was never verified">
                {application.name} has it set up, but no revocation has been confirmed yet. It may fail.
              </Notice>
            )}
            <Notice tone="demo" title="Demonstration only">
              {mayDo === "execute"
                ? "This changes the demo records. No real session is ended."
                : "An administrator has to approve this first. Even then, no real session is ended."}
            </Notice>
          </>
        }
        confirmLabel={mayDo === "execute" ? "Revoke session" : "Send for approval"}
        onConfirm={(text) =>
          revoke.mutateAsync({
            applicationId: session.applicationId,
            sessionId: session.id,
            extent: "session",
            reason: text,
            expectedVersion: session.version,
          })
        }
      />
    </>
  );
}
