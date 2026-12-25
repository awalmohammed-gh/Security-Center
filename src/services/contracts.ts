import type {
  ActivitySeries,
  Application,
  ApplicationScope,
  AppNotification,
  AppSession,
  AuditRecord,
  DetectionRule,
  EventCategory,
  EventOutcome,
  EventSeverity,
  Incident,
  IncidentStatus,
  Integration,
  ISODate,
  NetworkSource,
  ResponseAction,
  Restriction,
  SecurityEvent,
  Severity,
  TeamMember,
} from "@/domain/types";

/**
 * The boundary between the UI and whatever provides its data.
 *
 * Stage One: `services/mock` implements this in memory.
 * Stage Two: an HTTP client implements it. No component should need to change.
 *
 * Rules for implementations:
 *  - throw only `ServiceError`;
 *  - return copies that callers may keep;
 *  - enforce permission and application scope, whatever the UI sent;
 *  - never report an action as `enforced` before the target confirms it.
 */

export interface DateWindow {
  from: ISODate;
  to: ISODate;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface PageRequest<SortKey extends string> {
  page: number;
  pageSize: number;
  sort?: { key: SortKey; direction: "asc" | "desc" };
}

export type EventSortKey = "occurredAt" | "severity" | "category" | "applicationId" | "outcome";

export interface EventQuery extends PageRequest<EventSortKey> {
  scope: ApplicationScope;
  window?: DateWindow;
  search?: string;
  categories?: EventCategory[];
  severities?: EventSeverity[];
  outcomes?: EventOutcome[];
  /** Exact address. Use `search` for partial matches. */
  sourceIp?: string;
  /** Exact account or session id. */
  subject?: string;
  ruleId?: string;
  incidentId?: string;
}

export interface IncidentQuery {
  scope: ApplicationScope;
  window?: DateWindow;
  search?: string;
  statuses?: IncidentStatus[];
  severities?: Severity[];
}

export interface AuditQuery extends PageRequest<"at" | "actor" | "action"> {
  scope: ApplicationScope;
  window?: DateWindow;
  search?: string;
}

export interface ActivityBucket {
  start: ISODate;
  end: ISODate;
  counts: Record<ActivitySeries, number>;
}

export interface OverviewMetrics {
  applications: { total: number } & Record<Application["monitoringStatus"], number>;
  events: { total: number; previous: number | null };
  incidents: { open: number; bySeverity: Record<Severity, number> };
  /** Requests an enforcement point confirmed it blocked, challenged or limited. */
  handledRequests: number;
  /** Sessions whose revocation the owning application confirmed. */
  revokedSessions: number;
  /** Response actions waiting for an approver right now. */
  pendingApprovals: number;
}

export interface RevokeSessionsInput {
  applicationId: string;
  sessionId: string;
  /** `account` covers every active session of the account that owns `sessionId`. */
  extent: "session" | "account";
  reason: string;
  incidentId?: string;
  /** Version the administrator was looking at. A mismatch is a conflict. */
  expectedVersion: number;
}

export interface CreateRestrictionInput {
  applicationId: string;
  ip: string;
  type: "block" | "rate_limit";
  reason: string;
  durationMinutes: number;
  incidentId?: string;
}

export type Topic =
  | "applications"
  | "events"
  | "incidents"
  | "sessions"
  | "network"
  | "rules"
  | "actions"
  | "audit"
  | "notifications"
  | "team";

export interface SecurityCenterService {
  readonly mode: "demo" | "live";
  /** Pushes the topics that changed. The live client can back this with SSE. */
  subscribe(listener: (topics: Topic[]) => void): () => void;

  applications: {
    list(): Promise<Application[]>;
    get(id: string): Promise<Application>;
    integrations(scope: ApplicationScope): Promise<Integration[]>;
  };
  events: {
    list(query: EventQuery): Promise<Page<SecurityEvent>>;
    get(id: string): Promise<SecurityEvent>;
  };
  analytics: {
    overview(scope: ApplicationScope, window: DateWindow): Promise<OverviewMetrics>;
    activity(scope: ApplicationScope, window: DateWindow): Promise<ActivityBucket[]>;
  };
  incidents: {
    list(query: IncidentQuery): Promise<Incident[]>;
    get(id: string): Promise<Incident>;
    setStatus(input: {
      id: string;
      status: IncidentStatus;
      reason?: string;
      expectedVersion: number;
    }): Promise<Incident>;
    assign(input: { id: string; memberId: string | null; expectedVersion: number }): Promise<Incident>;
    addNote(input: { id: string; content: string }): Promise<Incident>;
  };
  sessions: {
    list(scope: ApplicationScope): Promise<AppSession[]>;
    get(id: string): Promise<AppSession>;
    revoke(input: RevokeSessionsInput): Promise<ResponseAction>;
  };
  network: {
    sources(scope: ApplicationScope): Promise<NetworkSource[]>;
    restrictions(scope: ApplicationScope): Promise<Restriction[]>;
    createRestriction(input: CreateRestrictionInput): Promise<ResponseAction>;
    removeRestriction(input: { id: string; reason: string }): Promise<ResponseAction>;
  };
  rules: { list(scope: ApplicationScope): Promise<DetectionRule[]> };
  actions: {
    list(scope: ApplicationScope): Promise<ResponseAction[]>;
    get(id: string): Promise<ResponseAction>;
    decide(input: { id: string; decision: "approve" | "reject"; reason: string }): Promise<ResponseAction>;
  };
  audit: { list(query: AuditQuery): Promise<Page<AuditRecord>> };
  notifications: {
    list(): Promise<AppNotification[]>;
    markRead(ids: string[] | "all"): Promise<void>;
  };
  team: {
    list(): Promise<TeamMember[]>;
    current(): Promise<TeamMember>;
  };
}

/** Demonstration-only controls. The live build will not provide these. */
export type ScenarioId =
  | "normal"
  | "failed_logins"
  | "compromised_session"
  | "api_flood"
  | "privileged_activity"
  | "integration_failure";

export type DemoFault = "none" | "unavailable" | "rate_limited" | "forbidden";

export interface DemoControls {
  readonly scenarios: { id: ScenarioId; name: string; description: string }[];
  runScenario(id: ScenarioId): { applicationId: string; incidentId?: string; summary: string };
  /** Restores the seeded records, relative to the current time. */
  reset(): void;
  /** Changes which team member the demo acts as. */
  actAs(memberId: string): void;
  /** The failure being simulated right now. */
  readonly fault: DemoFault;
  /** Makes every request fail in a chosen way, for reviewing error states. */
  setFault(fault: DemoFault): void;
  /** Makes the next response action end as failed instead of confirmed. */
  failNextAction(): void;
}
