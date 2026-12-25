"use client";

import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ActionProgress } from "@/components/security/action-progress";
import { AppliesTo } from "@/components/security/application";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { Panel } from "@/components/ui/panel";
import { ErrorState, Loading, Skeleton } from "@/components/ui/states";
import { isClosed, responseOptions, type ResponseOption } from "@/domain/incidents";
import { responseLabel } from "@/domain/labels";
import type { Application, Incident } from "@/domain/types";
import { queries, usePermissions, useServiceMutation } from "@/hooks/queries";
import { toast } from "@/state/toasts";
import { ResponseDialog } from "./response-dialog";
import { StatusDialog } from "./status-change";

/** What can be done, limited to this application and this member, and what was done already. */
export function ResponsePanel({ incident }: { incident: Incident }) {
  const { applicationId } = incident;
  const { member, authority } = usePermissions();
  const loaded = {
    application: useQuery(queries.application(applicationId)),
    sessions: useQuery(queries.sessions(applicationId)),
    actions: useQuery(queries.actions(applicationId)),
  };
  const application = loaded.application.data;
  const sessions = loaded.sessions.data;
  const actions = loaded.actions.data;
  const failed = Object.values(loaded).filter(({ error, data }) => error && data === undefined);

  const taken = actions
    ?.filter(({ incidentId }) => incidentId === incident.id)
    .toSorted((a, b) => b.requestedAt.localeCompare(a.requestedAt));

  let options: ReactNode;
  if (failed.length > 0) {
    options = (
      <ErrorState
        error={failed[0].error}
        retrying={failed.some(({ isFetching }) => isFetching)}
        onRetry={() => failed.forEach(({ refetch }) => void refetch())}
      />
    );
  } else if (!application || !sessions || !actions || !member) {
    options = (
      <Loading label="Loading response options">
        <Skeleton className="h-52 rounded-md" />
      </Loading>
    );
  } else if (authority(applicationId) === "none") {
    options = <Notice tone="locked">Your role can follow this investigation, but not act on it.</Notice>;
  } else if (isClosed(incident.status)) {
    options = <Notice>This incident is closed. Change its status first if something still has to be done.</Notice>;
  } else {
    options = (
      <Options
        incident={incident}
        application={application}
        options={responseOptions({ incident, application, member, sessions, actions })}
      />
    );
  }
  return (
    <Panel title="Response" description="Only what this application supports, and your role allows">
      <div className="grid gap-4">
        {options}
        {taken && taken.length > 0 && (
          <section aria-label="Actions taken" className="grid gap-3">
            <h3 className="text-label text-secondary">Actions for this incident</h3>
            {taken.map((action) => (
              <ActionProgress key={action.id} action={action} />
            ))}
          </section>
        )}
      </div>
    </Panel>
  );
}

interface OptionsProps {
  incident: Incident;
  application: Application;
  options: ResponseOption[];
}

function Options({ incident, application, options }: OptionsProps) {
  const [open, setOpen] = useState<ResponseOption | "escalate" | "false_positive">();
  const close = () => setOpen(undefined);
  const hasSession = incident.affected.some(({ kind }) => kind === "session");
  return (
    <>
      <ul className="divide-y divide-line rounded-md border border-line">
        {options.map((option) => (
          <Option
            key={option.kind}
            title={responseLabel[option.kind]}
            detail={option.target}
            blocked={option.blocked}
            note={
              option.needsApproval
                ? "Needs an approval first"
                : option.unverified
                  ? "Set up, but never verified"
                  : undefined
            }
            onReview={() => setOpen(option)}
          />
        ))}
        <Option
          title={responseLabel.escalate}
          detail="Marks it as urgent and notifies the team"
          blocked={incident.escalated ? "Already escalated." : undefined}
          onReview={() => setOpen("escalate")}
        />
        <Option
          title={responseLabel.mark_false_positive}
          detail="Closes the incident as harmless"
          onReview={() => setOpen("false_positive")}
        />
      </ul>
      {!hasSession && (
        <p className="text-caption text-muted">
          No session is part of this incident, so there is nobody to sign out.
        </p>
      )}
      {open === "escalate" ? (
        <EscalateDialog incident={incident} application={application} onClose={close} />
      ) : open === "false_positive" ? (
        <StatusDialog incident={incident} application={application} status="false_positive" onClose={close} />
      ) : (
        open && <ResponseDialog incident={incident} application={application} option={open} onClose={close} />
      )}
    </>
  );
}

interface OptionProps {
  title: string;
  detail: string;
  note?: string;
  /** Why it cannot be used. It takes the place of the button. */
  blocked?: string;
  onReview: () => void;
}

function Option({ title, detail, note, blocked, onReview }: OptionProps) {
  return (
    <li className="flex min-h-14 items-center justify-between gap-3 px-3 py-2 text-data">
      <div className="grid min-w-0">
        <span className="font-medium">{title}</span>
        <span className="break-words text-caption text-secondary">{detail}</span>
        {(blocked ?? note) && <span className="text-caption text-muted">{blocked ?? note}</span>}
      </div>
      {!blocked && (
        <Button size="sm" onClick={onReview}>
          Review<span className="sr-only"> {title}</span>
        </Button>
      )}
    </li>
  );
}

function EscalateDialog({ incident, application, onClose }: Omit<OptionsProps, "options"> & { onClose: () => void }) {
  const [expectedVersion] = useState(incident.version);
  const escalate = useServiceMutation((service, reason: string) =>
    service.incidents.escalate({ id: incident.id, reason, expectedVersion }),
  );
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Escalate this incident?"
      tone="primary"
      scope={<AppliesTo application={application} targets={[["Incident", incident.id]]} />}
      effects={[
        "The incident is marked as escalated.",
        "Everyone who can see this application gets a notification in this console.",
      ]}
      reversibility="An escalation cannot be taken back. It stays in the timeline."
      notice={
        <Notice tone="demo" title="Demonstration only">
          No email or message is sent to anybody.
        </Notice>
      }
      confirmLabel="Escalate"
      onConfirm={async (reason) => {
        await escalate.mutateAsync(reason);
        toast({ tone: "success", title: `${incident.id} escalated` });
      }}
    />
  );
}
