import type { Role, TeamMember } from "./types";

export const PERMISSIONS = [
  "record.view",
  "incident.triage",
  "incident.manage",
  "response.request",
  "response.execute",
  "response.approve",
  "rule.manage",
  "integration.manage",
  "team.manage",
  "report.export",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  platform_owner: PERMISSIONS,
  security_admin: [
    "record.view",
    "incident.triage",
    "incident.manage",
    "response.request",
    "response.execute",
    "response.approve",
    "rule.manage",
    "report.export",
  ],
  security_analyst: ["record.view", "incident.triage", "response.request", "report.export"],
  auditor: ["record.view", "report.export"],
};

export function hasApplicationAccess(member: TeamMember, applicationId: string): boolean {
  return member.applicationScope === "all" || member.applicationScope.includes(applicationId);
}

/**
 * Presentation-level permission check. The mock service repeats it, and the
 * real backend must too: hiding a control is not authorization.
 */
export function can(member: TeamMember, permission: Permission, applicationId?: string): boolean {
  if (member.status !== "active") return false;
  if (!ROLE_PERMISSIONS[member.role].includes(permission)) return false;
  return applicationId === undefined || hasApplicationAccess(member, applicationId);
}

export type ResponseAuthority = "execute" | "request" | "none";

/** Whether a member may act directly, must ask for approval, or can do neither. */
export function responseAuthority(member: TeamMember, applicationId: string): ResponseAuthority {
  if (can(member, "response.execute", applicationId)) return "execute";
  if (can(member, "response.request", applicationId)) return "request";
  return "none";
}
