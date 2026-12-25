import { needsApproval, actionAvailability } from "./responses";
import type {
  ActionKind,
  ActionStatus,
  Application,
  AppSession,
  Incident,
  IncidentResponse,
  IncidentStatus,
  ResponseAction,
  SecurityEvent,
  TeamMember,
} from "./types";

export const CLOSED_INCIDENT_STATUSES: IncidentStatus[] = ["resolved", "false_positive"];

export const isClosed = (status: IncidentStatus) => CLOSED_INCIDENT_STATUSES.includes(status);

/** Claims about the outcome, and undoing one, have to be explained. Picking up work does not. */
export const statusNeedsReason = (from: IncidentStatus, to: IncidentStatus) =>
  to === "contained" || isClosed(to) || isClosed(from);

/** The responses that make sense for what an event names. No session means nobody can be signed out. */
export function responsesFor({ sessionId, account, sourceIp }: SecurityEvent): IncidentResponse[] {
  return [
    ...(sessionId ? (["revoke_session", "revoke_account_sessions"] as const) : []),
    ...(account ? (["suspend_account"] as const) : []),
    ...(sourceIp ? (["rate_limit", "block_ip"] as const) : []),
    "escalate",
    "mark_false_positive",
  ];
}

export type IncidentActionKind = Exclude<ActionKind, "remove_restriction">;

export interface ResponseOption {
  kind: IncidentActionKind;
  /** What it would act on, as shown to people. */
  target: string;
  /** The session, account or address to name in the request. */
  reference: string;
  /** Why it cannot be used right now. Undefined when it can. */
  blocked?: string;
  /** The application says it can do this, but has never proven it. */
  unverified: boolean;
  needsApproval: boolean;
}

interface Situation {
  incident: Pick<Incident, "applicationId" | "affected" | "suggestedActions">;
  application: Pick<Application, "id" | "name" | "capabilities">;
  member: TeamMember;
  sessions: AppSession[];
  actions: ResponseAction[];
}

const UNDER_WAY: ActionStatus[] = ["awaiting_approval", "approved", "requested", "processing"];

/** What can be done about an incident, limited to its own application and to what that supports. */
export function responseOptions({ incident, application, member, sessions, actions }: Situation): ResponseOption[] {
  const reference = (kind: Incident["affected"][number]["kind"]) => incident.affected.find((a) => a.kind === kind);
  const account = reference("account");
  const own = sessions.filter((s) => s.applicationId === application.id);
  const session = own.find((s) => s.id === reference("session")?.reference);
  const accountSessions = own.filter((s) => s.account.id === account?.reference);
  const active = accountSessions.filter((s) => s.status === "active");

  const ip = reference("source_ip")?.reference;
  const address = { label: ip, reference: ip };

  const targets: Record<IncidentActionKind, { label?: string; reference?: string; ids: string[]; missing?: string }> = {
    revoke_session: {
      label: reference("session")?.reference,
      reference: session?.id,
      ids: session ? [session.id] : [],
      missing: !session
        ? `${application.name} no longer reports this session.`
        : session.status === "active" || session.status === "revocation_pending"
          ? undefined
          : `This session is already ${session.status}.`,
    },
    revoke_account_sessions: {
      label: account && `${account.label}, ${active.length} active ${active.length === 1 ? "session" : "sessions"}`,
      // The request names one session, and covers every other of the same account.
      reference: active[0]?.id,
      ids: accountSessions.map((s) => s.id),
      missing: active.length === 0 ? "This account has no active session." : undefined,
    },
    suspend_account: { label: account?.label, reference: account?.reference, ids: account ? [account.reference] : [] },
    block_ip: { ...address, ids: [] },
    rate_limit: { ...address, ids: [] },
  };

  return incident.suggestedActions
    .filter((kind): kind is IncidentActionKind => kind in targets)
    .filter((kind) => targets[kind].label !== undefined)
    .map((kind) => {
      const { label, reference: named = "", ids, missing } = targets[kind];
      const availability = actionAvailability(application, kind);
      // Restrictions name their address, everything else the records it acts on.
      const earlier = actions.filter(
        (a) =>
          a.applicationId === application.id &&
          a.kind === kind &&
          (ids.length > 0 ? a.targetIds.some((id) => ids.includes(id)) : a.target === label),
      );
      const waiting = earlier.find(({ status }) => UNDER_WAY.includes(status));
      const lasting = kind === "suspend_account" || kind === "block_ip" || kind === "rate_limit";
      const blocked =
        availability === "unsupported"
          ? `${application.name} does not support this.`
          : waiting
            ? waiting.status === "awaiting_approval"
              ? "Already requested. It waits for an approval."
              : "Already requested. The result is not confirmed yet."
            : lasting && earlier.some(({ status }) => status === "enforced")
              ? "Already in force."
              : missing;
      return {
        kind,
        target: label!,
        reference: named,
        blocked,
        unverified: availability === "unverified",
        needsApproval: needsApproval(member, {
          kind,
          applicationId: application.id,
          privilegedAccount: accountSessions.some((s) => s.account.privileged),
        }),
      };
    });
}
