import { actionAvailability, needsApproval, restrictionCapability } from "@/domain/responses";
import { sessionStatusLabel } from "@/domain/labels";
import type { AppSession } from "@/domain/types";
import { reasonSchema, restrictionSchema, suspensionSchema } from "@/validation";
import type { SecurityCenterService, Topic } from "../contracts";
import { ServiceError } from "../errors";
import type { MockContext } from "./context";
import type { ResponseEngine } from "./response-engine";

const TOPICS: Topic[] = ["actions", "sessions", "network", "incidents", "audit", "notifications"];

function requireReason(reason: string): string {
  const checked = reasonSchema.safeParse(reason);
  if (!checked.success) throw new ServiceError("validation", checked.error.issues[0].message);
  return checked.data;
}

/** A response may only be filed under an incident of the application it acts on. */
function checkIncident(ctx: MockContext, incidentId: string | undefined, applicationId: string) {
  if (incidentId === undefined) return;
  if (ctx.find(ctx.db.incidents, incidentId, "incident").applicationId !== applicationId) {
    throw new ServiceError("validation", "This incident belongs to a different application.");
  }
}

export function createSessionsApi(
  ctx: MockContext,
  engine: ResponseEngine,
): SecurityCenterService["sessions"] {
  return {
    list: (scope) =>
      ctx.read(() => {
        const visible = ctx.inScope(scope);
        return ctx.db.sessions
          .filter((s) => visible(s.applicationId))
          .sort((a, b) => (a.lastActivityAt < b.lastActivityAt ? 1 : -1));
      }),

    get: (id) => ctx.read(() => ctx.find(ctx.db.sessions, id, "session")),

    revoke: (input) =>
      ctx.write(TOPICS, () => {
        const session = ctx.find(ctx.db.sessions, input.sessionId, "session");
        // The caller must name the owning application. A mismatch means the UI
        // and the administrator disagree about what is being acted on.
        if (session.applicationId !== input.applicationId) {
          throw new ServiceError("validation", "This session belongs to a different application.");
        }
        const app = ctx.db.application(session.applicationId)!;
        const actor = ctx.authorize("response.request", app.id, "Session revocation", session.id);
        const kind = input.extent === "account" ? "revoke_account_sessions" : "revoke_session";
        if (actionAvailability(app, kind) === "unsupported") {
          throw new ServiceError("unsupported", `${app.name} does not support session revocation.`);
        }
        if (session.status !== "active") {
          throw new ServiceError(
            "conflict",
            `This session is no longer active. Its status is now: ${sessionStatusLabel[session.status]}.`,
          );
        }
        if (session.version !== input.expectedVersion) {
          throw new ServiceError("conflict", "This session changed while you were viewing it.");
        }
        const reason = requireReason(input.reason);
        checkIncident(ctx, input.incidentId, app.id);
        const targets: AppSession[] =
          input.extent === "session"
            ? [session]
            : ctx.db.sessions.filter(
                (s) => s.applicationId === app.id && s.account.id === session.account.id && s.status === "active",
              );
        return engine.submit({
          kind,
          applicationId: app.id,
          target:
            input.extent === "session" ? `Session ${session.id}` : `All sessions of ${session.account.label}`,
          targetIds: targets.map((s) => s.id),
          reason,
          incidentId: input.incidentId,
          needsApproval: needsApproval(actor, {
            kind,
            applicationId: app.id,
            privilegedAccount: session.account.privileged,
          }),
        });
      }),
  };
}

export function createAccountsApi(
  ctx: MockContext,
  engine: ResponseEngine,
): SecurityCenterService["accounts"] {
  return {
    suspend: (input) =>
      ctx.write(TOPICS, () => {
        const checked = suspensionSchema.safeParse(input);
        if (!checked.success) throw new ServiceError("validation", checked.error.issues[0].message);
        const { applicationId, accountId, reason, durationMinutes, incidentId } = checked.data;
        ctx.inScope(applicationId);
        const app = ctx.db.application(applicationId)!;
        const actor = ctx.authorize("response.request", app.id, "Account suspension", accountId);
        if (actionAvailability(app, "suspend_account") === "unsupported") {
          throw new ServiceError("unsupported", `${app.name} does not support suspending accounts.`);
        }
        checkIncident(ctx, incidentId, app.id);
        const account = ctx.db.findAccount(app.id, accountId);
        if (!account) throw new ServiceError("not_found", "This account could not be found.");
        engine.expireTimeLimits();
        const active = ["awaiting_approval", "requested", "processing", "enforced"];
        const repeated = ctx.db.actions.some(
          (a) => a.kind === "suspend_account" && a.targetIds.includes(account.id) && active.includes(a.status),
        );
        if (repeated) throw new ServiceError("conflict", "This account is already suspended, or about to be.");
        return engine.submit({
          kind: "suspend_account",
          applicationId: app.id,
          target: account.label,
          targetIds: [account.id],
          reason,
          durationMinutes,
          incidentId,
          needsApproval: needsApproval(actor, { kind: "suspend_account", applicationId: app.id }),
        });
      }),
  };
}

export function createNetworkApi(
  ctx: MockContext,
  engine: ResponseEngine,
): SecurityCenterService["network"] {
  return {
    sources: (scope) =>
      ctx.read(() => {
        const visible = ctx.inScope(scope);
        return ctx.db.sources
          .filter((s) => visible(s.applicationId))
          .sort((a, b) => (a.lastSeenAt < b.lastSeenAt ? 1 : -1));
      }),

    restrictions: (scope) =>
      ctx.read(() => {
        engine.expireTimeLimits();
        const visible = ctx.inScope(scope);
        return ctx.db.restrictions
          .filter((r) => visible(r.applicationId))
          .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
      }),

    createRestriction: (input) =>
      ctx.write(TOPICS, () => {
        const checked = restrictionSchema.safeParse(input);
        if (!checked.success) throw new ServiceError("validation", checked.error.issues[0].message);
        const { applicationId, ip, type, reason, durationMinutes, incidentId } = checked.data;
        ctx.inScope(applicationId);
        const app = ctx.db.application(applicationId)!;
        const actor = ctx.authorize("response.request", app.id, "Network restriction", ip);
        if (app.capabilities[restrictionCapability(type)] === "unsupported") {
          throw new ServiceError("unsupported", `${app.name} does not support this kind of restriction.`);
        }
        checkIncident(ctx, incidentId, app.id);
        engine.expireTimeLimits();
        const existing = ctx.db.restrictions.filter((r) => r.applicationId === app.id && r.ip === ip);
        if (existing.some((r) => r.type === "allow" && r.status === "enforced")) {
          throw new ServiceError(
            "conflict",
            `${ip} is on the allow list for ${app.name}. Remove that exception first.`,
          );
        }
        const active = ["awaiting_approval", "requested", "processing", "enforced"];
        if (existing.some((r) => r.type === type && active.includes(r.status))) {
          throw new ServiceError("conflict", `${ip} already has this restriction in ${app.name}.`);
        }
        const kind = type === "block" ? "block_ip" : "rate_limit";
        const approval = needsApproval(actor, { kind, applicationId: app.id });
        const restrictionId = ctx.db.nextId("rst");
        ctx.db.restrictions.unshift({
          id: restrictionId,
          applicationId: app.id,
          ip,
          type,
          provider: app.protectionProvider ?? app.name,
          createdBy: actor.name,
          reason,
          createdAt: ctx.db.nowIso(),
          durationMinutes,
          status: approval ? "awaiting_approval" : "requested",
          incidentId,
        });
        const action = engine.submit({
          kind,
          applicationId: app.id,
          target: ip,
          targetIds: [restrictionId],
          reason,
          durationMinutes,
          incidentId,
          needsApproval: approval,
        });
        ctx.db.restrictions[0].actionId = action.id;
        return action;
      }),

    removeRestriction: ({ id, reason }) =>
      ctx.write(TOPICS, () => {
        const restriction = ctx.find(ctx.db.restrictions, id, "restriction");
        const { applicationId, ip } = restriction;
        const actor = ctx.authorize("response.request", applicationId, "Restriction removal", ip);
        engine.expireTimeLimits();
        if (restriction.status !== "enforced") {
          throw new ServiceError("conflict", "This restriction is no longer in force.");
        }
        const pending = ctx.db.actions.some(
          (a) =>
            a.kind === "remove_restriction" &&
            a.targetIds.includes(id) &&
            ["awaiting_approval", "requested", "processing"].includes(a.status),
        );
        if (pending) throw new ServiceError("conflict", "Someone has already asked to remove this restriction.");
        return engine.submit({
          kind: "remove_restriction",
          applicationId,
          target: ip,
          targetIds: [restriction.id],
          reason: requireReason(reason),
          incidentId: restriction.incidentId,
          needsApproval: needsApproval(actor, { kind: "remove_restriction", applicationId }),
        });
      }),
  };
}

export function createActionsApi(
  ctx: MockContext,
  engine: ResponseEngine,
): SecurityCenterService["actions"] {
  return {
    list: (scope) =>
      ctx.read(() => {
        engine.expireTimeLimits();
        const visible = ctx.inScope(scope);
        return ctx.db.actions
          .filter((a) => visible(a.applicationId))
          .sort((a, b) => (a.requestedAt < b.requestedAt ? 1 : -1));
      }),
    get: (id) => ctx.read(() => ctx.find(ctx.db.actions, id, "action")),
    decide: ({ id, decision, reason }) =>
      ctx.write(TOPICS, () => engine.decide(id, decision, requireReason(reason))),
  };
}
