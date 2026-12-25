import { eventTypeInfo, reportsEvent } from "@/domain/catalog";
import type {
  AccountRef,
  Application,
  AppNotification,
  AppSession,
  AuditRecord,
  DetectionRule,
  Incident,
  Integration,
  NetworkSource,
  ResponseAction,
  Restriction,
  SecurityEvent,
  TeamMember,
} from "@/domain/types";
import { BACKGROUND_TEMPLATES } from "./event-templates";
import { createIncident } from "./incident-factory";
import { Random } from "./random";
import { INCIDENT_SEED } from "./seed-incidents";
import {
  seedAccounts,
  seedApplications,
  seedIntegrations,
  seedRules,
  seedTeam,
} from "./seed-reference";

const MINUTE = 60_000;
const DAY_MINUTES = 1440;
/** Twice the longest preset, so "previous period" always has data behind it. */
export const HISTORY_DAYS = 60;

/** Events per day, and how many minutes ago each application last reported. */
const TRAFFIC: Record<string, { perDay: number; stoppedAgo: number }> = {
  app_greenfarm: { perDay: 64, stoppedAgo: 1 },
  app_dwadie: { perDay: 52, stoppedAgo: 3 },
  app_homebase: { perDay: 21, stoppedAgo: 41 },
  app_stafflane: { perDay: 15, stoppedAgo: 2 * DAY_MINUTES },
};

const CLIENTS = ["Chrome on Windows", "Safari on macOS", "Chrome on Android", "Safari on iOS", "Firefox on Linux"];
const LOCATIONS = ["Berlin area, DE", "Casablanca area, MA", "Lyon area, FR", "Tunis area, TN", undefined];

const COLLECTIONS = [
  "applications",
  "integrations",
  "rules",
  "team",
  "incidents",
  "sessions",
  "sources",
  "restrictions",
  "actions",
  "audit",
  "notifications",
] as const;
type Collections = Pick<DemoDatabase, (typeof COLLECTIONS)[number]>;

/**
 * What it takes to rebuild a demo after a page refresh. The thousands of
 * background events are regenerated from `epoch`, so only changes are stored.
 */
export interface DemoSnapshot {
  format: 1;
  epoch: number;
  counter: number;
  randomSeed: number;
  collections: Collections;
  addedEvents: SecurityEvent[];
  eventPatches: Record<string, Partial<SecurityEvent>>;
}

/** Keeps a long-running demo from outgrowing browser storage. */
const MAX_SAVED_EVENTS = 1500;

/** In-memory records behind the mock service. Nothing outside `services/mock` may import this. */
export class DemoDatabase {
  readonly random = new Random(20260412);
  /** The moment all seeded timestamps are relative to. */
  readonly epoch: number;
  applications: Application[];
  integrations: Integration[];
  rules: DetectionRule[];
  team: TeamMember[];
  /** Newest first. */
  events: SecurityEvent[] = [];
  incidents: Incident[] = [];
  sessions: AppSession[] = [];
  sources: NetworkSource[] = [];
  restrictions: Restriction[] = [];
  actions: ResponseAction[] = [];
  audit: AuditRecord[] = [];
  notifications: AppNotification[] = [];

  private counter = 1000;
  private clock: () => number;
  private seededEventIds = new Set<string>();
  private eventPatches: Record<string, Partial<SecurityEvent>> = {};

  constructor(options: { now?: () => number; snapshot?: DemoSnapshot } = {}) {
    const { now = Date.now, snapshot } = options;
    this.epoch = snapshot?.epoch ?? now();
    // Time stands still while seeding, so one epoch always gives the same records.
    this.clock = () => this.epoch;
    const ago = (minutes: number) => this.ago(minutes);
    this.applications = seedApplications(ago);
    this.integrations = seedIntegrations(ago);
    this.rules = seedRules(ago);
    this.team = seedTeam(ago);
    this.seedBackgroundEvents();
    for (const spec of INCIDENT_SEED) createIncident(this, spec);
    this.seedSessions();
    this.seedResponses();
    this.seedNotifications();
    this.seededEventIds = new Set(this.events.map((e) => e.id));
    this.clock = now;
    if (snapshot) this.restore(snapshot);
    this.commitEvents();
  }

  toSnapshot(): DemoSnapshot {
    return {
      format: 1,
      epoch: this.epoch,
      counter: this.counter,
      randomSeed: this.random.seed,
      collections: Object.fromEntries(COLLECTIONS.map((key) => [key, this[key]])) as unknown as Collections,
      addedEvents: this.events.filter((e) => !this.seededEventIds.has(e.id)).slice(0, MAX_SAVED_EVENTS),
      eventPatches: this.eventPatches,
    };
  }

  private restore(snapshot: DemoSnapshot) {
    Object.assign(this, snapshot.collections);
    this.eventPatches = snapshot.eventPatches;
    for (const event of this.events) {
      const patch = this.eventPatches[event.id];
      if (patch) Object.assign(event, patch);
    }
    this.events.push(...snapshot.addedEvents);
    this.counter = snapshot.counter;
    this.random.seed = snapshot.randomSeed;
  }

  now(): number {
    return this.clock();
  }

  nowIso(): string {
    return new Date(this.clock()).toISOString();
  }

  ago(minutes: number): string {
    return new Date(this.clock() - minutes * MINUTE).toISOString();
  }

  nextId(prefix: string): string {
    return `${prefix}_${(++this.counter).toString(36)}`;
  }

  nextIncidentId(): string {
    const highest = Math.max(1000, ...this.incidents.map((i) => Number(i.id.slice(4))));
    return `INC-${highest + 1}`;
  }

  memberName(id: string): string {
    return this.team.find((m) => m.id === id)?.name ?? "Unknown member";
  }

  /** An address with no history here, so a new scenario never mixes with an earlier finding. */
  unusedIp(): string {
    const known = new Set([...this.sources, ...this.restrictions].map((r) => r.ip));
    let ip = this.random.documentationIp();
    while (known.has(ip) && known.size < 600) ip = this.random.documentationIp();
    return ip;
  }

  findAccount(applicationId: string, accountId: string): AccountRef | undefined {
    return seedAccounts[applicationId]?.find((a) => a.id === accountId);
  }

  application(id: string): Application | undefined {
    return this.applications.find((a) => a.id === id);
  }

  /** Category and title always come from the event catalogue. Call `commitEvents` when done. */
  addEvent(event: Omit<SecurityEvent, "id" | "category" | "title">): SecurityEvent {
    const { category, title } = eventTypeInfo(event.type);
    const record: SecurityEvent = { ...event, id: this.nextId("evt"), category, title };
    // Seeded events were there before anybody looked, so only later ones "arrive".
    if (this.seededEventIds.size > 0) record.receivedAt = this.nowIso();
    this.events.push(record);
    return record;
  }

  /** Changes an event in a way that survives a page refresh. */
  patchEvent(id: string, patch: Partial<SecurityEvent>) {
    const event = this.events.find((e) => e.id === id);
    if (!event) return;
    Object.assign(event, patch);
    if (this.seededEventIds.has(id)) {
      this.eventPatches[id] = { ...this.eventPatches[id], ...patch };
    }
  }

  /** Restores the newest-first order and everything calculated from events. */
  commitEvents() {
    this.events.sort((a, b) =>
      a.occurredAt < b.occurredAt ? 1 : a.occurredAt > b.occurredAt ? -1 : 0,
    );
    this.refreshDerived();
  }

  /** Values that must always follow from the events, never be typed in by hand. */
  private refreshDerived() {
    for (const app of this.applications) {
      app.lastEventAt = this.events.find((e) => e.applicationId === app.id)?.occurredAt;
    }
    for (const rule of this.rules) {
      rule.lastTriggeredAt = this.events.find((e) => e.ruleId === rule.id)?.occurredAt;
    }
  }

  private seedBackgroundEvents() {
    const { random } = this;
    for (const [applicationId, traffic] of Object.entries(TRAFFIC)) {
      const { monitoring } = this.application(applicationId)!;
      const templates = BACKGROUND_TEMPLATES.filter((t) => reportsEvent(monitoring, t.type));
      const accounts = seedAccounts[applicationId];
      for (let day = 0; day < HISTORY_DAYS; day++) {
        // Days differ, and a few are much busier than their neighbours.
        const busy = random.next() < 0.12 ? 1.9 : 0.7 + random.next() * 0.6;
        const count = Math.round(traffic.perDay * busy);
        for (let i = 0; i < count; i++) {
          const minutesAgo = day * DAY_MINUTES + random.next() * DAY_MINUTES;
          if (minutesAgo < traffic.stoppedAgo) continue;
          const at = new Date(this.now() - minutesAgo * MINUTE);
          const hour = at.getUTCHours();
          const quiet = hour < 6 || hour > 21;
          if (quiet && random.next() < 0.65) continue;
          const template = random.weighted(templates);
          const pool = template.subject === "privileged" ? accounts.filter((a) => a.privileged) : accounts;
          const account = template.subject ? random.pick(pool) : undefined;
          this.addEvent({
            type: template.type,
            applicationId,
            occurredAt: at.toISOString(),
            summary: template.summary,
            severity: template.severity,
            outcome: template.outcome,
            series: template.series,
            request: template.request,
            metadata: template.metadata ?? {},
            account,
            sourceIp: template.withIp ? random.documentationIp() : undefined,
          });
        }
      }
    }
    for (let i = 0; i < 7; i++) {
      this.addEvent({
        type: "integration.delivery_failed",
        applicationId: "app_dwadie",
        occurredAt: this.ago(26 + i * 171),
        summary: "A delivery was refused because its time was missing.",
        severity: "medium",
        outcome: "failed",
        metadata: { Integration: "Dwadie signed webhook", Check: "Event format" },
      });
    }
    this.addEvent({
      type: "integration.disconnected",
      applicationId: "app_stafflane",
      occurredAt: this.ago(2 * DAY_MINUTES),
      summary: "The credential was rejected. No events have arrived since.",
      severity: "high",
      outcome: "failed",
      metadata: { Integration: "Stafflane backend API", Check: "Authentication" },
    });
  }

  private seedSessions() {
    const { random } = this;
    // Sessions named by incidents must exist and must match the incident.
    for (const spec of INCIDENT_SEED) {
      if (!spec.sessionId || !spec.account) continue;
      this.sessions.push({
        id: spec.sessionId,
        applicationId: spec.applicationId,
        account: spec.account,
        createdAt: this.ago(spec.detectedAgo + 18),
        lastActivityAt: this.ago(Math.round(spec.detectedAgo / 12)),
        sourceIp: spec.sourceIp!,
        approximateLocation: "Unknown region",
        client: "Chrome on Linux",
        riskReasons: [this.rules.find((r) => r.id === spec.ruleId)!.name],
        status: "active",
        version: 1,
      });
    }
    const reported = [
      { applicationId: "app_greenfarm", prefix: "gf", count: 17 },
      { applicationId: "app_dwadie", prefix: "dw", count: 14 },
      { applicationId: "app_stafflane", prefix: "sl", count: 2 },
    ];
    for (const { applicationId, prefix, count } of reported) {
      const offset = TRAFFIC[applicationId].stoppedAgo;
      for (let i = 0; i < count; i++) {
        const idle = offset + random.int(1, 180);
        this.sessions.push({
          id: `ses_${prefix}_${random.hex(6)}`,
          applicationId,
          account: seedAccounts[applicationId][i % seedAccounts[applicationId].length],
          createdAt: this.ago(idle + random.int(5, 2600)),
          lastActivityAt: this.ago(idle),
          sourceIp: `192.0.2.${random.int(2, 250)}`,
          approximateLocation: random.pick(LOCATIONS),
          client: random.pick(CLIENTS),
          riskReasons: [],
          status: applicationId !== "app_stafflane" && i % 6 === 5 ? "expired" : "active",
          version: 1,
        });
      }
    }
  }

  private seedResponses() {
    const revokedAt = this.ago(5 * 60 + 8);
    const revoked = this.sessions.find(
      (s) => s.applicationId === "app_dwadie" && s.status === "active" && !s.riskReasons.length,
    )!;
    Object.assign(revoked, { status: "revoked", revokedAt, lastActivityAt: this.ago(5 * 60 + 12), version: 3 });
    revoked.createdAt = this.ago(31 * 60);
    this.addEvent({
      type: "session.revoked",
      applicationId: "app_dwadie",
      occurredAt: revokedAt,
      summary: "The application confirmed that the session no longer works.",
      severity: "info",
      outcome: "completed",
      series: "confirmed_response",
      account: revoked.account,
      sessionId: revoked.id,
      metadata: { "Confirmed by": "Dwadie (demo)" },
    });

    const action = (
      partial: Pick<ResponseAction, "kind" | "applicationId" | "target" | "targetIds" | "reason"> &
        Partial<ResponseAction>,
      memberId: string,
      steps: [ResponseAction["status"], number, string, string?][],
    ): ResponseAction => {
      const record: ResponseAction = {
        id: this.nextId("act"),
        requestedById: memberId,
        requestedBy: this.memberName(memberId),
        requestedAt: this.ago(steps[0][1]),
        status: steps.at(-1)![0],
        history: steps.map(([status, minutes, actor, detail]) => ({
          status,
          at: this.ago(minutes),
          actor,
          detail,
        })),
        simulated: true,
        ...partial,
      };
      this.actions.push(record);
      return record;
    };

    action(
      {
        kind: "revoke_session",
        applicationId: "app_dwadie",
        target: `Session ${revoked.id}`,
        targetIds: [revoked.id],
        reason: "The vendor reported a lost phone.",
      },
      "mem_owner",
      [
        ["requested", 5 * 60 + 10, "Amira Haddad"],
        ["enforced", 5 * 60 + 8, "Dwadie (demo)", "The application confirmed the revocation."],
      ],
    );
    const limited = action(
      {
        kind: "rate_limit",
        applicationId: "app_greenfarm",
        target: "198.51.100.203",
        targetIds: [],
        reason: "The request rate exceeded the rule threshold.",
        incidentId: "INC-1041",
        automatedByRuleId: "rule_request_rate",
        requestedBy: "Rule: Unusual request rate",
      },
      "service",
      [
        ["requested", DAY_MINUTES + 129, "Rule: Unusual request rate"],
        ["enforced", DAY_MINUTES + 128, "Cloudflare (demo)", "Active for 15 minutes."],
        ["expired", DAY_MINUTES + 113, "Cloudflare (demo)", "The time limit was reached."],
      ],
    );
    const blocked = action(
      {
        kind: "block_ip",
        applicationId: "app_greenfarm",
        target: "203.0.113.201",
        targetIds: [],
        reason: "Sustained failed sign-ins across several accounts.",
      },
      "mem_admin",
      [
        ["requested", 9 * 60 + 2, "Jonas Weber"],
        ["enforced", 9 * 60, "Cloudflare (demo)", "The provider confirmed the block."],
      ],
    );
    action(
      {
        kind: "revoke_session",
        applicationId: "app_stafflane",
        target: "Session ses_sl_71c0de",
        targetIds: [],
        reason: "The account belongs to a former employee.",
      },
      "mem_owner",
      [
        ["requested", DAY_MINUTES + 400, "Amira Haddad"],
        ["failed", DAY_MINUTES + 399, "Rexal (demo)", "Stafflane is disconnected and did not respond."],
      ],
    );
    const suspended = seedAccounts.app_dwadie.find((a) => a.id === "usr_dw_2216")!;
    action(
      {
        kind: "suspend_account",
        applicationId: "app_dwadie",
        target: suspended.label,
        targetIds: [suspended.id],
        reason: "Prevent further payout changes while the vendor is contacted.",
        incidentId: "INC-1047",
        durationMinutes: DAY_MINUTES,
      },
      "mem_analyst",
      [["awaiting_approval", 52, "Priya Raman"]],
    );

    const provider = "Cloudflare (demo)";
    this.restrictions.push(
      {
        id: this.nextId("rst"),
        applicationId: "app_greenfarm",
        ip: "203.0.113.201",
        type: "block",
        provider,
        createdBy: "Jonas Weber",
        reason: blocked.reason,
        createdAt: blocked.requestedAt,
        durationMinutes: DAY_MINUTES,
        expiresAt: this.ago(-15 * 60),
        status: "enforced",
        actionId: blocked.id,
      },
      {
        id: this.nextId("rst"),
        applicationId: "app_greenfarm",
        ip: "198.51.100.203",
        type: "rate_limit",
        provider,
        createdBy: "Rule: Unusual request rate",
        reason: limited.reason,
        createdAt: limited.requestedAt,
        durationMinutes: 15,
        expiresAt: this.ago(DAY_MINUTES + 113),
        status: "expired",
        actionId: limited.id,
        incidentId: "INC-1041",
      },
      {
        id: this.nextId("rst"),
        applicationId: "app_greenfarm",
        ip: "192.0.2.14",
        type: "allow",
        provider,
        createdBy: "Amira Haddad",
        reason: "GreenFarm support office.",
        createdAt: this.ago(16 * DAY_MINUTES),
        status: "enforced",
      },
    );
    // Requests the provider confirmed it refused while the block above was active.
    for (let i = 0; i < 23; i++) {
      this.addEvent({
        type: "firewall.blocked",
        applicationId: "app_greenfarm",
        occurredAt: this.ago(9 * 60 - 2 - i * i * 0.5),
        summary: "The provider refused the request because the address is blocked.",
        severity: "low",
        outcome: "blocked",
        series: "confirmed_response",
        sourceIp: "203.0.113.201",
        metadata: { "Confirmed by": provider },
      });
    }
    this.sources.unshift({
      ip: "203.0.113.201",
      applicationId: "app_greenfarm",
      requestVolume: 1_906,
      detections: 64,
      firstSeenAt: this.ago(11 * 60),
      lastSeenAt: this.ago(9 * 60),
      incidentIds: [],
      networkNote: "Ownership of this address is not confirmed.",
    });

    // The audit log repeats what the actions above say happened.
    const verbs: Partial<Record<ResponseAction["kind"], string>> = {
      revoke_session: "Session revocation",
      rate_limit: "Rate limit",
      block_ip: "Firewall restriction",
      suspend_account: "Account suspension",
    };
    const outcomes: Record<string, [string, AuditRecord["result"]]> = {
      requested: ["requested", "pending"],
      awaiting_approval: ["submitted for approval", "pending"],
      enforced: ["confirmed", "success"],
      failed: ["failed", "failed"],
      expired: ["expired", "success"],
    };
    for (const a of this.actions) {
      for (const step of a.history) {
        const [suffix, result] = outcomes[step.status];
        this.audit.push({
          id: this.nextId("aud"),
          at: step.at,
          actor: step.actor,
          actorType: this.team.some((m) => m.name === step.actor) ? "administrator" : "service",
          action: `${verbs[a.kind]} ${suffix}`,
          applicationId: a.applicationId,
          target: a.target,
          result,
          reason: a.reason,
          incidentId: a.incidentId,
          operationId: a.id,
        });
      }
    }
    this.audit.push(
      {
        id: this.nextId("aud"),
        at: this.ago(4 * DAY_MINUTES),
        actor: "Amira Haddad",
        actorType: "administrator",
        action: "Detection rule updated",
        applicationId: "app_greenfarm",
        target: "Unusual request rate",
        result: "success",
        reason: "Reduce matches during weekend campaigns.",
        change: [{ field: "Threshold", before: "10 high-rate reports", after: "20 high-rate reports" }],
      },
      {
        id: this.nextId("aud"),
        at: this.ago(3 * DAY_MINUTES),
        actor: "Amira Haddad",
        actorType: "administrator",
        action: "Application registered",
        applicationId: "app_orbitcrm",
        target: "Orbit CRM",
        result: "success",
      },
    );
    this.audit.sort((a, b) => (a.at < b.at ? 1 : -1));
    this.actions.sort((a, b) => (a.requestedAt < b.requestedAt ? 1 : -1));
  }

  private seedNotifications() {
    const pending = this.actions.find((a) => a.status === "awaiting_approval")!;
    const failed = this.actions.find((a) => a.status === "failed")!;
    for (const incident of this.incidents.filter((i) => i.severity === "critical" || i.severity === "high")) {
      this.notifications.push({
        id: this.nextId("ntf"),
        kind: "incident",
        severity: incident.severity,
        applicationId: incident.applicationId,
        title: incident.title,
        description: `${incident.id} needs attention.`,
        createdAt: incident.firstDetectedAt,
        read: incident.status !== "open",
        link: { type: "incident", id: incident.id },
      });
    }
    this.notifications.push(
      {
        id: this.nextId("ntf"),
        kind: "approval",
        severity: "medium",
        applicationId: pending.applicationId,
        title: "Approval requested: Suspend account",
        description: `${pending.requestedBy} asked to suspend ${pending.target}.`,
        createdAt: pending.requestedAt,
        read: false,
        link: { type: "action", id: pending.id },
      },
      {
        id: this.nextId("ntf"),
        kind: "action_failed",
        severity: "high",
        applicationId: failed.applicationId,
        title: "Session revocation failed",
        description: failed.history.at(-1)!.detail!,
        createdAt: failed.history.at(-1)!.at,
        read: true,
        link: { type: "action", id: failed.id },
      },
      {
        id: this.nextId("ntf"),
        kind: "integration",
        severity: "high",
        applicationId: "app_stafflane",
        title: "Stafflane stopped sending events",
        description: "The integration credential was rejected.",
        createdAt: this.ago(2 * DAY_MINUTES),
        read: true,
        link: { type: "application", id: "app_stafflane" },
      },
    );
    this.notifications.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }
}
