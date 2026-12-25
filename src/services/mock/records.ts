import { responseAuthority, can } from "@/domain/permissions";
import {
  EVENT_SEVERITIES,
  type Incident,
  type IncidentStatus,
  type SecurityEvent,
  type TimelineKind,
} from "@/domain/types";
import { incidentStatusLabel } from "@/domain/labels";
import { noteSchema, reasonSchema } from "@/validation";
import type { EventSortKey, SecurityCenterService } from "../contracts";
import { ServiceError } from "../errors";
import { inWindow, matchesSearch, oneOf, paginate, type MockContext } from "./context";

/** Read-only records and incident investigation. Response actions live in `responses.ts`. */

export function createApplicationsApi(ctx: MockContext): SecurityCenterService["applications"] {
  return {
    list: () =>
      ctx.read(() => {
        const visible = ctx.inScope("all");
        return ctx.db.applications.filter((a) => visible(a.id));
      }),
    get: (id) =>
      ctx.read(() => {
        ctx.inScope(id);
        return ctx.db.application(id)!;
      }),
    integrations: (scope) =>
      ctx.read(() => {
        const visible = ctx.inScope(scope);
        return ctx.db.integrations.filter((i) => visible(i.applicationId));
      }),
  };
}

const eventSortValue = (event: SecurityEvent, key: EventSortKey): string | number =>
  // Ranked, so "most severe first" works. Alphabetical order would put high before low.
  key === "severity" ? -EVENT_SEVERITIES.indexOf(event.severity) : event[key];

export function createEventsApi(ctx: MockContext): SecurityCenterService["events"] {
  return {
    list: (query) =>
      ctx.read(() => {
        const visible = ctx.inScope(query.scope);
        const matches = ctx.db.events.filter(
          (e) =>
            visible(e.applicationId) &&
            inWindow(e.occurredAt, query.window) &&
            oneOf(query.categories, e.category) &&
            oneOf(query.severities, e.severity) &&
            oneOf(query.outcomes, e.outcome) &&
            (!query.ruleId || e.ruleId === query.ruleId) &&
            (!query.incidentId || e.incidentId === query.incidentId) &&
            (!query.sourceIp || e.sourceIp === query.sourceIp) &&
            (!query.subject || e.account?.id === query.subject || e.sessionId === query.subject) &&
            matchesSearch(query.search, [
              e.id,
              e.title,
              e.summary,
              e.sourceIp,
              e.account?.label,
              e.account?.id,
              e.sessionId,
              e.incidentId,
              e.request?.endpoint,
            ]),
        );
        return paginate(matches, query, eventSortValue);
      }),
    get: (id) => ctx.read(() => ctx.find(ctx.db.events, id, "event")),
  };
}

export function createIncidentsApi(ctx: MockContext): SecurityCenterService["incidents"] {
  function open(id: string, expectedVersion?: number): Incident {
    const incident = ctx.find(ctx.db.incidents, id, "incident");
    if (expectedVersion !== undefined && incident.version !== expectedVersion) {
      throw new ServiceError("conflict", "Someone else changed this incident while you were viewing it.");
    }
    return incident;
  }

  function record(incident: Incident, kind: TimelineKind, title: string, detail?: string) {
    const at = ctx.db.nowIso();
    incident.timeline.push({
      id: ctx.db.nextId("tl"),
      at,
      kind,
      title,
      detail,
      actor: ctx.db.memberName(ctx.actorId),
    });
    incident.lastActivityAt = at;
    incident.version++;
  }

  return {
    list: (query) =>
      ctx.read(() => {
        const visible = ctx.inScope(query.scope);
        return ctx.db.incidents
          .filter(
            (i) =>
              visible(i.applicationId) &&
              inWindow(i.firstDetectedAt, query.window) &&
              oneOf(query.statuses, i.status) &&
              oneOf(query.severities, i.severity) &&
              matchesSearch(query.search, [i.id, i.title, i.description]),
          )
          .sort((a, b) => (a.firstDetectedAt < b.firstDetectedAt ? 1 : -1));
      }),

    get: (id) => ctx.read(() => open(id)),

    setStatus: ({ id, status, reason, expectedVersion }) =>
      ctx.write(["incidents", "audit"], () => {
        const incident = open(id, expectedVersion);
        ctx.authorize("incident.triage", incident.applicationId, "Incident status change", incident.id);
        if (incident.status === status) return incident;
        const closing: IncidentStatus[] = ["resolved", "false_positive"];
        if (closing.includes(status)) {
          const checked = reasonSchema.safeParse(reason ?? "");
          if (!checked.success) throw new ServiceError("validation", checked.error.issues[0].message);
        }
        const before = incidentStatusLabel[incident.status];
        const after = incidentStatusLabel[status];
        incident.status = status;
        record(incident, "investigator", `Status changed to ${after}`, reason?.trim() || undefined);
        ctx.audit({
          action: "Incident status changed",
          applicationId: incident.applicationId,
          target: incident.id,
          result: "success",
          reason: reason?.trim() || undefined,
          incidentId: incident.id,
          change: [{ field: "Status", before, after }],
        });
        return incident;
      }),

    assign: ({ id, memberId, expectedVersion }) =>
      ctx.write(["incidents", "audit"], () => {
        const incident = open(id, expectedVersion);
        const actor = ctx.authorize("incident.triage", incident.applicationId, "Incident assignment", incident.id);
        // Analysts may pick up work. Handing it to someone else needs more authority.
        if (memberId !== actor.id) {
          ctx.authorize("incident.manage", incident.applicationId, "Incident assignment", incident.id);
        }
        const member = memberId ? ctx.db.team.find((m) => m.id === memberId) : undefined;
        if (memberId && (!member || !can(member, "incident.triage", incident.applicationId))) {
          throw new ServiceError("validation", "This member cannot investigate incidents for this application.");
        }
        const before = incident.assigneeId ? ctx.db.memberName(incident.assigneeId) : "Unassigned";
        const after = member?.name ?? "Unassigned";
        incident.assigneeId = member?.id;
        record(incident, "investigator", member ? `Assigned to ${after}` : "Assignment removed");
        ctx.audit({
          action: "Incident assigned",
          applicationId: incident.applicationId,
          target: incident.id,
          result: "success",
          incidentId: incident.id,
          change: [{ field: "Investigator", before, after }],
        });
        return incident;
      }),

    addNote: ({ id, content }) =>
      ctx.write(["incidents", "audit"], () => {
        const incident = open(id);
        const actor = ctx.authorize("incident.triage", incident.applicationId, "Investigation note", incident.id);
        const checked = noteSchema.safeParse(content);
        if (!checked.success) throw new ServiceError("validation", checked.error.issues[0].message);
        const createdAt = ctx.db.nowIso();
        incident.notes.push({
          id: ctx.db.nextId("note"),
          authorId: actor.id,
          authorName: actor.name,
          createdAt,
          content: checked.data,
        });
        // Notes never conflict with other changes, so the version stays the same.
        incident.lastActivityAt = createdAt;
        ctx.audit({
          action: "Investigation note added",
          applicationId: incident.applicationId,
          target: incident.id,
          result: "success",
          incidentId: incident.id,
        });
        return incident;
      }),
  };
}

export function createReferenceApis(
  ctx: MockContext,
): Pick<SecurityCenterService, "rules" | "audit" | "notifications" | "team"> {
  const canSee = () => {
    const visible = ctx.inScope("all");
    return ctx.db.notifications.filter((n) => {
      // Approval requests only concern people who can take part in them.
      const relevant =
        n.kind !== "approval" ||
        !n.applicationId ||
        responseAuthority(ctx.actor(), n.applicationId) !== "none";
      return visible(n.applicationId) && relevant;
    });
  };
  return {
    rules: {
      list: (scope) =>
        ctx.read(() => {
          const inScope = ctx.inScope(scope);
          const visible = ctx.inScope("all");
          return ctx.db.rules
            .filter((r) => r.applicationIds.some(inScope))
            .map((r) => ({
              ...r,
              applicationIds: r.applicationIds.filter(visible),
              appliesElsewhere: !r.applicationIds.every(visible),
            }));
        }),
    },
    audit: {
      list: (query) =>
        ctx.read(() => {
          const visible = ctx.inScope(query.scope);
          const matches = ctx.db.audit
            .filter(
              (r) =>
                visible(r.applicationId) &&
                inWindow(r.at, query.window) &&
                matchesSearch(query.search, [r.id, r.actor, r.action, r.target, r.incidentId, r.operationId]),
            )
            .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
          return paginate(matches, query, (record, key) => record[key]);
        }),
    },
    notifications: {
      list: () => ctx.read(canSee),
      markRead: (ids) =>
        ctx.write(["notifications"], () => {
          for (const n of canSee()) if (ids === "all" || ids.includes(n.id)) n.read = true;
        }),
    },
    team: {
      list: () => ctx.read(() => (ctx.actor(), ctx.db.team)),
      current: () => ctx.read(() => ctx.actor()),
    },
  };
}
