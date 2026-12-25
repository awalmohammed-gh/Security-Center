import { responseAuthority, can } from "@/domain/permissions";
import { isClosed, responsesFor, statusNeedsReason } from "@/domain/incidents";
import {
  EVENT_SEVERITIES,
  type AffectedResource,
  type EventOutcome,
  type EventSeverity,
  type Incident,
  type Note,
  type SecurityEvent,
  type TeamMember,
  type TimelineKind,
} from "@/domain/types";
import { incidentStatusLabel } from "@/domain/labels";
import { incidentTitleSchema, noteSchema, reasonSchema } from "@/validation";
import type {
  EventFilter,
  EventSortKey,
  RelatedEvent,
  SecurityCenterService,
  SharedTrait,
} from "../contracts";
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

const REFUSED: EventOutcome[] = ["denied", "rejected", "rate_limited", "challenged", "blocked"];
const RELATED_WITHIN_MS = 7 * 86_400_000;

function matchingEvents(ctx: MockContext, filter: EventFilter): SecurityEvent[] {
  const visible = ctx.inScope(filter.scope);
  return ctx.db.events.filter(
    (e) =>
      visible(e.applicationId) &&
      inWindow(e.occurredAt, filter.window) &&
      oneOf(filter.categories, e.category) &&
      oneOf(filter.severities, e.severity) &&
      oneOf(filter.outcomes, e.outcome) &&
      (!filter.ruleId || e.ruleId === filter.ruleId) &&
      (!filter.incidentId || e.incidentId === filter.incidentId) &&
      (!filter.receivedUntil || !e.receivedAt || e.receivedAt <= filter.receivedUntil) &&
      (!filter.receivedAfter || (e.receivedAt !== undefined && e.receivedAt > filter.receivedAfter)) &&
      (!filter.sourceIp || e.sourceIp === filter.sourceIp) &&
      (!filter.subject || e.account?.id === filter.subject || e.sessionId === filter.subject) &&
      matchesSearch(filter.search, [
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
}

function newNote(ctx: MockContext, author: TeamMember, content: string): Note {
  const checked = noteSchema.safeParse(content);
  if (!checked.success) throw new ServiceError("validation", checked.error.issues[0].message);
  return {
    id: ctx.db.nextId("note"),
    authorId: author.id,
    authorName: author.name,
    createdAt: ctx.db.nowIso(),
    content: checked.data,
  };
}

export function createEventsApi(ctx: MockContext): SecurityCenterService["events"] {
  return {
    list: (query) => ctx.read(() => paginate(matchingEvents(ctx, query), query, eventSortValue)),

    get: (id) => ctx.read(() => ctx.find(ctx.db.events, id, "event")),

    summary: (filter) =>
      ctx.read(() => {
        const events = matchingEvents(ctx, filter);
        const count = (severity: EventSeverity) => events.filter((e) => e.severity === severity).length;
        return {
          total: events.length,
          bySeverity: Object.fromEntries(EVENT_SEVERITIES.map((s) => [s, count(s)])) as Record<EventSeverity, number>,
          refused: events.filter((e) => REFUSED.includes(e.outcome)).length,
          sources: new Set(events.flatMap((e) => e.sourceIp ?? [])).size,
        };
      }),

    related: ({ of, id, limit }) =>
      ctx.read(() => {
        const origin = of === "event" ? traitsOfEvent(ctx, id) : traitsOfIncident(ctx, id);
        const items = ctx.db.events.flatMap((event): RelatedEvent[] => {
          const own = of === "event" ? event.id === id : event.incidentId === id;
          const apart = Math.abs(Date.parse(event.occurredAt) - Date.parse(origin.at));
          // Another application can know the same address. That stays in that application.
          if (own || event.applicationId !== origin.applicationId || apart > RELATED_WITHIN_MS) return [];
          const shared: SharedTrait[] = [];
          if (origin.source_ip && event.sourceIp === origin.source_ip) shared.push("source_ip");
          if (origin.account && event.account?.id === origin.account) shared.push("account");
          if (origin.session && event.sessionId === origin.session) shared.push("session");
          return shared.length > 0 ? [{ ...event, shared }] : [];
        });
        return { items: items.slice(0, limit), total: items.length };
      }),

    addNote: ({ id, content }) =>
      ctx.write(["events", "audit"], () => {
        const event = ctx.find(ctx.db.events, id, "event");
        const author = ctx.authorize("incident.triage", event.applicationId, "Event note", event.id);
        const note = newNote(ctx, author, content);
        ctx.db.patchEvent(event.id, { notes: [...(event.notes ?? []), note] });
        ctx.audit({
          action: "Event note added",
          applicationId: event.applicationId,
          target: event.id,
          result: "success",
          incidentId: event.incidentId,
        });
        return event;
      }),
  };
}

type Traits = { applicationId: string; at: string } & Partial<Record<SharedTrait, string>>;

function traitsOfEvent(ctx: MockContext, id: string): Traits {
  const { applicationId, occurredAt, sourceIp, account, sessionId } = ctx.find(ctx.db.events, id, "event");
  return { applicationId, at: occurredAt, source_ip: sourceIp, account: account?.id, session: sessionId };
}

function traitsOfIncident(ctx: MockContext, id: string): Traits {
  const { applicationId, firstDetectedAt, affected } = ctx.find(ctx.db.incidents, id, "incident");
  const named = (kind: SharedTrait) => affected.find((a) => a.kind === kind)?.reference;
  return {
    applicationId,
    at: firstDetectedAt,
    source_ip: named("source_ip"),
    account: named("account"),
    session: named("session"),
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
              matchesSearch(query.search, [
                i.id,
                i.title,
                i.description,
                i.resolution,
                ...i.affected.map(({ reference }) => reference),
                ...i.notes.map(({ content }) => content),
              ]),
          )
          .sort((a, b) => (a.firstDetectedAt < b.firstDetectedAt ? 1 : -1));
      }),

    get: (id) => ctx.read(() => open(id)),

    setStatus: ({ id, status, reason, expectedVersion }) =>
      ctx.write(["incidents", "audit"], () => {
        const incident = open(id, expectedVersion);
        ctx.authorize("incident.triage", incident.applicationId, "Incident status change", incident.id);
        if (incident.status === status) return incident;
        if (statusNeedsReason(incident.status, status)) checkReason(reason);
        const before = incidentStatusLabel[incident.status];
        const after = incidentStatusLabel[status];
        incident.status = status;
        record(incident, "investigator", `Status changed to ${after}`, reason?.trim() || undefined);
        incident.closedAt = isClosed(status) ? incident.lastActivityAt : undefined;
        incident.resolution = isClosed(status) ? reason?.trim() : undefined;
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
        const note = newNote(ctx, actor, content);
        incident.notes.push(note);
        // Notes never conflict with other changes, so the version stays the same.
        incident.lastActivityAt = note.createdAt;
        ctx.audit({
          action: "Investigation note added",
          applicationId: incident.applicationId,
          target: incident.id,
          result: "success",
          incidentId: incident.id,
        });
        return incident;
      }),

    createFromEvent: ({ eventId, title, severity, reason }) =>
      ctx.write(["incidents", "events", "network", "audit"], () => {
        const { db } = ctx;
        const event = ctx.find(db.events, eventId, "event");
        const { applicationId, account, sessionId, sourceIp, request } = event;
        const actor = ctx.authorize("incident.triage", applicationId, "Opening an incident", event.id);
        if (event.incidentId) {
          throw new ServiceError("conflict", `This event already belongs to ${event.incidentId}.`);
        }
        const checked = incidentTitleSchema.safeParse(title);
        if (!checked.success) throw new ServiceError("validation", checked.error.issues[0].message);
        const rationale = checkReason(reason);

        const affected: AffectedResource[] = [];
        if (account) affected.push({ kind: "account", label: account.label, reference: account.id });
        if (sessionId) affected.push({ kind: "session", label: "Reported session", reference: sessionId });
        if (sourceIp) affected.push({ kind: "source_ip", label: "Source address", reference: sourceIp });
        if (request) {
          affected.push({ kind: "endpoint", label: "API endpoint", reference: `${request.method} ${request.endpoint}` });
        }
        const now = db.nowIso();
        const incident: Incident = {
          id: db.nextIncidentId(),
          applicationId,
          title: checked.data,
          severity,
          status: "investigating",
          firstDetectedAt: event.occurredAt,
          lastActivityAt: now,
          assigneeId: actor.id,
          detectionSource: `Opened by ${actor.name}`,
          ruleId: event.ruleId,
          description: event.summary,
          rationale,
          affected,
          suggestedActions: responsesFor(event),
          timeline: [
            {
              id: db.nextId("tl"),
              at: event.occurredAt,
              kind: "detection",
              title: event.title,
              detail: event.summary,
              actor: `${db.application(applicationId)!.name} (demo)`,
            },
            {
              id: db.nextId("tl"),
              at: now,
              kind: "investigator",
              title: "Investigation opened",
              detail: rationale,
              actor: actor.name,
            },
          ],
          notes: [],
          version: 1,
        };
        db.incidents.unshift(incident);
        db.patchEvent(event.id, { incidentId: incident.id });
        db.sources.find((s) => s.ip === sourceIp && s.applicationId === applicationId)?.incidentIds.push(incident.id);
        ctx.audit({
          action: "Incident opened",
          applicationId,
          target: incident.id,
          result: "success",
          reason: rationale,
          incidentId: incident.id,
        });
        return incident;
      }),

    escalate: ({ id, reason, expectedVersion }) =>
      ctx.write(["incidents", "notifications", "audit"], () => {
        const { db } = ctx;
        const incident = open(id, expectedVersion);
        const { applicationId, severity, title } = incident;
        const actor = ctx.authorize("incident.triage", applicationId, "Incident escalation", incident.id);
        if (incident.escalated) throw new ServiceError("conflict", "This incident is already escalated.");
        if (isClosed(incident.status)) throw new ServiceError("conflict", "This incident is closed. Reopen it first.");
        const why = checkReason(reason);
        incident.escalated = true;
        record(incident, "investigator", "Incident escalated", why);
        db.notifications.unshift({
          id: db.nextId("ntf"),
          kind: "incident",
          severity,
          applicationId,
          title: `Escalated: ${title}`,
          description: `${actor.name} asks for urgent attention to ${incident.id}.`,
          createdAt: db.nowIso(),
          read: false,
          link: { type: "incident", id: incident.id },
        });
        ctx.audit({
          action: "Incident escalated",
          applicationId,
          target: incident.id,
          result: "success",
          reason: why,
          incidentId: incident.id,
        });
        return incident;
      }),
  };
}

function checkReason(reason: string | undefined): string {
  const checked = reasonSchema.safeParse(reason ?? "");
  if (!checked.success) throw new ServiceError("validation", checked.error.issues[0].message);
  return checked.data;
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
    team: { list: () => ctx.read(() => (ctx.actor(), ctx.db.team)) },
  };
}
