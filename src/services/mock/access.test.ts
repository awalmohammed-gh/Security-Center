import { describe, expect, it } from "vitest";
import { allEvents, lastDays, setup } from "./testing";

const REASON = "Reviewed with the application owner.";
const page = { page: 1, pageSize: 100_000 };

describe("a member limited to GreenFarm", () => {
  const asJonas = () => {
    const { service, demo } = setup();
    demo.actAs("mem_admin");
    return service;
  };

  it("sees no record of another application in any list", async () => {
    const service = asJonas();
    const lists = await Promise.all([
      service.events.list({ scope: "all", ...page }).then((r) => r.items),
      service.incidents.list({ scope: "all" }),
      service.sessions.list("all"),
      service.network.sources("all"),
      service.network.restrictions("all"),
      service.actions.list("all"),
      service.audit.list({ scope: "all", ...page }).then((r) => r.items),
      service.applications.integrations("all"),
      service.notifications.list(),
    ]);
    for (const list of lists) {
      expect(list.length).toBeGreaterThan(0);
      expect(new Set(list.map((r) => r.applicationId))).toEqual(new Set(["app_greenfarm"]));
    }
    expect((await service.applications.list()).map((a) => a.id)).toEqual(["app_greenfarm"]);
    expect((await service.analytics.overview("all", lastDays(7))).applications.total).toBe(1);
  });

  it("does not learn which other applications a shared rule covers", async () => {
    const rules = await asJonas().rules.list("all");
    expect(new Set(rules.flatMap((r) => r.applicationIds))).toEqual(new Set(["app_greenfarm"]));
    expect(rules.find((r) => r.id === "rule_failed_logins")).toMatchObject({ appliesElsewhere: true });
    expect(rules.find((r) => r.id === "rule_request_rate")).toMatchObject({ appliesElsewhere: false });
  });

  it("cannot choose another application, and cannot tell its records from missing ones", async () => {
    const service = asJonas();
    await expect(service.events.list({ scope: "app_dwadie", ...page })).rejects.toMatchObject({ code: "forbidden" });
    await expect(service.applications.get("app_dwadie")).rejects.toMatchObject({ code: "forbidden" });
    const hidden = await service.incidents.get("INC-1047").catch((e) => e);
    const missing = await service.incidents.get("INC-9999").catch((e) => e);
    expect([hidden.code, hidden.message]).toEqual([missing.code, missing.message]);
    await expect(service.sessions.get("ses_dw_51ab08")).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("a read-only auditor", () => {
  it("can read but not act, and every refusal is recorded with its target", async () => {
    const { service, demo } = setup();
    demo.actAs("mem_auditor");
    expect((await service.events.list({ scope: "all", ...allEvents })).total).toBeGreaterThan(0);
    const attempts = [
      service.sessions.revoke({
        applicationId: "app_greenfarm",
        sessionId: "ses_gf_9d21c4",
        extent: "session",
        reason: REASON,
        expectedVersion: 1,
      }),
      service.network.createRestriction({
        applicationId: "app_greenfarm",
        ip: "203.0.113.24",
        type: "block",
        reason: REASON,
        durationMinutes: 60,
      }),
      service.incidents.addNote({ id: "INC-1048", content: "A note" }),
      service.incidents.setStatus({ id: "INC-1048", status: "investigating", expectedVersion: 1 }),
    ];
    for (const attempt of attempts) await expect(attempt).rejects.toMatchObject({ code: "forbidden" });
    const { items } = await service.audit.list({ scope: "app_greenfarm", page: 1, pageSize: 4 });
    expect(items.map((r) => [r.actor, r.result])).toEqual(Array(4).fill(["Tomás Oliveira", "denied"]));
    expect(items.map((r) => r.target).sort()).toEqual(["203.0.113.24", "INC-1048", "INC-1048", "ses_gf_9d21c4"]);
    expect((await service.notifications.list()).some((n) => n.kind === "approval")).toBe(false);
  });
});

describe("incident changes", () => {
  it("need a reason to close, refuse stale writes and are audited", async () => {
    const { service } = setup();
    const change = { id: "INC-1048", expectedVersion: 1 };
    await expect(service.incidents.setStatus({ ...change, status: "resolved" })).rejects.toMatchObject({
      code: "validation",
    });
    const updated = await service.incidents.setStatus({ ...change, status: "resolved", reason: REASON });
    expect(updated).toMatchObject({ status: "resolved", version: 2 });
    expect(updated.timeline.at(-1)).toMatchObject({ kind: "investigator", title: "Status changed to Resolved" });
    await expect(service.incidents.setStatus({ ...change, status: "open" })).rejects.toMatchObject({ code: "conflict" });
    const { items } = await service.audit.list({ scope: "all", page: 1, pageSize: 1 });
    expect(items[0].change).toEqual([{ field: "Status", before: "Open", after: "Resolved" }]);
  });

  it("let analysts take work, but not hand it to others", async () => {
    const { service, demo } = setup();
    demo.actAs("mem_analyst");
    const change = { id: "INC-1048", expectedVersion: 1 };
    await expect(service.incidents.assign({ ...change, memberId: "mem_owner" })).rejects.toMatchObject({
      code: "forbidden",
    });
    expect(await service.incidents.assign({ ...change, memberId: "mem_analyst" })).toMatchObject({
      assigneeId: "mem_analyst",
    });
    demo.actAs("mem_owner");
    await expect(
      service.incidents.assign({ id: "INC-1048", memberId: "mem_auditor", expectedVersion: 2 }),
    ).rejects.toMatchObject({ code: "validation" });
  });

  it("keep notes with their author, and return copies that cannot change stored data", async () => {
    const { service } = setup();
    const incident = await service.incidents.addNote({ id: "INC-1048", content: "  Checked with the host.  " });
    expect(incident.notes).toMatchObject([{ authorName: "Amira Haddad", content: "Checked with the host." }]);
    incident.notes.length = 0;
    expect((await service.incidents.get("INC-1048")).notes).toHaveLength(1);
  });
});

describe("faults", () => {
  it.each(["unavailable", "rate_limited", "forbidden"] as const)("can simulate: %s", async (fault) => {
    const { service, demo } = setup();
    demo.setFault(fault);
    await expect(service.incidents.list({ scope: "all" })).rejects.toMatchObject({ code: fault });
    demo.setFault("none");
    expect((await service.incidents.list({ scope: "all" })).length).toBeGreaterThan(0);
  });

  it("treat an invited member as signed out", async () => {
    const { service, demo } = setup();
    demo.actAs("mem_invited");
    await expect(service.applications.list()).rejects.toMatchObject({ code: "unauthenticated" });
  });
});
