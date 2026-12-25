/**
 * Domain model for Rexal Security Center.
 *
 * Every record that belongs to a connected application carries `applicationId`.
 * The backend must enforce that boundary itself; UI filtering is not isolation.
 * All timestamps are ISO 8601 strings in UTC.
 */

import type { EventType } from "./catalog";
import type { RuleGrouping, SignalId } from "./signals";

export type ISODate = string;

/** A single application, or every application the member may access. */
export type ApplicationScope = "all" | (string & {});

/* ── Classification ─────────────────────────────────────────────────────── */

export const SEVERITIES = ["critical", "high", "medium", "low"] as const;
export type Severity = (typeof SEVERITIES)[number];

/** Events can also be purely informational. Incidents never are. */
export const EVENT_SEVERITIES = [...SEVERITIES, "info"] as const;
export type EventSeverity = (typeof EVENT_SEVERITIES)[number];

export const EVENT_CATEGORIES = [
  "authentication",
  "authorization",
  "api_abuse",
  "file_security",
  "session",
  "admin_change",
  "firewall",
  "payment",
  "integration",
] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

/**
 * What happened to the request or operation. `blocked`, `challenged` and
 * `rate_limited` are only used when the enforcing system reported them.
 */
export const EVENT_OUTCOMES = [
  "allowed",
  "failed",
  "denied",
  "rejected",
  "rate_limited",
  "challenged",
  "blocked",
  "completed",
  "observed",
] as const;
export type EventOutcome = (typeof EVENT_OUTCOMES)[number];

/** Chart classification. One event belongs to at most one series. */
export const ACTIVITY_SERIES = [
  "auth_failure",
  "authz_denied",
  "suspicious_request",
  "confirmed_response",
] as const;
export type ActivitySeries = (typeof ACTIVITY_SERIES)[number];

/* ── Applications ───────────────────────────────────────────────────────── */

export type MonitoringStatus =
  | "operational"
  | "delayed"
  | "degraded"
  | "disconnected"
  | "not_configured";

/** What an application reports. It cannot be monitored for anything else. */
export const MONITORING_CAPABILITIES = [
  "authentication",
  "authorization",
  "api",
  "files",
  "admin_audit",
  "sessions",
  "firewall",
  "business_logic",
] as const;
export type MonitoringCapability = (typeof MONITORING_CAPABILITIES)[number];

export const RESPONSE_CAPABILITIES = [
  "session_visibility",
  "session_revocation",
  "account_suspension",
  "rate_limiting",
  "ip_restriction",
] as const;
export type ResponseCapability = (typeof RESPONSE_CAPABILITIES)[number];

/** `configured` means set up but never proven to work. */
export type CapabilityState = "verified" | "configured" | "unsupported";

export type ApplicationIcon = "leaf" | "store" | "home" | "users" | "orbit" | "box";

export interface Application {
  id: string;
  name: string;
  description: string;
  icon: ApplicationIcon;
  type: string;
  environment: "production" | "staging";
  technology: string;
  url?: string;
  monitoringStatus: MonitoringStatus;
  /** Plain-language reason for any status other than operational. */
  statusDetail?: string;
  lastEventAt?: ISODate;
  /** Event groups this application reports. */
  monitoring: MonitoringCapability[];
  /** Response actions this application, or its protection provider, supports. */
  capabilities: Record<ResponseCapability, CapabilityState>;
  protectionProvider?: string;
  createdAt: ISODate;
}

export type IntegrationStatus =
  | "connected"
  | "delayed"
  | "disconnected"
  | "auth_failed"
  | "invalid_format"
  | "insufficient_permissions"
  | "not_configured";

export interface Integration {
  id: string;
  applicationId: string;
  name: string;
  type: "sdk" | "backend_api" | "signed_webhook" | "firewall_provider";
  status: IntegrationStatus;
  statusDetail?: string;
  permissions: string[];
  lastSuccessAt?: ISODate;
  lastFailureAt?: ISODate;
  failures24h: number;
}

/* ── Events ─────────────────────────────────────────────────────────────── */

/** Accounts are masked by the reporting application before they reach the UI. */
export interface AccountRef {
  id: string;
  label: string;
  role: string;
  privileged: boolean;
}

export interface SecurityEvent {
  id: string;
  applicationId: string;
  occurredAt: ISODate;
  /** When it arrived here. Missing when that was not recorded. */
  receivedAt?: ISODate;
  /** Stable machine-readable type. Rules match on this, never on the title. */
  type: EventType;
  category: EventCategory;
  title: string;
  summary: string;
  severity: EventSeverity;
  outcome: EventOutcome;
  series?: ActivitySeries;
  sourceIp?: string;
  account?: AccountRef;
  sessionId?: string;
  ruleId?: string;
  incidentId?: string;
  request?: { method: string; endpoint: string; status: number };
  /** Sanitised key/value metadata. Render as text only. */
  metadata: Record<string, string>;
  /** What investigators wrote about this event. */
  notes?: Note[];
}

/* ── Incidents ──────────────────────────────────────────────────────────── */

export const INCIDENT_STATUSES = [
  "open",
  "investigating",
  "contained",
  "resolved",
  "false_positive",
] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];
/** Incidents that still need somebody. Contained ones are under control, but not finished. */
export const OPEN_INCIDENT_STATUSES: IncidentStatus[] = ["open", "investigating"];

/** Keeps detection, human activity and confirmed results distinguishable. */
export type TimelineKind = "detection" | "system" | "investigator" | "requested" | "confirmed" | "failed";

export interface TimelineEntry {
  id: string;
  at: ISODate;
  kind: TimelineKind;
  title: string;
  detail?: string;
  actor: string;
}

export interface Note {
  id: string;
  authorId: string;
  authorName: string;
  createdAt: ISODate;
  content: string;
}

export interface AffectedResource {
  kind: "account" | "session" | "endpoint" | "service" | "source_ip";
  label: string;
  reference: string;
}

export interface Incident {
  id: string;
  applicationId: string;
  title: string;
  severity: Severity;
  status: IncidentStatus;
  firstDetectedAt: ISODate;
  lastActivityAt: ISODate;
  assigneeId?: string;
  detectionSource: string;
  ruleId?: string;
  /** Missing when a person opened the incident: no rule judged it. */
  confidence?: "high" | "moderate" | "low";
  description: string;
  rationale: string;
  affected: AffectedResource[];
  /** Responses that make sense for this kind of incident. */
  suggestedActions: IncidentResponse[];
  escalated?: boolean;
  /** Set while the incident is resolved or marked as a false positive. */
  closedAt?: ISODate;
  /** What was found, in the words of the person who closed it. */
  resolution?: string;
  timeline: TimelineEntry[];
  notes: Note[];
  /**
   * Incremented when a shared field such as status or assignment changes, to
   * detect stale writes. Notes and response results never conflict with those.
   */
  version: number;
}

/* ── Sessions ───────────────────────────────────────────────────────────── */

export type SessionStatus = "active" | "revocation_pending" | "revoked" | "expired";

export interface AppSession {
  id: string;
  applicationId: string;
  account: AccountRef;
  createdAt: ISODate;
  lastActivityAt: ISODate;
  sourceIp: string;
  /** Derived from IP data. Never a confirmed physical location. */
  approximateLocation?: string;
  client?: string;
  /** The rules that flagged this session. Empty means no rule matched. */
  riskReasons: string[];
  status: SessionStatus;
  revokedAt?: ISODate;
  version: number;
}

/* ── Network ────────────────────────────────────────────────────────────── */

export interface NetworkSource {
  ip: string;
  applicationId: string;
  requestVolume: number;
  detections: number;
  firstSeenAt: ISODate;
  lastSeenAt: ISODate;
  incidentIds: string[];
  networkNote?: string;
}

export interface Restriction {
  id: string;
  applicationId: string;
  ip: string;
  type: "block" | "rate_limit" | "allow";
  provider: string;
  createdBy: string;
  reason: string;
  createdAt: ISODate;
  /** How long it lasts once confirmed. Absent for permanent entries such as allow-list exceptions. */
  durationMinutes?: number;
  /** Set when the provider confirms, so time spent waiting for approval does not count. */
  expiresAt?: ISODate;
  status: ActionStatus;
  actionId?: string;
  incidentId?: string;
}

/* ── Response actions ───────────────────────────────────────────────────── */

/** Actions carried out by a connected application or a protection provider. */
export type ActionKind =
  | "revoke_session"
  | "revoke_account_sessions"
  | "suspend_account"
  | "block_ip"
  | "rate_limit"
  | "remove_restriction";

/** Everything the response panel can offer, including steps that stay inside Rexal. */
export type IncidentResponse = ActionKind | "escalate" | "mark_false_positive";

export const ACTION_STATUSES = [
  "proposed",
  "awaiting_approval",
  "approved",
  "requested",
  "processing",
  "enforced",
  "failed",
  "unsupported",
  "expired",
  "reverted",
  "rejected",
] as const;
export type ActionStatus = (typeof ACTION_STATUSES)[number];

export interface ActionTransition {
  status: ActionStatus;
  at: ISODate;
  actor: string;
  detail?: string;
}

export interface ResponseAction {
  id: string;
  kind: ActionKind;
  applicationId: string;
  /** Human-readable target, for example a session or IP address. */
  target: string;
  /** Ids of the records the action applies to. */
  targetIds: string[];
  status: ActionStatus;
  requestedById: string;
  requestedBy: string;
  requestedAt: ISODate;
  reason: string;
  incidentId?: string;
  /** Set when a rule proposed the action rather than a person. */
  automatedByRuleId?: string;
  /** How long it should last. It starts when the target confirms. */
  durationMinutes?: number;
  expiresAt?: ISODate;
  history: ActionTransition[];
  /** True while no real system carries out the action. */
  simulated: boolean;
}

/* ── Rules ──────────────────────────────────────────────────────────────── */

export type DetectionCategory =
  | "authentication"
  | "authorization"
  | "api_abuse"
  | "input_file"
  | "business_logic";

export type ExecutionMode = "monitor_only" | "require_approval" | "automatic";

export const RULE_RESPONSES = [
  "record",
  "create_incident",
  "notify",
  "request_review",
  "rate_limit",
  "revoke_session",
  "suspend_account",
  "block_ip",
] as const;
export type RuleResponse = (typeof RULE_RESPONSES)[number];

/**
 * "`threshold` or more of `signal`, per `groupBy`, within `windowMinutes`."
 * Structured rather than free text, so a rule can be tested against events.
 */
export interface RuleCondition {
  signal: SignalId;
  threshold: number;
  windowMinutes: number;
  groupBy: RuleGrouping;
}

export interface DetectionRule {
  id: string;
  name: string;
  description: string;
  category: DetectionCategory;
  severity: Severity;
  /** The applications this rule covers, limited to those the member may access. */
  applicationIds: string[];
  /** True when the rule also covers applications the member may not access. */
  appliesElsewhere?: boolean;
  status: "enabled" | "disabled" | "not_configured";
  executionMode: ExecutionMode;
  condition: RuleCondition;
  responses: RuleResponse[];
  /** Source addresses or account ids the rule ignores. */
  exceptions: string[];
  updatedAt: ISODate;
  updatedBy: string;
  lastTriggeredAt?: ISODate;
  version: number;
}

/* ── Audit, notifications, team ─────────────────────────────────────────── */

export interface AuditRecord {
  id: string;
  at: ISODate;
  actor: string;
  actorType: "administrator" | "service";
  action: string;
  applicationId?: string;
  target: string;
  result: "success" | "pending" | "failed" | "denied";
  reason?: string;
  incidentId?: string;
  operationId?: string;
  change?: { field: string; before: string; after: string }[];
}

export type NotificationKind =
  | "incident"
  | "integration"
  | "session"
  | "action_failed"
  | "approval"
  | "rule_change"
  | "administrative"
  | "system";

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  severity: EventSeverity;
  applicationId?: string;
  title: string;
  description: string;
  createdAt: ISODate;
  read: boolean;
  /** Record this notification is about, resolved to a route by the UI. */
  link?: { type: "incident" | "event" | "application" | "action"; id: string };
}

export const ROLES = ["platform_owner", "security_admin", "security_analyst", "auditor"] as const;
export type Role = (typeof ROLES)[number];

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** `all`, or the ids of the applications this member may access. */
  applicationScope: "all" | string[];
  status: "active" | "invited" | "suspended";
  lastActiveAt?: ISODate;
}
