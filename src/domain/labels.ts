import type { Permission } from "./permissions";
import type {
  ActionStatus,
  ActivitySeries,
  CapabilityState,
  EventCategory,
  EventOutcome,
  EventSeverity,
  IncidentResponse,
  IncidentStatus,
  IntegrationStatus,
  MonitoringStatus,
  ResponseCapability,
  Role,
  SessionStatus,
  TimelineKind,
} from "./types";

/**
 * One place for every user-facing term, so a status never gets two names.
 */

export const severityLabel: Record<EventSeverity, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
  info: "Info",
};

export const categoryLabel: Record<EventCategory, string> = {
  authentication: "Authentication",
  authorization: "Authorization",
  api_abuse: "API abuse",
  file_security: "File upload security",
  session: "Session activity",
  admin_change: "Administrative change",
  firewall: "Firewall activity",
  payment: "Payment security",
  integration: "Integration health",
};

export const outcomeLabel: Record<EventOutcome, string> = {
  allowed: "Allowed",
  failed: "Failed",
  denied: "Denied",
  rejected: "Rejected",
  rate_limited: "Rate limited",
  challenged: "Challenged",
  blocked: "Blocked",
  completed: "Completed",
  observed: "Observed only",
};

export const seriesLabel: Record<ActivitySeries, string> = {
  auth_failure: "Authentication failures",
  authz_denied: "Authorization denials",
  suspicious_request: "Suspicious requests",
  confirmed_response: "Confirmed responses",
};

export const incidentStatusLabel: Record<IncidentStatus, string> = {
  open: "Open",
  investigating: "Investigating",
  contained: "Contained",
  resolved: "Resolved",
  false_positive: "False positive",
};

export const monitoringStatusLabel: Record<MonitoringStatus, string> = {
  operational: "Operational",
  delayed: "Delayed",
  degraded: "Degraded",
  disconnected: "Disconnected",
  not_configured: "Not configured",
};

export const monitoringStatusHelp: Record<MonitoringStatus, string> = {
  operational: "Events are arriving on schedule and all checks pass.",
  delayed: "The integration is reachable, but events are arriving late.",
  degraded: "Some events or capabilities are failing.",
  disconnected: "No events are being received. Activity in this application is not visible here.",
  not_configured: "Registered, but no integration has been set up.",
};

export const integrationStatusLabel: Record<IntegrationStatus, string> = {
  connected: "Connected",
  delayed: "Delayed",
  disconnected: "Disconnected",
  auth_failed: "Authentication failed",
  invalid_format: "Invalid event format",
  insufficient_permissions: "Insufficient permissions",
  not_configured: "Not configured",
};

export const capabilityLabel: Record<ResponseCapability, string> = {
  session_visibility: "Session visibility",
  session_revocation: "Session revocation",
  account_suspension: "Account suspension",
  rate_limiting: "Rate limiting",
  ip_restriction: "IP restriction",
};

export const capabilityStateLabel: Record<CapabilityState, string> = {
  verified: "Verified",
  configured: "Configured, not verified",
  unsupported: "Unsupported",
};

export const sessionStatusLabel: Record<SessionStatus, string> = {
  active: "Active",
  revocation_pending: "Revocation pending",
  revoked: "Revoked",
  expired: "Expired",
};

export const responseLabel: Record<IncidentResponse, string> = {
  revoke_session: "Revoke session",
  revoke_account_sessions: "Revoke all account sessions",
  suspend_account: "Suspend account",
  block_ip: "Block IP address",
  rate_limit: "Apply rate limit",
  remove_restriction: "Remove restriction",
  escalate: "Escalate incident",
  mark_false_positive: "Mark as false positive",
};

export const actionStatusLabel: Record<ActionStatus, string> = {
  proposed: "Proposed",
  awaiting_approval: "Awaiting approval",
  approved: "Approved",
  requested: "Action requested",
  processing: "Processing",
  enforced: "Successfully enforced",
  failed: "Failed",
  unsupported: "Unsupported",
  expired: "Expired",
  reverted: "Reverted",
  rejected: "Rejected",
};

export const actionStatusHelp: Record<ActionStatus, string> = {
  proposed: "A rule suggested this. Nobody has asked for it yet.",
  awaiting_approval: "An authorized administrator must approve this before anything is sent.",
  approved: "Approved, but not yet sent to the application or provider.",
  requested: "Sent. Nothing has been confirmed yet.",
  processing: "The application or provider is working on it. Nothing has been confirmed yet.",
  enforced: "The application or provider confirmed the action took effect.",
  failed: "The action did not take effect. The target is unchanged.",
  unsupported: "The connected application or provider cannot perform this action.",
  expired: "The action or restriction reached its time limit and no longer applies.",
  reverted: "The action was undone.",
  rejected: "An approver declined the request. Nothing was sent.",
};

export const timelineKindLabel: Record<TimelineKind, string> = {
  detection: "Detection",
  system: "Console",
  investigator: "Investigator",
  requested: "Requested",
  confirmed: "Confirmed result",
  failed: "Failed result",
};

export const roleLabel: Record<Role, string> = {
  platform_owner: "Platform Owner",
  security_admin: "Security Administrator",
  security_analyst: "Security Analyst",
  auditor: "Read-Only Auditor",
};

export const permissionLabel: Record<Permission, string> = {
  "record.view": "See security records",
  "incident.triage": "Investigate and close incidents, write notes",
  "incident.manage": "Assign incidents to others",
  "response.request": "Ask for response actions",
  "response.execute": "Carry out response actions",
  "response.approve": "Decide on requests of others",
  "rule.manage": "Change detection rules",
  "integration.manage": "Manage applications and integrations",
  "team.manage": "Manage the team and its permissions",
  "report.export": "Create and export reports",
};
