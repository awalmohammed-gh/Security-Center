import { can, responseAuthority } from "./permissions";
import type {
  ActionKind,
  Application,
  IncidentResponse,
  ResponseCapability,
  Restriction,
  TeamMember,
} from "./types";

/** The capability an application must have before an action can be offered. */
export const CAPABILITY_FOR: Record<Exclude<ActionKind, "remove_restriction">, ResponseCapability> = {
  revoke_session: "session_revocation",
  revoke_account_sessions: "session_revocation",
  suspend_account: "account_suspension",
  block_ip: "ip_restriction",
  rate_limit: "rate_limiting",
};

export const restrictionCapability = (type: Restriction["type"]): ResponseCapability =>
  type === "rate_limit" ? "rate_limiting" : "ip_restriction";

/** Whether Rexal handles the step itself, without asking another system. */
export const isInternalResponse = (
  response: IncidentResponse,
): response is Exclude<IncidentResponse, ActionKind> =>
  response === "escalate" || response === "mark_false_positive";

export type ActionAvailability = "available" | "unverified" | "unsupported";

export function actionAvailability(
  application: Pick<Application, "capabilities">,
  kind: Exclude<ActionKind, "remove_restriction">,
): ActionAvailability {
  const state = application.capabilities[CAPABILITY_FOR[kind]];
  if (state === "verified") return "available";
  return state === "configured" ? "unverified" : "unsupported";
}

/**
 * Whether the action must wait for a second person.
 *  - Members without response authority always ask first.
 *  - Ending every session of a privileged account is high impact, so everyone
 *    except a Platform Owner needs approval.
 */
export function needsApproval(
  member: TeamMember,
  action: { kind: ActionKind; applicationId: string; privilegedAccount?: boolean },
): boolean {
  if (responseAuthority(member, action.applicationId) !== "execute") return true;
  return (
    action.kind === "revoke_account_sessions" &&
    action.privilegedAccount === true &&
    member.role !== "platform_owner"
  );
}

/** Nobody may approve their own request. */
export function canDecide(
  member: TeamMember,
  action: { applicationId: string; requestedById: string },
): boolean {
  return can(member, "response.approve", action.applicationId) && member.id !== action.requestedById;
}
