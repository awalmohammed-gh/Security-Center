"use client";

import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { AppliesTo } from "@/components/security/application";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import { Mono } from "@/components/ui/text";
import type { IncidentActionKind, ResponseOption } from "@/domain/incidents";
import { responseLabel } from "@/domain/labels";
import type { Application, Incident } from "@/domain/types";
import { queries, useServiceMutation } from "@/hooks/queries";
import { formatDuration } from "@/lib/format";
import type { SecurityCenterService } from "@/services/contracts";
import { toast } from "@/state/toasts";

interface Explanation {
  question: string;
  effects: string[];
  reversibility: string;
  /** What to choose from, in minutes. The first one is the default. */
  durations?: number[];
}

const HOUR = 60;
const DAY = 24 * HOUR;

/** What each response does, in the words shown before anybody confirms it. */
const EXPLAIN: Record<IncidentActionKind, Explanation> = {
  revoke_session: {
    question: "Revoke this session?",
    effects: [
      "The person is signed out on this device. Unsaved work there is lost.",
      "Other sessions of the account stay active, and it can sign in again.",
    ],
    reversibility: "A revoked session cannot be restored. The person has to sign in again.",
  },
  revoke_account_sessions: {
    question: "Revoke every session of this account?",
    effects: [
      "The person is signed out on all devices at once. Unsaved work is lost.",
      "The account itself stays usable. Somebody who knows its password can sign in again.",
    ],
    reversibility: "Revoked sessions cannot be restored. The person has to sign in again on each device.",
  },
  suspend_account: {
    question: "Suspend this account?",
    effects: [
      "Nobody can sign in with the account until the time limit ends, its owner included.",
      "Sessions that are open may keep working. Revoke them as well if they are suspicious.",
    ],
    reversibility: "It ends by itself at the time limit, which starts when the application confirms.",
    durations: [DAY, HOUR, 7 * DAY],
  },
  rate_limit: {
    question: "Limit requests from this address?",
    effects: [
      "The provider slows down requests from this address. Normal use mostly keeps working.",
      "An attacker can continue slowly, or from another address.",
    ],
    reversibility: "It ends by itself at the time limit, and can be removed earlier.",
    durations: [HOUR, 15, DAY],
  },
  block_ip: {
    question: "Block this address?",
    effects: [
      "The provider refuses every request from this address to this application.",
      "An attacker can continue from another address.",
    ],
    reversibility: "It ends by itself at the time limit, and can be removed earlier.",
    durations: [HOUR, DAY, 7 * DAY],
  },
};

interface ResponseRequest {
  incident: Incident;
  option: ResponseOption;
  reason: string;
  durationMinutes: number;
  /** Version of the named session, for responses about sessions. */
  sessionVersion: number;
}

function send(service: SecurityCenterService, request: ResponseRequest) {
  const { incident, option, reason, durationMinutes, sessionVersion } = request;
  const { kind, reference } = option;
  const shared = { applicationId: incident.applicationId, incidentId: incident.id, reason };
  switch (kind) {
    case "revoke_session":
    case "revoke_account_sessions":
      return service.sessions.revoke({
        ...shared,
        sessionId: reference,
        extent: kind === "revoke_session" ? "session" : "account",
        expectedVersion: sessionVersion,
      });
    case "suspend_account":
      return service.accounts.suspend({ ...shared, accountId: reference, durationMinutes });
    case "block_ip":
    case "rate_limit":
      return service.network.createRestriction({
        ...shared,
        ip: reference,
        type: kind === "block_ip" ? "block" : "rate_limit",
        durationMinutes,
      });
  }
}

interface ResponseDialogProps {
  incident: Incident;
  application: Application;
  option: ResponseOption;
  onClose: () => void;
}

/** The last step before a response is requested: what, where, for how long, and why. */
export function ResponseDialog({ incident, application, option, onClose }: ResponseDialogProps) {
  const { kind, target, reference, unverified, needsApproval } = option;
  const { question, effects, reversibility, durations } = EXPLAIN[kind];
  const [duration, setDuration] = useState(durations?.[0] ?? 0);
  const { data: sessions } = useQuery(queries.sessions(application.id));
  const { data: sources } = useQuery(queries.networkSources(application.id));
  const request = useServiceMutation(send);

  const account = incident.affected.find((resource) => resource.kind === "account");
  const aboutAddress = kind === "block_ip" || kind === "rate_limit";
  const source = aboutAddress ? sources?.find(({ ip }) => ip === reference) : undefined;
  const wholeAccount = kind === "revoke_account_sessions";
  const targets: [string, ReactNode][] = aboutAddress
    ? [["Address", reference]]
    : [
        ["Account", account?.label ?? target],
        ["Account id", account?.reference],
        ...(kind === "revoke_session" ? [["Session", reference] as [string, ReactNode]] : []),
        ...(wholeAccount ? [["Sessions", "Every active one"] as [string, ReactNode]] : []),
      ];
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={question}
      scope={
        <AppliesTo application={application} targets={[...targets, ["Incident", <Mono key="v">{incident.id}</Mono>]]} />
      }
      effects={effects}
      reversibility={reversibility}
      notice={
        <>
          {aboutAddress && (
            <Notice tone="warning" title="Other people may use this address">
              {source?.networkNote && `${source.networkNote} `}
              Offices, mobile networks and VPNs share one address between many people. They would be affected too.
            </Notice>
          )}
          {unverified && (
            <Notice tone="warning" title="This capability was never verified">
              {application.name} has it set up, but has not confirmed it once yet. The request may fail.
            </Notice>
          )}
          <Notice tone="demo" title="Demonstration only">
            {needsApproval && "Somebody else has to approve this first. "}
            It changes the demo records. No real application, account or firewall is touched.
          </Notice>
        </>
      }
      fields={
        durations && (
          <Field label="Time limit" required>
            <Select
              value={String(duration)}
              onValueChange={(minutes) => setDuration(Number(minutes))}
              options={durations
                .toSorted((a, b) => a - b)
                .map((minutes) => ({ value: String(minutes), label: formatDuration(minutes) }))}
            />
          </Field>
        )
      }
      // Several devices at once deserve more than one click.
      confirmPhrase={wholeAccount ? account?.reference : undefined}
      confirmLabel={needsApproval ? "Send for approval" : responseLabel[kind]}
      onConfirm={async (reason) => {
        await request.mutateAsync({
          incident,
          option,
          reason,
          durationMinutes: duration,
          sessionVersion: sessions?.find(({ id }) => id === reference)?.version ?? 0,
        });
        toast({
          tone: "pending",
          title: needsApproval ? "Sent for approval" : "Action requested",
          description: "Nothing is confirmed yet. Follow it under Response on this page.",
        });
      }}
    />
  );
}
