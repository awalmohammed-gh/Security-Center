"use client";

import { useQuery } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { useState } from "react";
import { ActionProgress } from "@/components/security/action-progress";
import { AppName, AppliesTo } from "@/components/security/application";
import { SessionStatusText } from "@/components/security/status";
import { Button } from "@/components/ui/button";
import { Properties } from "@/components/ui/details";
import { ConfirmDialog, Sheet } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { QueryView, Skeleton } from "@/components/ui/states";
import { Copyable, Timestamp } from "@/components/ui/text";
import { actionAvailability } from "@/domain/responses";
import type { AppSession } from "@/domain/types";
import { queries, usePermissions, useServiceMutation } from "@/hooks/queries";
import type { RevokeSessionsInput } from "@/services/contracts";

/** One session with its details, and the option to end it. */
export function SessionSheet({ id, onClose }: { id: string; onClose: () => void }) {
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
