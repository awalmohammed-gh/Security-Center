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
  Role,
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
  /** Arrival, not occurrence: events can arrive late. For a display that stands still. */
  receivedUntil?: ISODate;
  receivedAfter?: ISODate;
}

/** The filters of an event list, without its pages. */
export type EventFilter = Omit<EventQuery, keyof PageRequest<EventSortKey>>;

export interface EventSummary {
  total: number;
  bySeverity: Record<EventSeverity, number>;
  /** Requests that were denied, rejected, limited, challenged or blocked. */
  refused: number;
  /** Different source addresses. */
  sources: number;
}

/** What two events have in common. It never proves that the same person caused both. */
export type SharedTrait = "source_ip" | "account" | "session";
export interface RelatedEvent extends SecurityEvent {
  shared: SharedTrait[];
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

export interface SuspendAccountInput {
  applicationId: string;
  accountId: string;
  reason: string;
  durationMinutes: number;
  incidentId?: string;
}

export interface CreateRestrictionInput {
  applicationId: string;
  ip: string;
  type: "block" | "rate_limit";
  reason: string;
  durationMinutes: number;
  incidentId?: string;
}

export type OverviewReport = "figures" | "activity" | "incidents";

/** A table that is ready to be saved. Every row says that it is simulated, if it is. */
export interface ReportTable {
  fileName: string;
  columns: string[];
  rows: (string | number)[][];
}

/** Who is signed in to the console. It never carries a token or a password. */
export type SignInSession =
  | { status: "signed_out"; reason?: SignedOutReason }
  /** The password was right, and a second factor is still needed. The address is masked. */
  | { status: "mfa_required"; email: string }
  | { status: "signed_in"; member: TeamMember; signedInAt: ISODate; expiresAt: ISODate };

export type SignedOutReason = "signed_out" | "expired" | "challenge_expired" | "too_many_codes";
export type SecondFactor = "authenticator" | "recovery_code";

export const SEARCH_KINDS = ["application", "incident", "account", "session", "event"] as const;
export type SearchKind = (typeof SEARCH_KINDS)[number];

export interface SearchHit {
  kind: SearchKind;
  id: string;
  applicationId: string;
  title: string;
  detail: string;
}

export interface SearchGroup {
  kind: SearchKind;
  /** All matches, of which `hits` holds the first few. */
  total: number;
  hits: SearchHit[];
}

export type Topic =
  | "auth"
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

  auth: {
    session(): Promise<SignInSession>;
    /** Checks the password. A second factor is always asked for afterwards. */
    signIn(input: { email: string; password: string }): Promise<SignInSession>;
    verify(input: { method: SecondFactor; code: string }): Promise<SignInSession>;
    signOut(): Promise<void>;
    /** Resolves the same way whether or not the account exists. */
    requestPasswordReset(input: { email: string }): Promise<void>;
  };
  platform: {
    /** Fails when the console's own service does not respond. */
    health(): Promise<{ checkedAt: ISODate }>;
    search(input: { scope: ApplicationScope; text: string }): Promise<SearchGroup[]>;
  };
  applications: {
    list(): Promise<Application[]>;
    get(id: string): Promise<Application>;
    integrations(scope: ApplicationScope): Promise<Integration[]>;
  };
  events: {
    list(query: EventQuery): Promise<Page<SecurityEvent>>;
    get(id: string): Promise<SecurityEvent>;
    summary(filter: EventFilter): Promise<EventSummary>;
    /** Events of the same application that share an address, account or session, a week around it. */
    related(input: { of: "event" | "incident"; id: string; limit: number }): Promise<{ items: RelatedEvent[]; total: number }>;
    addNote(input: { id: string; content: string }): Promise<SecurityEvent>;
  };
  analytics: {
    overview(scope: ApplicationScope, window: DateWindow): Promise<OverviewMetrics>;
    activity(scope: ApplicationScope, window: DateWindow): Promise<ActivityBucket[]>;
    /** Checks the permission to export, and records the export in the audit log. */
    export(input: { report: OverviewReport; scope: ApplicationScope; window: DateWindow }): Promise<ReportTable>;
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
    /** Opens an incident for an event that no rule turned into one, and gives it to the caller. */
    createFromEvent(input: { eventId: string; title: string; severity: Severity; reason: string }): Promise<Incident>;
    /** Marks the incident as urgent and notifies everyone who may see it. */
    escalate(input: { id: string; reason: string; expectedVersion: number }): Promise<Incident>;
  };
  sessions: {
    list(scope: ApplicationScope): Promise<AppSession[]>;
    get(id: string): Promise<AppSession>;
    revoke(input: RevokeSessionsInput): Promise<ResponseAction>;
  };
  accounts: {
    /** Suspends an account of a connected application for a limited time. */
    suspend(input: SuspendAccountInput): Promise<ResponseAction>;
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
  team: { list(): Promise<TeamMember[]> };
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
  /** Made-up credentials. They open this demonstration and nothing else. */
  readonly signIn: {
    accounts: { email: string; name: string; role: Role; note?: string }[];
    password: string;
    code: string;
    recoveryCode: string;
  };
  readonly scenarios: { id: ScenarioId; name: string; description: string }[];
  runScenario(id: ScenarioId): { applicationId: string; incidentId?: string; summary: string };
  /** Adds the few events that could have arrived in the last minutes, or just now with 0. Returns how many. */
  receiveEvents(withinMinutes?: number): number;
  /** Restores the seeded records, relative to the current time. */
  reset(): void;
  /** Changes which team member is signed in, without signing in again. */
  actAs(memberId: string): void;
  /** Ends the sign-in as if its time had run out. */
  expireSignIn(): void;
  /** The failure being simulated right now. */
  readonly fault: DemoFault;
  /** Makes every request fail in a chosen way, for reviewing error states. */
  setFault(fault: DemoFault): void;
  /** Makes the next response action end as failed instead of confirmed. */
  failNextAction(): void;
}
