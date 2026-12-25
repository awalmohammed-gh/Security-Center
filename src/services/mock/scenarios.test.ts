import { describe, expect, it, vi } from "vitest";
import type { MockServices } from ".";
import type { SnapshotStorage } from "./context";
import type { DemoSnapshot } from "./database";
import { allEvents, meetsCondition, NOW, settle, setup } from "./testing";

/** Behaves like sessionStorage: everything passes through JSON. */
function memoryStorage(): SnapshotStorage & { raw?: string } {
  return {
    load() {
      return this.raw ? (JSON.parse(this.raw) as DemoSnapshot) : undefined;
    },
    save(snapshot) {
      this.raw = JSON.stringify(snapshot);
    },
    clear() {
      this.raw = undefined;
    },
  };
}

const everything = async ({ service }: MockServices) => ({
  applications: await service.applications.list(),
  events: await service.events.list({ scope: "all", ...allEvents }),
  incidents: await service.incidents.list({ scope: "all" }),
  sessions: await service.sessions.list("all"),
  restrictions: await service.network.restrictions("all"),
  actions: await service.actions.list("all"),
  audit: await service.audit.list({ scope: "all", ...allEvents }),
  notifications: await service.notifications.list(),
});

describe("scenarios", () => {
  it.each(["failed_logins", "compromised_session", "api_flood", "privileged_activity"] as const)(
    "%s opens an incident that every view agrees on",
    async (id) => {
      const { service, demo } = setup();
      const { incidentId, applicationId } = demo.runScenario(id);
      const incident = await service.incidents.get(incidentId!);
      const now = new Date(NOW).toISOString();
      expect(incident).toMatchObject({ applicationId, status: "open" });
      expect(incident.lastActivityAt <= now).toBe(true);
      expect(incident.timeline.every((t) => t.at <= now)).toBe(true);

      const evidence = await service.events.list({ scope: applicationId, incidentId, ...allEvents });
      const rule = (await service.rules.list(applicationId)).find((r) => r.id === incident.ruleId)!;
      expect(meetsCondition(rule, evidence.items)).toBe(true);
      expect(evidence.items.every((e) => e.occurredAt <= now)).toBe(true);
      expect((await service.notifications.list())[0].link).toEqual({ type: "incident", id: incidentId });
      const source = (await service.network.sources(applicationId)).find((s) => s.incidentIds.includes(incidentId!));
      expect(source).toMatchObject({ applicationId });
    },
  );

  it("normal activity adds events without an incident or a warning", async () => {
    const { service, demo } = setup();
    const before = await everything({ service, demo });
    demo.runScenario("normal");
    const after = await everything({ service, demo });
    expect(after.events.total).toBe(before.events.total + 18);
    expect(after.incidents).toEqual(before.incidents);
    expect(after.notifications).toEqual(before.notifications);
  });

  it("the automatic rate limit waits for the provider like any other action", async () => {
    const { service, demo } = setup();
    const { incidentId } = demo.runScenario("api_flood");
    const [action] = await service.actions.list("app_greenfarm");
    expect(action).toMatchObject({ incidentId, status: "requested", requestedBy: "Rule: Unusual request rate" });
    await settle();
    expect((await service.actions.get(action.id)).status).toBe("enforced");
    expect((await service.network.restrictions("app_greenfarm"))[0]).toMatchObject({ incidentId, status: "enforced" });
  });

  it("a disconnected application is reconnected before it can report anything new", async () => {
    const { service, demo } = setup();
    demo.runScenario("integration_failure");
    expect((await service.applications.get("app_dwadie")).monitoringStatus).toBe("disconnected");
    await vi.advanceTimersByTimeAsync(1_000);
    const { summary } = demo.runScenario("failed_logins");
    expect(summary).toMatch(/^Dwadie was reconnected first\./);
    expect((await service.applications.get("app_dwadie")).monitoringStatus).not.toBe("disconnected");
    const { items } = await service.events.list({ scope: "app_dwadie", categories: ["integration"], ...allEvents });
    expect(items[0].type).toBe("integration.restored");
  });

  it("subscribers hear about it", async () => {
    const { service, demo } = setup();
    const listener = vi.fn();
    const unsubscribe = service.subscribe(listener);
    demo.runScenario("normal");
    expect(listener).toHaveBeenCalledOnce();
    unsubscribe();
    demo.runScenario("normal");
    expect(listener).toHaveBeenCalledOnce();
  });
});

describe("saving and resetting", () => {
  it("restores the same demo after a page refresh", async () => {
    const storage = memoryStorage();
    const first = setup({ storage });
    first.demo.runScenario("privileged_activity");
    await first.service.incidents.addNote({ id: "INC-1048", content: "Survives a refresh." });
    await settle();
    const expected = await everything(first);
    const { createMockServices } = await import(".");
    expect(await everything(createMockServices({ latency: [0, 0], signedInAs: "mem_owner", storage }))).toEqual(expected);
  });

  it("finishes an action that was under way when the page was refreshed", async () => {
    const storage = memoryStorage();
    const first = setup({ storage, actionDelays: [60_000, 60_000] });
    const { id } = await first.service.sessions.revoke({
      applicationId: "app_greenfarm",
      sessionId: "ses_gf_9d21c4",
      extent: "session",
      reason: "The owner reported a stolen laptop.",
      expectedVersion: 1,
    });
    await vi.advanceTimersByTimeAsync(1_000);
    const { createMockServices } = await import(".");
    const second = createMockServices({ latency: [0, 0], signedInAs: "mem_owner", storage });
    expect((await second.service.actions.get(id)).status).toBe("requested");
    await settle();
    expect((await second.service.actions.get(id)).status).toBe("enforced");
    expect((await second.service.sessions.get("ses_gf_9d21c4")).status).toBe("revoked");
  });

  it("reset removes every change, including actions still under way", async () => {
    const storage = memoryStorage();
    const services = setup({ storage });
    const original = await everything(services);
    services.demo.runScenario("api_flood");
    services.demo.setFault("unavailable");
    services.demo.reset();
    await settle();
    expect(await everything(services)).toEqual(original);
  });
});
