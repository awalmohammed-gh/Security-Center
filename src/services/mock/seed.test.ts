import { describe, expect, it } from "vitest";
import { reportsEvent } from "@/domain/catalog";
import type { SecurityEvent } from "@/domain/types";
import { DemoDatabase } from "./database";
import { allEvents, lastDays, meetsCondition, NOW, setup } from "./testing";

const db = new DemoDatabase({ now: () => NOW });
const DOCUMENTATION_IP = /^(192\.0\.2|198\.51\.100|203\.0\.113)\.\d+$/;

describe("seeded records", () => {
  it("are identical for the same start time", () => {
    expect(JSON.stringify(new DemoDatabase({ now: () => NOW }))).toBe(JSON.stringify(db));
  });

  it("never contain an event the application does not report", () => {
    const impossible = db.events.filter((e) => !reportsEvent(db.application(e.applicationId)!.monitoring, e.type));
    expect(impossible).toEqual([]);
  });

  it("contain nothing from the future, and events are newest first", () => {
    const times = db.events.map((e) => e.occurredAt);
    expect(times).toEqual([...times].sort().reverse());
    expect(times[0] <= new Date(NOW).toISOString()).toBe(true);
    for (const incident of db.incidents) {
      const steps = incident.timeline.map((t) => t.at);
      expect(steps, incident.id).toEqual([...steps].sort());
      expect(steps.at(-1)! <= new Date(NOW).toISOString(), incident.id).toBe(true);
    }
  });

  it("back every incident with matching events", () => {
    for (const incident of db.incidents) {
      const evidence = db.events.filter((e) => e.incidentId === incident.id);
      expect(evidence.length, incident.id).toBeGreaterThan(0);
      expect(evidence.every((e) => e.applicationId === incident.applicationId), incident.id).toBe(true);
      const rule = db.rules.find((r) => r.id === incident.ruleId);
      if (rule) expect(meetsCondition(rule, evidence), incident.id).toBe(true);
    }
  });

  it("only link to records that exist", () => {
    const incidentIds = new Set(db.incidents.map((i) => i.id));
    const linked = [...db.events, ...db.actions, ...db.audit, ...db.restrictions].flatMap((r) => r.incidentId ?? []);
    expect(linked.filter((id) => !incidentIds.has(id))).toEqual([]);

    for (const incident of db.incidents) {
      for (const { kind, reference } of incident.affected.filter((a) => a.kind === "session")) {
        const session = db.sessions.find((s) => s.id === reference);
        expect(session, `${kind} ${reference}`).toMatchObject({ applicationId: incident.applicationId });
      }
    }
    for (const r of db.restrictions.filter((r) => r.actionId)) {
      expect(db.actions.find((a) => a.id === r.actionId)).toMatchObject({ target: r.ip });
    }
  });

  it("use only addresses and domains that belong to nobody", () => {
    const ips = [...db.events, ...db.sessions, ...db.sources, ...db.restrictions].flatMap(
      (r) => ("sourceIp" in r ? r.sourceIp : "ip" in r ? r.ip : undefined) ?? [],
    );
    expect(ips.filter((ip) => !DOCUMENTATION_IP.test(ip))).toEqual([]);
    const emails = JSON.stringify([db.team, db.sessions]).match(/[^\s"]+@[^\s"]+/g)!;
    expect(emails.filter((e) => !e.endsWith(".example"))).toEqual([]);
  });

  it("give every record a unique id", () => {
    for (const records of [db.events, db.incidents, db.sessions, db.actions, db.audit, db.restrictions]) {
      expect(new Set(records.map((r) => r.id)).size).toBe(records.length);
    }
  });
});

describe("analytics", () => {
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

  it.each([1, 7, 30])("agree with the event list over %i days", async (days) => {
    const { service } = setup();
    const window = lastDays(days);
    const overview = await service.analytics.overview("all", window);
    const events = await service.events.list({ scope: "all", window, ...allEvents });
    const handled = await service.events.list({
      scope: "all",
      window,
      outcomes: ["blocked", "challenged", "rate_limited"],
      ...allEvents,
    });
    expect(overview.events.total).toBe(events.total);
    expect(overview.handledRequests).toBe(handled.total);

    const buckets = await service.analytics.activity("all", window);
    const charted = events.items.filter((e: SecurityEvent) => e.series).length;
    expect(sum(buckets.flatMap((b) => Object.values(b.counts)))).toBe(charted);
    expect(buckets.length).toBeLessThanOrEqual(30);
  });

  it("add up across applications", async () => {
    const { service } = setup();
    const window = lastDays(7);
    const apps = await service.applications.list();
    const each = await Promise.all(apps.map((a) => service.analytics.overview(a.id, window)));
    const all = await service.analytics.overview("all", window);
    expect(sum(each.map((o) => o.events.total))).toBe(all.events.total);
    expect(sum(each.map((o) => o.incidents.open))).toBe(all.incidents.open);
    expect(sum(each.map((o) => o.revokedSessions))).toBe(all.revokedSessions);
  });

  it("give no comparison when the earlier period is not fully recorded", async () => {
    const { service } = setup();
    expect((await service.analytics.overview("all", lastDays(30))).events.previous).toBeGreaterThan(0);
    expect((await service.analytics.overview("all", lastDays(45))).events.previous).toBeNull();
  });
});

describe("event filters", () => {
  it("match a source address exactly, so one address never collects another's events", async () => {
    const { service } = setup();
    const { items } = await service.events.list({ scope: "all", sourceIp: "203.0.113.2", ...allEvents });
    expect(items.every((e) => e.sourceIp === "203.0.113.2")).toBe(true);
    const known = await service.events.list({ scope: "all", sourceIp: "203.0.113.24", ...allEvents });
    expect(known.total).toBeGreaterThanOrEqual(38);
  });

  it("combine, sort by severity rank and clamp the page", async () => {
    const { service } = setup();
    const query = { scope: "app_greenfarm", categories: ["authentication" as const], pageSize: 10 };
    const first = await service.events.list({ ...query, page: 1, sort: { key: "severity", direction: "desc" } });
    expect(first.items[0].severity).toBe("medium");
    expect(first.items.every((e) => e.category === "authentication" && e.applicationId === "app_greenfarm")).toBe(true);
    const beyond = await service.events.list({ ...query, page: 9_999 });
    expect(beyond.page).toBe(Math.ceil(beyond.total / 10));
    expect(beyond.items.length).toBeGreaterThan(0);
  });
});
