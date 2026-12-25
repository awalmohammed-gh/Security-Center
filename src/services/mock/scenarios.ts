import { reportsEvent } from "@/domain/catalog";
import type { DemoControls, ScenarioId, Topic } from "../contracts";
import { demoSignIn } from "./auth";
import type { MockContext } from "./context";
import type { DemoDatabase } from "./database";
import { BACKGROUND_TEMPLATES } from "./event-templates";
import { createIncident } from "./incident-factory";
import type { ResponseEngine } from "./response-engine";
import { seedAccounts } from "./seed-reference";

export const SCENARIOS: DemoControls["scenarios"] = [
  {
    id: "normal",
    name: "Normal activity",
    description: "Adds everyday sign-ins and session events. No incident is created.",
  },
  {
    id: "failed_logins",
    name: "Repeated failed sign-ins",
    description: "Someone guesses passwords for a Dwadie administrator. No session exists to revoke.",
  },
  {
    id: "compromised_session",
    name: "Possible compromised session",
    description: "A GreenFarm seller session moves to an unknown network. Try revoking it.",
  },
  {
    id: "api_flood",
    name: "High-volume API requests",
    description: "One source floods GreenFarm search. An automatic rule asks for a rate limit.",
  },
  {
    id: "privileged_activity",
    name: "Suspicious privileged activity",
    description: "A Dwadie administrator changes a role and the commission within minutes.",
  },
  {
    id: "integration_failure",
    name: "Monitoring integration failure",
    description: "Dwadie stops sending events. Nothing there can be monitored until it returns.",
  },
];

const ALL_TOPICS: Topic[] = [
  "auth",
  "applications",
  "events",
  "incidents",
  "sessions",
  "network",
  "rules",
  "actions",
  "audit",
  "notifications",
  "team",
];

const account = (app: string, id: string) => seedAccounts[app].find((a) => a.id === id)!;

/** Where each scenario happens. The others are not tied to one application. */
const TAKES_PLACE_IN: Partial<Record<ScenarioId, string>> = {
  failed_logins: "app_dwadie",
  compromised_session: "app_greenfarm",
  api_flood: "app_greenfarm",
  privileged_activity: "app_dwadie",
};

/** A disconnected application cannot report anything, so it has to come back first. */
function reconnect(db: DemoDatabase, applicationId: string): boolean {
  const app = db.application(applicationId)!;
  if (app.monitoringStatus !== "disconnected") return false;
  app.monitoringStatus = "operational";
  app.statusDetail = undefined;
  for (const integration of db.integrations.filter((i) => i.applicationId === applicationId)) {
    if (integration.type === "firewall_provider") continue;
    Object.assign(integration, { status: "connected", statusDetail: undefined, lastSuccessAt: db.nowIso() });
    db.addEvent({
      type: "integration.restored",
      applicationId,
      occurredAt: db.nowIso(),
      summary: "Deliveries are arriving again.",
      severity: "info",
      outcome: "completed",
      metadata: { Integration: integration.name, Check: "Event delivery" },
    });
  }
  return true;
}

interface ScenarioResult {
  applicationId: string;
  incidentId?: string;
  summary: string;
}

const reporting = (db: DemoDatabase) =>
  db.applications.filter((a) => a.monitoringStatus === "operational" || a.monitoringStatus === "degraded");

/** Adds everyday events, spread over the last few minutes. They never lead to an incident. */
function addBackground(
  db: DemoDatabase,
  count: number,
  minutes: number,
  suitable: (template: (typeof BACKGROUND_TEMPLATES)[number]) => boolean = () => true,
) {
  const apps = reporting(db);
  for (let i = 0; i < count; i++) {
    const app = db.random.pick(apps);
    const template = db.random.weighted(
      BACKGROUND_TEMPLATES.filter((t) => suitable(t) && reportsEvent(app.monitoring, t.type)),
    );
    const people = seedAccounts[app.id].filter((a) => template.subject !== "privileged" || a.privileged);
    db.addEvent({
      type: template.type,
      applicationId: app.id,
      occurredAt: db.ago(db.random.next() * minutes),
      summary: template.summary,
      severity: template.severity,
      outcome: template.outcome,
      series: template.series,
      request: template.request,
      metadata: template.metadata ?? {},
      account: db.random.pick(people),
      sourceIp: template.withIp ? db.random.documentationIp() : undefined,
    });
  }
}

const RUNNERS: Record<ScenarioId, (ctx: MockContext, engine: ResponseEngine) => ScenarioResult> = {
  normal({ db }) {
    const count = 18;
    addBackground(db, count, 5, (template) => template.severity === "info");
    const { id: applicationId } = reporting(db)[0];
    return { applicationId, summary: `Added ${count} ordinary events. No incident was created.` };
  },

  failed_logins({ db }) {
    const incident = createIncident(db, {
      applicationId: "app_dwadie",
      title: "Repeated failed sign-ins on an administrator account",
      severity: "high",
      detectedAgo: 0,
      ruleId: "rule_failed_logins",
      confidence: "high",
      account: account("app_dwadie", "usr_dw_1002"),
      sourceIp: db.unusedIp(),
      requestVolume: 268,
      networkNote: "Ownership of this address is not confirmed.",
      description: "Someone tried to sign in to a marketplace administrator account 24 times. None succeeded.",
      rationale: "24 attempts failed within 8 minutes, all from one source. No session exists, so there is nothing to sign out.",
      endpoints: ["POST /api/admin/login"],
      suggestedActions: ["rate_limit", "block_ip", "escalate", "mark_false_positive"],
      evidence: [
        {
          type: "auth.login_failed",
          summary: "The password did not match for a privileged account.",
          severity: "medium",
          outcome: "failed",
          series: "auth_failure",
          request: { method: "POST", endpoint: "/api/admin/login", status: 401 },
          count: 24,
          minutesBefore: [8, 0],
        },
      ],
    });
    return {
      applicationId: "app_dwadie",
      incidentId: incident.id,
      summary: `${incident.id} opened for Dwadie after 24 failed sign-ins.`,
    };
  },

  compromised_session({ db }) {
    const seller = account("app_greenfarm", "usr_gf_7611");
    const sessionId = `ses_gf_${db.random.hex(6)}`;
    const sourceIp = db.unusedIp();
    db.sessions.unshift({
      id: sessionId,
      applicationId: "app_greenfarm",
      account: seller,
      createdAt: db.ago(140),
      lastActivityAt: db.ago(0),
      sourceIp,
      approximateLocation: "Unknown region",
      client: "Firefox on Linux",
      riskReasons: ["Session used from two networks"],
      status: "active",
      version: 1,
    });
    const incident = createIncident(db, {
      applicationId: "app_greenfarm",
      title: "Possible session compromise on a seller account",
      severity: "high",
      detectedAgo: 0,
      ruleId: "rule_session_network",
      confidence: "moderate",
      account: seller,
      sessionId,
      sourceIp,
      networkNote: "First seen in this application today.",
      description: "One seller session was used from two unrelated networks within five minutes.",
      rationale: "The account has never used the second network. A VPN could also explain it.",
      endpoints: ["GET /api/orders"],
      suggestedActions: ["revoke_session", "revoke_account_sessions", "suspend_account", "escalate"],
      evidence: [
        {
          type: "session.new_network",
          summary: "The same session appeared on a second, unrelated network.",
          severity: "high",
          outcome: "observed",
          series: "suspicious_request",
          metadata: { "Client changed": "Yes" },
          count: 2,
          minutesBefore: [5, 0],
        },
      ],
    });
    return {
      applicationId: "app_greenfarm",
      incidentId: incident.id,
      summary: `${incident.id} opened for GreenFarm. The session is still active.`,
    };
  },

  api_flood({ db }, engine) {
    const sourceIp = db.unusedIp();
    const incident = createIncident(db, {
      applicationId: "app_greenfarm",
      title: "High request rate on product search",
      severity: "medium",
      detectedAgo: 0,
      ruleId: "rule_request_rate",
      confidence: "high",
      sourceIp,
      requestVolume: 14_200,
      networkNote: "Hosting provider network. It may carry traffic from many customers.",
      description: "One source is sending far more product searches than any other client.",
      rationale: "GreenFarm reported 32 high-rate intervals from this source in 10 minutes.",
      endpoints: ["GET /api/products/search"],
      suggestedActions: ["rate_limit", "block_ip", "escalate"],
      evidence: [
        {
          type: "api.rate_exceeded",
          summary: "The source exceeded the configured request rate.",
          severity: "medium",
          outcome: "observed",
          series: "suspicious_request",
          request: { method: "GET", endpoint: "/api/products/search", status: 200 },
          count: 32,
          minutesBefore: [10, 0],
        },
      ],
    });
    const restrictionId = db.nextId("rst");
    const app = db.application("app_greenfarm")!;
    const reason = "The request rate exceeded the rule threshold.";
    db.restrictions.unshift({
      id: restrictionId,
      applicationId: app.id,
      ip: sourceIp,
      type: "rate_limit",
      provider: app.protectionProvider!,
      createdBy: "Rule: Unusual request rate",
      reason,
      createdAt: db.nowIso(),
      durationMinutes: 15,
      status: "requested",
      incidentId: incident.id,
    });
    const action = engine.submit({
      kind: "rate_limit",
      applicationId: app.id,
      target: sourceIp,
      targetIds: [restrictionId],
      reason,
      incidentId: incident.id,
      needsApproval: false,
      automatedBy: { ruleId: "rule_request_rate", name: "Unusual request rate" },
    });
    db.restrictions[0].actionId = action.id;
    return {
      applicationId: app.id,
      incidentId: incident.id,
      summary: `${incident.id} opened for GreenFarm. A simulated rate limit was requested automatically.`,
    };
  },

  privileged_activity({ db }) {
    const incident = createIncident(db, {
      applicationId: "app_dwadie",
      title: "Unusual administrator changes in quick succession",
      severity: "critical",
      detectedAgo: 0,
      ruleId: "rule_privilege_change",
      confidence: "moderate",
      account: account("app_dwadie", "usr_dw_1002"),
      sourceIp: db.unusedIp(),
      networkNote: "First seen in this application today.",
      description: "A marketplace administrator granted a new administrator role and lowered the commission.",
      rationale: "Neither change has an approval reference. Both came from a new network.",
      endpoints: ["PATCH /api/users/{id}/role", "PUT /api/settings/commission"],
      suggestedActions: ["suspend_account", "block_ip", "escalate", "mark_false_positive"],
      evidence: [
        {
          type: "authz.role_changed",
          summary: "The role changed from Vendor staff to Marketplace administrator.",
          severity: "high",
          outcome: "completed",
          request: { method: "PATCH", endpoint: "/api/users/{id}/role", status: 200 },
          metadata: { "Previous role": "Vendor staff", "New role": "Marketplace administrator", "Approval reference": "Missing" },
          count: 1,
          minutesBefore: [4, 4],
        },
        {
          type: "payment.commission_changed",
          summary: "The marketplace commission changed from 12% to 2%.",
          severity: "critical",
          outcome: "completed",
          request: { method: "PUT", endpoint: "/api/settings/commission", status: 200 },
          metadata: { "Previous value": "12%", "New value": "2%", "Approval reference": "Missing" },
          count: 1,
          minutesBefore: [0, 0],
        },
      ],
    });
    return {
      applicationId: "app_dwadie",
      incidentId: incident.id,
      summary: `${incident.id} opened for Dwadie after two unapproved changes.`,
    };
  },

  integration_failure({ db }) {
    const app = db.application("app_dwadie")!;
    const now = db.nowIso();
    app.monitoringStatus = "disconnected";
    app.statusDetail = "The webhook stopped responding. New activity is not visible here.";
    const hook = db.integrations.find((i) => i.id === "int_dw_hook")!;
    Object.assign(hook, {
      status: "disconnected",
      statusDetail: "Five deliveries in a row timed out.",
      lastFailureAt: now,
      failures24h: hook.failures24h + 5,
    });
    db.addEvent({
      type: "integration.disconnected",
      applicationId: app.id,
      occurredAt: now,
      summary: "Five deliveries in a row timed out. No new events are arriving.",
      severity: "high",
      outcome: "failed",
      metadata: { Integration: hook.name, Check: "Event delivery" },
    });
    return {
      applicationId: app.id,
      summary: "Dwadie is disconnected. Its website may still work, but Rexal cannot see its activity.",
    };
  },
};

export function createDemoControls(ctx: MockContext, engine: ResponseEngine): DemoControls {
  return {
    scenarios: SCENARIOS,
    signIn: demoSignIn(ctx.db.team),
    get fault() {
      return ctx.fault;
    },
    runScenario(id) {
      const { db } = ctx;
      const home = TAKES_PLACE_IN[id];
      const reconnected = home !== undefined && reconnect(db, home);
      const result = RUNNERS[id](ctx, engine);
      if (reconnected) {
        result.summary = `${db.application(result.applicationId)!.name} was reconnected first. ${result.summary}`;
      }
      db.commitEvents();
      const incident = db.incidents.find((i) => i.id === result.incidentId);
      if (incident || id === "integration_failure") {
        db.notifications.unshift({
          id: db.nextId("ntf"),
          kind: incident ? "incident" : "integration",
          severity: incident?.severity ?? "high",
          applicationId: result.applicationId,
          title: incident?.title ?? `${db.application(result.applicationId)!.name} stopped sending events`,
          description: incident ? `${incident.id} needs attention.` : result.summary,
          createdAt: db.nowIso(),
          read: false,
          link: incident
            ? { type: "incident", id: incident.id }
            : { type: "application", id: result.applicationId },
        });
      }
      ctx.emit(ALL_TOPICS);
      return result;
    },
    receiveEvents(withinMinutes = 1) {
      const count = 1 + Math.floor(ctx.db.random.next() * (withinMinutes ? 5 : 2));
      addBackground(ctx.db, count, withinMinutes);
      ctx.db.commitEvents();
      ctx.emit(["events", "applications"]);
      return count;
    },
    reset() {
      ctx.reset();
      ctx.emit(ALL_TOPICS);
    },
    actAs(memberId) {
      ctx.actAs(memberId);
      ctx.emit(ALL_TOPICS);
    },
    expireSignIn() {
      ctx.setSignIn({ status: "signed_out", reason: "expired" });
    },
    setFault(fault) {
      ctx.fault = fault;
      ctx.emit(ALL_TOPICS);
    },
    failNextAction() {
      ctx.failNext = true;
    },
  };
}
