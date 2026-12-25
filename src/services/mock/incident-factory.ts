import type {
  AccountRef,
  AffectedResource,
  Incident,
  IncidentResponse,
  IncidentStatus,
  SecurityEvent,
  Severity,
  TimelineEntry,
} from "@/domain/types";
import { isClosed } from "@/domain/incidents";
import type { DemoDatabase } from "./database";

/** Everything needed to create one incident together with the events behind it. */
export interface IncidentSpec {
  id?: string;
  applicationId: string;
  title: string;
  severity: Severity;
  status?: IncidentStatus;
  /** Minutes between detection and now. */
  detectedAgo: number;
  ruleId?: string;
  detectionSource?: string;
  confidence: Incident["confidence"];
  description: string;
  rationale: string;
  account?: AccountRef;
  sessionId?: string;
  sourceIp?: string;
  networkNote?: string;
  /** Total requests seen from the source, including ordinary ones. */
  requestVolume?: number;
  assigneeId?: string;
  suggestedActions: IncidentResponse[];
  endpoints?: string[];
  evidence: (Pick<SecurityEvent, "type" | "summary" | "severity" | "outcome"> &
    Partial<Pick<SecurityEvent, "series" | "request" | "metadata">> & {
      count: number;
      /** First and last occurrence, in minutes before detection. */
      minutesBefore: [first: number, last: number];
    })[];
  /** Later steps, in minutes after detection. */
  followUp?: (Pick<TimelineEntry, "kind" | "title" | "detail" | "actor"> & { after: number })[];
  notes?: { authorId: string; after: number; content: string }[];
}

const MINUTE = 60_000;

export function createIncident(db: DemoDatabase, spec: IncidentSpec): Incident {
  const id = spec.id ?? db.nextIncidentId();
  const detectedMs = db.now() - spec.detectedAgo * MINUTE;
  const at = (after: number) => new Date(Math.min(detectedMs + after * MINUTE, db.now())).toISOString();
  const rule = db.rules.find((r) => r.id === spec.ruleId);
  const source = spec.detectionSource ?? (rule ? `Rule: ${rule.name}` : "Application report");
  let firstEventMs = detectedMs;

  for (const { count, minutesBefore, ...event } of spec.evidence) {
    const [first, last] = minutesBefore;
    const step = count > 1 ? (first - last) / (count - 1) : 0;
    for (let i = 0; i < count; i++) {
      // Real activity is uneven, so everything between the first and last moves a little.
      const isEdge = i === 0 || i === count - 1;
      const jitter = isEdge ? 0 : (db.random.next() - 0.5) * step * 0.8;
      const ms = Math.round(detectedMs - (first - i * step + jitter) * MINUTE);
      firstEventMs = Math.min(firstEventMs, ms);
      db.addEvent({
        ...event,
        metadata: event.metadata ?? {},
        applicationId: spec.applicationId,
        occurredAt: new Date(ms).toISOString(),
        sourceIp: spec.sourceIp,
        account: spec.account,
        sessionId: spec.sessionId,
        ruleId: spec.ruleId,
        incidentId: id,
      });
    }
  }

  const timeline: TimelineEntry[] = [
    {
      kind: "detection" as const,
      title: "Suspicious activity detected",
      detail: source,
      actor: "Detection engine (demo)",
      after: 0,
    },
    { kind: "system" as const, title: "Incident created", actor: "Rexal (demo)", after: 0.2 },
    ...(spec.followUp ?? []),
  ].map(({ after, ...entry }) => ({ ...entry, id: db.nextId("tl"), at: at(after) }));

  const affected: AffectedResource[] = [];
  if (spec.account) affected.push({ kind: "account", label: spec.account.label, reference: spec.account.id });
  if (spec.sessionId) affected.push({ kind: "session", label: "Reported session", reference: spec.sessionId });
  if (spec.sourceIp) affected.push({ kind: "source_ip", label: "Source address", reference: spec.sourceIp });
  for (const endpoint of spec.endpoints ?? []) {
    affected.push({ kind: "endpoint", label: "API endpoint", reference: endpoint });
  }

  // The seeds end with the step that closed the incident.
  const closing = spec.status && isClosed(spec.status) ? timeline.at(-1) : undefined;

  const notes = (spec.notes ?? []).map((n) => ({
    id: db.nextId("note"),
    authorId: n.authorId,
    authorName: db.memberName(n.authorId),
    createdAt: at(n.after),
    content: n.content,
  }));

  const incident: Incident = {
    id,
    applicationId: spec.applicationId,
    title: spec.title,
    severity: spec.severity,
    status: spec.status ?? "open",
    firstDetectedAt: at(0),
    lastActivityAt: [...timeline.map((t) => t.at), ...notes.map((n) => n.createdAt)].sort().at(-1)!,
    assigneeId: spec.assigneeId,
    detectionSource: source,
    ruleId: spec.ruleId,
    confidence: spec.confidence,
    description: spec.description,
    rationale: spec.rationale,
    affected,
    suggestedActions: spec.suggestedActions,
    closedAt: closing?.at,
    resolution: closing?.detail,
    timeline,
    notes,
    version: 1,
  };
  db.incidents.unshift(incident);

  if (spec.sourceIp) {
    const known = db.sources.find(
      (s) => s.ip === spec.sourceIp && s.applicationId === spec.applicationId,
    );
    const detections = spec.evidence.reduce((sum, e) => sum + e.count, 0);
    if (known) {
      known.incidentIds.push(id);
      known.detections += detections;
      known.requestVolume += spec.requestVolume ?? detections;
      known.lastSeenAt = at(0);
    } else {
      db.sources.unshift({
        ip: spec.sourceIp,
        applicationId: spec.applicationId,
        requestVolume: spec.requestVolume ?? detections,
        detections,
        firstSeenAt: new Date(firstEventMs).toISOString(),
        lastSeenAt: at(0),
        incidentIds: [id],
        networkNote: spec.networkNote,
      });
    }
  }
  return incident;
}
