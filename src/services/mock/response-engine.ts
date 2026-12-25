import { CAPABILITY_FOR, canDecide, restrictionCapability } from "@/domain/responses";
import { responseLabel } from "@/domain/labels";
import type {
  ActionStatus,
  Application,
  AuditRecord,
  ResponseAction,
  ResponseCapability,
  TimelineKind,
} from "@/domain/types";
import type { Topic } from "../contracts";
import { ServiceError } from "../errors";
import type { MockContext } from "./context";

const TOPICS: Topic[] = [
  "actions",
  "sessions",
  "network",
  "incidents",
  "events",
  "applications",
  "audit",
  "notifications",
];

const AUDIT_STEP: Partial<Record<ActionStatus, [suffix: string, result: AuditRecord["result"]]>> = {
  awaiting_approval: ["submitted for approval", "pending"],
  approved: ["approved", "success"],
  rejected: ["rejected", "denied"],
  requested: ["requested", "pending"],
  enforced: ["confirmed", "success"],
  failed: ["failed", "failed"],
  expired: ["expired", "success"],
  reverted: ["reverted", "success"],
};

/** Processing is progress, not a finding, so it stays out of the incident timeline. */
const TIMELINE_STEP: Partial<Record<ActionStatus, [suffix: string, kind: TimelineKind]>> = {
  awaiting_approval: ["submitted for approval", "requested"],
  approved: ["approved", "investigator"],
  rejected: ["rejected", "investigator"],
  requested: ["requested", "requested"],
  enforced: ["confirmed", "confirmed"],
  failed: ["failed", "failed"],
};

export type NewAction = Pick<
  ResponseAction,
  "kind" | "applicationId" | "target" | "targetIds" | "reason" | "incidentId" | "durationMinutes"
> & { needsApproval: boolean; automatedBy?: { ruleId: string; name: string } };

/**
 * Moves response actions through their life cycle:
 *
 *   awaiting approval → approved → requested → processing → enforced | failed
 *
 * Targets only change when the simulated application confirms the result. A
 * requested action never counts as a completed one.
 */
export class ResponseEngine {
  constructor(private readonly ctx: MockContext) {}

  submit(input: NewAction): ResponseAction {
    const { db } = this.ctx;
    const { needsApproval, automatedBy, ...details } = input;
    const action: ResponseAction = {
      ...details,
      id: db.nextId("act"),
      status: needsApproval ? "awaiting_approval" : "requested",
      requestedById: automatedBy ? "service" : this.ctx.actorId,
      requestedBy: automatedBy ? `Rule: ${automatedBy.name}` : db.memberName(this.ctx.actorId),
      requestedAt: db.nowIso(),
      automatedByRuleId: automatedBy?.ruleId,
      history: [],
      simulated: true,
    };
    db.actions.unshift(action);
    if (needsApproval) {
      this.transition(action, "awaiting_approval", action.requestedBy);
      this.notify(action, "approval", "medium", `Approval requested: ${responseLabel[action.kind]}`, action.reason);
    } else {
      this.start(action);
    }
    return action;
  }

  decide(id: string, decision: "approve" | "reject", reason: string): ResponseAction {
    const { ctx } = this;
    const action = ctx.find(ctx.db.actions, id, "request");
    const { applicationId, target } = action;
    const actor = ctx.authorize("response.approve", applicationId, "Approval decision", target);
    if (action.status !== "awaiting_approval") {
      throw new ServiceError("conflict", "Someone has already decided this request.");
    }
    if (!canDecide(actor, action)) {
      const message = "You cannot decide your own request. Ask another approver.";
      ctx.refuse("Approval decision", applicationId, target, message);
    }
    this.transition(action, decision === "approve" ? "approved" : "rejected", actor.name, reason);
    if (decision === "reject") {
      this.releaseTargets(action, "rejected");
    } else if (this.targetsStillApply(action)) {
      this.start(action, "Rexal (demo)");
    } else {
      this.transition(action, "expired", "Rexal (demo)", "The target had already ended.");
    }
    return action;
  }

  /** Continues actions that were under way when the page was refreshed. */
  resume() {
    for (const action of this.ctx.db.actions) {
      if (action.status === "requested") this.scheduleProcessing(action);
      if (action.status === "processing") this.scheduleResult(action);
    }
  }

  /** Marks time-limited restrictions and suspensions as expired once their time is up. */
  expireTimeLimits() {
    const { db } = this.ctx;
    const now = db.nowIso();
    const ended = db.restrictions.filter((r) => r.status === "enforced" && r.expiresAt && r.expiresAt <= now);
    for (const restriction of ended) {
      restriction.status = "expired";
      const action = db.actions.find((a) => a.id === restriction.actionId);
      if (action) this.transition(action, "expired", restriction.provider, "The time limit was reached.");
    }
    const suspensions = db.actions.filter(
      (a) => a.kind === "suspend_account" && a.status === "enforced" && a.expiresAt && a.expiresAt <= now,
    );
    for (const action of suspensions) {
      this.transition(action, "expired", this.enforcer(action), "The time limit was reached.");
    }
    if (ended.length || suspensions.length) this.ctx.emit(["network", "actions", "audit"]);
  }

  /* ── Life cycle ───────────────────────────────────────────────────────── */

  /** Sends the action. After an approval Rexal sends it, not the person who asked. */
  private start(action: ResponseAction, sender = action.requestedBy) {
    this.transition(action, "requested", sender);
    for (const session of this.sessions(action)) {
      session.status = "revocation_pending";
      session.version++;
    }
    this.setRestriction(action, "requested");
    this.scheduleProcessing(action);
  }

  private scheduleProcessing(action: ResponseAction) {
    this.ctx.later("processing", () => {
      this.transition(action, "processing", this.enforcer(action));
      this.setRestriction(action, "processing");
      this.ctx.emit(TOPICS);
      this.scheduleResult(action);
    });
  }

  private scheduleResult(action: ResponseAction) {
    this.ctx.later("result", () => {
      const problem = this.simulatedProblem(action);
      if (problem) this.fail(action, problem);
      else this.confirm(action);
      this.ctx.db.commitEvents();
      this.ctx.emit(TOPICS);
    });
  }

  private confirm(action: ResponseAction) {
    const { db } = this.ctx;
    const enforcer = this.enforcer(action);
    const at = db.nowIso();
    this.transition(action, "enforced", enforcer, `${enforcer} confirmed the result.`);

    const event = {
      applicationId: action.applicationId,
      occurredAt: at,
      severity: "info",
      outcome: "completed",
      series: "confirmed_response",
      incidentId: action.incidentId,
      metadata: { "Confirmed by": enforcer, Operation: action.id },
    } as const;

    switch (action.kind) {
      case "revoke_session":
      case "revoke_account_sessions":
        for (const session of this.sessions(action)) {
          Object.assign(session, { status: "revoked", revokedAt: at, version: session.version + 1 });
          db.addEvent({
            ...event,
            type: "session.revoked",
            summary: "The application confirmed that the session no longer works.",
            account: session.account,
            sessionId: session.id,
          });
        }
        break;
      case "suspend_account":
        if (action.durationMinutes) action.expiresAt = db.ago(-action.durationMinutes);
        db.addEvent({
          ...event,
          type: "admin.account_suspended",
          summary: "The application confirmed that the account is suspended.",
          account: db.findAccount(action.applicationId, action.targetIds[0]),
        });
        break;
      case "block_ip":
      case "rate_limit":
        this.setRestriction(action, "enforced");
        this.startTimeLimit(action);
        db.addEvent({
          ...event,
          type: "firewall.action_completed",
          summary: `${responseLabel[action.kind]}: the provider confirmed the change.`,
          sourceIp: action.target,
        });
        break;
      case "remove_restriction": {
        this.setRestriction(action, "reverted");
        const original = db.actions.find((a) => a.id === this.restriction(action)?.actionId);
        if (original) this.transition(original, "reverted", enforcer, `Removed by ${action.requestedBy}.`);
        db.addEvent({
          ...event,
          type: "firewall.action_completed",
          summary: "Restriction removed: the provider confirmed the change.",
          sourceIp: action.target,
        });
        break;
      }
    }
  }

  private fail(action: ResponseAction, problem: string) {
    this.transition(action, "failed", "Rexal (demo)", problem);
    this.releaseTargets(action, "failed");
    this.notify(action, "action_failed", "high", `${responseLabel[action.kind]} failed`, problem);
  }

  /** The action did not happen, so its targets go back to how they were. */
  private releaseTargets(action: ResponseAction, status: "failed" | "rejected") {
    for (const session of this.sessions(action)) {
      if (session.status !== "revocation_pending") continue;
      session.status = "active";
      session.version++;
    }
    // Failing to remove a restriction leaves it exactly as it was.
    if (action.kind !== "remove_restriction") this.setRestriction(action, status);
  }

  /* ── Simulated outside world ──────────────────────────────────────────── */

  private simulatedProblem(action: ResponseAction): string | undefined {
    if (this.ctx.failNext) {
      this.ctx.failNext = false;
      return `${this.enforcer(action)} did not confirm the result in time.`;
    }
    const app = this.application(action);
    if (app.monitoringStatus === "disconnected") {
      return `${app.name} is disconnected and did not respond.`;
    }
    if (app.capabilities[this.capability(action)] !== "verified") {
      return `${app.name} accepted the request but never confirmed the result.`;
    }
  }

  private capability(action: ResponseAction): ResponseCapability {
    if (action.kind !== "remove_restriction") return CAPABILITY_FOR[action.kind];
    return restrictionCapability(this.restriction(action)?.type ?? "block");
  }

  private enforcer(action: ResponseAction): string {
    const app = this.application(action);
    const usesProvider = ["block_ip", "rate_limit", "remove_restriction"].includes(action.kind);
    return usesProvider && app.protectionProvider ? app.protectionProvider : `${app.name} (demo)`;
  }

  /* ── Records ──────────────────────────────────────────────────────────── */

  private application(action: ResponseAction): Application {
    return this.ctx.db.application(action.applicationId)!;
  }

  private sessions(action: ResponseAction) {
    if (action.kind !== "revoke_session" && action.kind !== "revoke_account_sessions") return [];
    return this.ctx.db.sessions.filter(
      (s) =>
        action.targetIds.includes(s.id) && (s.status === "active" || s.status === "revocation_pending"),
    );
  }

  private restriction(action: ResponseAction) {
    if (!["block_ip", "rate_limit", "remove_restriction"].includes(action.kind)) return undefined;
    return this.ctx.db.restrictions.find((r) => r.id === action.targetIds[0]);
  }

  /** Whether there is still something to act on after waiting for an approval. */
  private targetsStillApply(action: ResponseAction): boolean {
    if (action.kind === "revoke_session" || action.kind === "revoke_account_sessions") {
      return this.sessions(action).length > 0;
    }
    if (action.kind === "remove_restriction") {
      this.expireTimeLimits();
      return this.restriction(action)?.status === "enforced";
    }
    return true;
  }

  private setRestriction(action: ResponseAction, status: ActionStatus) {
    // While a removal is under way the restriction itself is still in force.
    if (action.kind === "remove_restriction" && (status === "requested" || status === "processing")) return;
    const restriction = this.restriction(action);
    if (restriction) restriction.status = status;
  }

  private startTimeLimit(action: ResponseAction) {
    const restriction = this.restriction(action);
    if (restriction?.durationMinutes) restriction.expiresAt = this.ctx.db.ago(-restriction.durationMinutes);
  }

  private transition(action: ResponseAction, status: ActionStatus, actor: string, detail?: string) {
    const { ctx } = this;
    const at = ctx.db.nowIso();
    action.status = status;
    action.history.push({ status, at, actor, detail });

    const auditStep = AUDIT_STEP[status];
    if (auditStep) {
      ctx.audit({
        actor,
        actorType: ctx.db.team.some((m) => m.name === actor) ? "administrator" : "service",
        action: `${responseLabel[action.kind]} ${auditStep[0]}`,
        applicationId: action.applicationId,
        target: action.target,
        result: auditStep[1],
        reason: detail ?? action.reason,
        incidentId: action.incidentId,
        operationId: action.id,
      });
    }

    const timelineStep = TIMELINE_STEP[status];
    const incident = ctx.db.incidents.find((i) => i.id === action.incidentId);
    if (timelineStep && incident) {
      incident.timeline.push({
        id: ctx.db.nextId("tl"),
        at,
        kind: timelineStep[1],
        title: `${responseLabel[action.kind]} ${timelineStep[0]}`,
        detail: detail ?? action.target,
        actor,
      });
      incident.lastActivityAt = at;
    }
  }

  private notify(
    action: ResponseAction,
    kind: "approval" | "action_failed",
    severity: "medium" | "high",
    title: string,
    description: string,
  ) {
    const { db } = this.ctx;
    db.notifications.unshift({
      id: db.nextId("ntf"),
      kind,
      severity,
      applicationId: action.applicationId,
      title,
      description,
      createdAt: db.nowIso(),
      read: false,
      link: { type: "action", id: action.id },
    });
  }
}
