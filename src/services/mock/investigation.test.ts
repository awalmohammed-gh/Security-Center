import { describe, expect, it, vi } from "vitest";
import { responseOptions } from "@/domain/incidents";
import { allEvents, lastDays, MINUTE, settle, setup } from "./testing";

const REASON = "Reviewed with the application owner.";
type Service = ReturnType<typeof setup>["service"];

const looseEvent = async (service: Service, scope = "app_greenfarm") =>
  (await service.events.list({ scope, window: lastDays(7), ...allEvents })).items.find(
    (e) => !e.incidentId && e.account && e.sourceIp && e.request,
  )!;

describe("event summary", () => {
  it("counts exactly what the list shows", async () => {
    const { service } = setup();
    const filter = { scope: "app_dwadie", window: lastDays(7), categories: ["payment" as const, "api_abuse" as const] };
    const [summary, list] = [await service.events.summary(filter), await service.events.list({ ...filter, ...allEvents })];
    expect(summary.total).toBe(list.total);
    expect(Object.values(summary.bySeverity).reduce((a, b) => a + b)).toBe(list.total);
    expect(summary.sources).toBe(new Set(list.items.flatMap((e) => e.sourceIp ?? [])).size);
  });
});

describe("a paused list", () => {
  it("stands still while events arrive, late ones included", async () => {
    const { service, demo } = setup();
    const receivedUntil = new Date().toISOString();
    const total = async (filter = {}) => (await service.events.summary({ scope: "all", ...filter })).total;
    const before = await total();
    await vi.advanceTimersByTimeAsync(5_000);
    // This one also adds events that happened up to five minutes before the pause.
    demo.runScenario("normal");
    expect(await total({ receivedUntil })).toBe(before);
    expect(await total({ receivedAfter: receivedUntil })).toBe(18);
    expect(await total()).toBe(before + 18);
  });
});

describe("related events", () => {
  it("share something, belong to the same application and leave out the evidence itself", async () => {
    const { service, demo } = setup();
    const { incidentId } = demo.runScenario("compromised_session");
    for (const id of ["INC-1046", "INC-1047", incidentId!]) {
      const incident = await service.incidents.get(id);
      const { items, total } = await service.events.related({ of: "incident", id, limit: 1000 });
      expect(items).toHaveLength(total);
      for (const event of items) {
        expect(event.applicationId).toBe(incident.applicationId);
        expect(event.incidentId).not.toBe(id);
        expect(event.shared.length).toBeGreaterThan(0);
      }
    }
  });

  it("respect the limit and still say how many there are", async () => {
    const { service } = setup();
    const { items } = await service.events.list({ scope: "all", incidentId: "INC-1048", ...allEvents });
    const input = { of: "event" as const, id: items[0].id };
    const related = await service.events.related({ ...input, limit: 5 });
    expect(related.items).toHaveLength(5);
    expect(related.total).toBeGreaterThanOrEqual(37);
    const attempt = (await service.events.related({ ...input, limit: 1000 })).items.find((e) => e.id === items[1].id)!;
    expect(attempt.shared).toEqual(["source_ip", "account"]);
  });

  it("are hidden from members without access", async () => {
    const { service, demo } = setup();
    demo.actAs("mem_admin");
    await expect(service.events.related({ of: "incident", id: "INC-1047", limit: 5 })).rejects.toMatchObject({
      code: "not_found",
    });
  });
});

describe("opening an incident from an event", () => {
  it("links both, names the opener and offers only fitting responses", async () => {
    const { service } = setup();
    const event = await looseEvent(service);
    const input = { eventId: event.id, title: "Unclear request pattern", severity: "medium" as const, reason: REASON };
    const incident = await service.incidents.createFromEvent(input);
    expect(incident).toMatchObject({
      applicationId: event.applicationId,
      status: "investigating",
      assigneeId: "mem_owner",
      detectionSource: "Opened by Amira Haddad",
      firstDetectedAt: event.occurredAt,
    });
    expect(incident.confidence).toBeUndefined();
    expect(incident.suggestedActions).toContain("block_ip");
    expect(incident.suggestedActions).not.toContain("revoke_session");
    expect((await service.events.get(event.id)).incidentId).toBe(incident.id);
    expect((await service.events.list({ scope: "all", incidentId: incident.id, ...allEvents })).total).toBe(1);
    await expect(service.incidents.createFromEvent(input)).rejects.toMatchObject({ code: "conflict" });
  });

  it("needs a title, a reason and the permission", async () => {
    const { service, demo } = setup();
    const { id: eventId } = await looseEvent(service);
    const input = { eventId, title: "Unclear request pattern", severity: "low" as const, reason: REASON };
    await expect(service.incidents.createFromEvent({ ...input, title: "Odd" })).rejects.toMatchObject({ code: "validation" });
    await expect(service.incidents.createFromEvent({ ...input, reason: "" })).rejects.toMatchObject({ code: "validation" });
    demo.actAs("mem_auditor");
    await expect(service.incidents.createFromEvent(input)).rejects.toMatchObject({ code: "forbidden" });
    expect((await service.events.get(eventId)).incidentId).toBeUndefined();
  });
});

describe("investigating", () => {
  it("keeps notes on events, with their author", async () => {
    const { service, demo } = setup();
    const { id } = await looseEvent(service);
    await service.events.addNote({ id, content: " Matches a planned test. " });
    demo.actAs("mem_analyst");
    await service.events.addNote({ id, content: "Confirmed." });
    expect((await service.events.get(id)).notes).toMatchObject([
      { authorName: "Amira Haddad", content: "Matches a planned test." },
      { authorName: "Priya Raman", content: "Confirmed." },
    ]);
    demo.actAs("mem_auditor");
    await expect(service.events.addNote({ id, content: "Hello" })).rejects.toMatchObject({ code: "forbidden" });
  });

  it("escalates once, and notifies", async () => {
    const { service } = setup();
    const updated = await service.incidents.escalate({ id: "INC-1048", reason: REASON, expectedVersion: 1 });
    expect(updated).toMatchObject({ escalated: true, version: 2 });
    expect((await service.notifications.list())[0]).toMatchObject({ read: false, link: { id: "INC-1048" } });
    await expect(
      service.incidents.escalate({ id: "INC-1048", reason: REASON, expectedVersion: 2 }),
    ).rejects.toMatchObject({ code: "conflict" });
  });

  it("keeps the finding while closed, and asks why it is opened again", async () => {
    const { service } = setup();
    const change = (status: "resolved" | "investigating", expectedVersion: number, reason?: string) =>
      service.incidents.setStatus({ id: "INC-1048", status, reason, expectedVersion });
    const closed = await change("resolved", 1, REASON);
    expect(closed).toMatchObject({ resolution: REASON });
    expect(closed.closedAt).toBe(closed.lastActivityAt);
    await expect(change("investigating", 2)).rejects.toMatchObject({ code: "validation" });
    const reopened = await change("investigating", 2, "The attempts started again.");
    expect(reopened.closedAt).toBeUndefined();
    expect(reopened.resolution).toBeUndefined();
    for (const incident of await service.incidents.list({ scope: "all", statuses: ["resolved", "false_positive"] })) {
      expect(incident.closedAt! > incident.firstDetectedAt).toBe(true);
      expect(incident.resolution).toBeTruthy();
    }
  });
});

it("searching incidents also finds what was concluded and noted", async () => {
  const { service } = setup();
  const found = async (search: string) => (await service.incidents.list({ scope: "all", search })).map((i) => i.id);
  expect(await found("outdated link")).toEqual(["INC-1030"]);
  expect(await found("bookmark")).toEqual(["INC-1030"]);
  expect(await found("203.0.113.24")).toEqual(["INC-1048"]);
});

describe("suspending an account", () => {
  const input = {
    applicationId: "app_dwadie",
    accountId: "usr_dw_2301",
    reason: REASON,
    durationMinutes: 60,
  };

  it("lasts from the confirmation until the time limit", async () => {
    const { service } = setup();
    const { id } = await service.accounts.suspend(input);
    expect((await service.actions.get(id)).expiresAt).toBeUndefined();
    await expect(service.accounts.suspend(input)).rejects.toMatchObject({ code: "conflict" });
    await settle();
    const enforced = await service.actions.get(id);
    expect(enforced.status).toBe("enforced");
    expect(Date.parse(enforced.expiresAt!) - Date.now()).toBeGreaterThan(59 * MINUTE);
    await vi.advanceTimersByTimeAsync(61 * MINUTE);
    const after = (await service.actions.list("app_dwadie")).find((a) => a.id === id)!;
    expect(after.status).toBe("expired");
  });

  it("is refused for other applications, unsupported ones and unknown accounts", async () => {
    const { service, demo } = setup();
    await expect(service.accounts.suspend({ ...input, accountId: "usr_gf_4410" })).rejects.toMatchObject({ code: "not_found" });
    await expect(
      service.accounts.suspend({ ...input, applicationId: "app_stafflane", accountId: "usr_sl_0148" }),
    ).rejects.toMatchObject({ code: "unsupported" });
    await expect(service.accounts.suspend({ ...input, durationMinutes: 1 })).rejects.toMatchObject({ code: "validation" });
    demo.actAs("mem_admin");
    await expect(service.accounts.suspend(input)).rejects.toMatchObject({ code: "forbidden" });
  });
});

describe("response options", () => {
  const optionsFor = async (service: Service, id: string, memberId = "mem_owner") => {
    const incident = await service.incidents.get(id);
    const { applicationId } = incident;
    const options = responseOptions({
      incident,
      application: await service.applications.get(applicationId),
      member: (await service.team.list()).find((m) => m.id === memberId)!,
      sessions: await service.sessions.list(applicationId),
      actions: await service.actions.list(applicationId),
    });
    return Object.fromEntries(options.map((o) => [o.kind, o]));
  };

  it("never offer to sign anybody out when nobody was signed in", async () => {
    const { service } = setup();
    expect(Object.keys(await optionsFor(service, "INC-1048")).sort()).toEqual(["block_ip", "rate_limit"]);
  });

  it("follow the state of the target", async () => {
    const { service } = setup();
    expect((await optionsFor(service, "INC-1046")).revoke_session.blocked).toBeUndefined();
    await service.sessions.revoke({
      applicationId: "app_greenfarm",
      sessionId: "ses_gf_9d21c4",
      extent: "session",
      reason: REASON,
      expectedVersion: 1,
    });
    expect((await optionsFor(service, "INC-1046")).revoke_session.blocked).toMatch(/not confirmed yet/);
    await settle();
    expect((await optionsFor(service, "INC-1046")).revoke_session.blocked).toMatch(/already revoked/);
  });

  it("say what is waiting, unsupported or unproven, and who needs approval", async () => {
    const { service } = setup();
    expect((await optionsFor(service, "INC-1047")).suspend_account.blocked).toMatch(/waits for an approval/);
    expect((await optionsFor(service, "INC-1044")).suspend_account).toMatchObject({ unverified: true, blocked: undefined });
    expect((await optionsFor(service, "INC-1048", "mem_analyst")).block_ip.needsApproval).toBe(true);
    expect((await optionsFor(service, "INC-1048")).block_ip.needsApproval).toBe(false);
  });
});
