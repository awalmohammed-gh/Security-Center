"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ActionProgress } from "@/components/security/action-progress";
import { AppName, AppliesTo } from "@/components/security/application";
import { Button } from "@/components/ui/button";
import { Properties } from "@/components/ui/details";
import { ConfirmDialog, Sheet } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { QueryView, Skeleton } from "@/components/ui/states";
import { Copyable, Mono, Timestamp } from "@/components/ui/text";
import { responseLabel } from "@/domain/labels";
import { canDecide } from "@/domain/responses";
import type { ResponseAction } from "@/domain/types";
import { queries, usePermissions, useServiceMutation } from "@/hooks/queries";
import { RecordLink } from "./record-link";
import type { RecordSheetProps } from "./record-preview";

/** One response action: what was asked, by whom, and how far it got. */
export function ActionSheet({ id, onClose }: RecordSheetProps) {
  const query = useQuery(queries.action(id));
  const action = query.data;
  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      recordId={id}
      eyebrow="Response action"
      title={action ? responseLabel[action.kind] : "Loading action"}
      footer={action?.status === "awaiting_approval" && <Decision action={action} />}
    >
      <QueryView query={query} skeleton={<Skeleton className="h-80 rounded-md" />}>
        {({ incidentId, applicationId, ...data }) => (
          <div className="grid gap-4">
            <ActionProgress action={{ ...data, applicationId }} />
            <Properties
              items={[
                ["Application", <AppName key="v" id={applicationId} />],
                ["Requested by", data.requestedBy],
                ["Requested", <Timestamp key="v" iso={data.requestedAt} />],
                ["Reason", data.reason],
                [
                  "Incident",
                  incidentId && (
                    <RecordLink key="v" record={{ kind: "incident", id: incidentId, applicationId }}>
                      <Mono>{incidentId}</Mono>
                    </RecordLink>
                  ),
                ],
                ["Action", <Copyable key="v" value={data.id} label="action id" />],
              ]}
            />
          </div>
        )}
      </QueryView>
    </Sheet>
  );
}

function Decision({ action }: { action: ResponseAction }) {
  const { member } = usePermissions();
  const { data: application } = useQuery(queries.application(action.applicationId));
  const [choice, setChoice] = useState<"approve" | "reject">();
  const decide = useServiceMutation(
    (service, input: { id: string; decision: "approve" | "reject"; reason: string }) => service.actions.decide(input),
  );
  if (!member) return null;
  if (!canDecide(member, action)) {
    return (
      <p className="text-data text-muted">
        {member.id === action.requestedById
          ? "You asked for this, so somebody else has to decide."
          : "Your role can follow this request, but not decide on it."}
      </p>
    );
  }
  const approving = choice !== "reject";
  return (
    <>
      <Button loading={!application} onClick={() => setChoice("reject")}>
        Reject
      </Button>
      <Button variant="primary" loading={!application} onClick={() => setChoice("approve")}>
        Approve
      </Button>
      {application && (
        <ConfirmDialog
          open={choice !== undefined}
          onOpenChange={(open) => !open && setChoice(undefined)}
          title={approving ? "Approve this request?" : "Reject this request?"}
          tone="primary"
          scope={
            <AppliesTo
              application={application}
              targets={[
                ["Action", <span key="v">{responseLabel[action.kind]}</span>],
                ["Target", action.target],
                ["Requested by", <span key="v">{action.requestedBy}</span>],
              ]}
            />
          }
          effects={
            approving
              ? ["The request is sent to the application at once.", "It counts as done only after the application confirms it."]
              : ["Nothing is sent to the application.", "The person who asked can see your reason."]
          }
          reversibility="A decision cannot be changed. The action can be requested again."
          notice={
            <Notice tone="demo" title="Demonstration only">
              This changes the demo records. No real application receives anything.
            </Notice>
          }
          confirmLabel={approving ? "Approve" : "Reject"}
          onConfirm={(reason) => decide.mutateAsync({ id: action.id, decision: approving ? "approve" : "reject", reason })}
        />
      )}
    </>
  );
}
