import { describe, expect, it, vi } from "vitest";
import type { MockServices } from ".";
import { allEvents, lastDays, MINUTE, settle, setup } from "./testing";

const REASON = "Reviewed with the application owner.";

async function revoke({ service }: MockServices, sessionId: string, extent: "session" | "account" = "session") {
  const session = await service.sessions.get(sessionId);
  return service.sessions.revoke({
    applicationId: session.applicationId,
    sessionId,
    extent,
    reason: REASON,
    incidentId: session.applicationId === "app_greenfarm" ? "INC-1046" : undefined,
    expectedVersion: session.version,
  });
}

const block = ({ service }: MockServices, input = {}) =>
  service.network.createRestriction({
    applicationId: "app_greenfarm",
    ip: "203.0.113.24",
    type: "block",
    reason: REASON,
    durationMinutes: 60,
    ...input,
  });

const restriction = async ({ service }: MockServices, ip = "203.0.113.24") =>
  (await service.network.restrictions("all")).find((r) => r.ip === ip)!;

describe("revoking a session", () => {
  it("changes the session only after the application confirms, and updates every related view", async () => {
    const demo = setup();
    const { service } = demo;
    const before = await service.analytics.overview("all", lastDays(1));

    const action = await revoke(demo, "ses_gf_9d21c4");
    expect(action).toMatchObject({ status: "requested", simulated: true });
    expect((await service.sessions.get("ses_gf_9d21c4")).status).toBe("revocation_pending");
    expect((await service.analytics.overview("all", lastDays(1))).revokedSessions).toBe(before.revokedSessions);

    await settle();
    expect((await service.actions.get(action.id)).history.map((h) => h.status)).toEqual([
      "requested",
      "processing",
      "enforced",
    ]);
    expect((await service.sessions.get("ses_gf_9d21c4")).status).toBe("revoked");
    expect((await service.analytics.overview("all", lastDays(1))).revokedSessions).toBe(before.revokedSessions + 1);

    const events = await service.events.list({ scope: "all", subject: "ses_gf_9d21c4", ...allEvents });
    expect(events.items[0]).toMatchObject({ type: "session.revoked", series: "confirmed_response" });
    const audit = await service.audit.list({ scope: "all", search: action.id, page: 1, pageSize: 10 });
    expect(audit.items.map((a) => a.action)).toEqual(["Revoke session confirmed", "Revoke session requested"]);
    const { timeline } = await service.incidents.get("INC-1046");
    expect(timeline.slice(-2).map((t) => t.kind)).toEqual(["requested", "confirmed"]);
  });

  it("can cover every active session of one account and nothing else", async () => {
    const demo = setup();
    const { service } = demo;
    const target = await service.sessions.get("ses_gf_9d21c4");
    const active = (await service.sessions.list("all")).filter((s) => s.status === "active");
    const own = active.filter((s) => s.account.id === target.account.id).map((s) => s.id);
    expect(own.length).toBeGreaterThan(1);

    const action = await revoke(demo, target.id, "account");
    expect([...action.targetIds].sort()).toEqual([...own].sort());
    await settle();
    const after = await service.sessions.list("all");
    expect(after.filter((s) => own.includes(s.id)).every((s) => s.status === "revoked")).toBe(true);
    expect(after.filter((s) => s.status === "active").length).toBe(active.length - own.length);
  });

  it("restores the session and says why when the action fails", async () => {
    const demo = setup();
    const { service } = demo;
    demo.demo.failNextAction();
    const action = await revoke(demo, "ses_gf_9d21c4");
    await settle();
    expect(await service.actions.get(action.id)).toMatchObject({ status: "failed" });
    expect((await service.sessions.get("ses_gf_9d21c4")).status).toBe("active");
    expect((await service.notifications.list())[0]).toMatchObject({ kind: "action_failed", read: false });
    const events = await service.events.list({ scope: "all", subject: "ses_gf_9d21c4", ...allEvents });
    expect(events.items.some((e) => e.type === "session.revoked")).toBe(false);
  });

  it("fails for a disconnected application instead of pretending to work", async () => {
    const demo = setup();
    const session = (await demo.service.sessions.list("app_stafflane"))[0];
    const action = await revoke(demo, session.id);
    await settle();
    expect((await demo.service.actions.get(action.id)).history.at(-1)).toMatchObject({
      status: "failed",
      detail: "Stafflane is disconnected and did not respond.",
    });
  });

  it("is never filed under an incident of another application", async () => {
    const demo = setup();
    const input = {
      applicationId: "app_greenfarm",
      sessionId: "ses_gf_9d21c4",
      extent: "session" as const,
      reason: REASON,
      expectedVersion: 1,
    };
    const before = await demo.service.incidents.get("INC-1047");
    await expect(demo.service.sessions.revoke({ ...input, incidentId: "INC-1047" })).rejects.toMatchObject({
      code: "validation",
    });
    await expect(block(demo, { incidentId: "INC-1047" })).rejects.toMatchObject({ code: "validation" });
    demo.demo.actAs("mem_admin");
    await expect(demo.service.sessions.revoke({ ...input, incidentId: "INC-1047" })).rejects.toMatchObject({
      code: "not_found",
    });
    demo.demo.actAs("mem_owner");
    expect(await demo.service.incidents.get("INC-1047")).toEqual(before);
  });

  it("refuses stale, repeated and mismatched requests", async () => {
    const demo = setup();
    const { service } = demo;
    const input = {
      applicationId: "app_greenfarm",
      sessionId: "ses_gf_9d21c4",
      extent: "session" as const,
      reason: REASON,
      expectedVersion: 1,
    };
    await expect(service.sessions.revoke({ ...input, expectedVersion: 7 })).rejects.toMatchObject({ code: "conflict" });
    await expect(service.sessions.revoke({ ...input, reason: "short" })).rejects.toMatchObject({ code: "validation" });
    await expect(service.sessions.revoke({ ...input, applicationId: "app_dwadie" })).rejects.toMatchObject({
      code: "validation",
    });
    await service.sessions.revoke(input);
    await expect(service.sessions.revoke({ ...input, expectedVersion: 2 })).rejects.toMatchObject({ code: "conflict" });
  });
});

describe("approvals", () => {
  it("hold an analyst's request until someone else approves it", async () => {
    const demo = setup();
    const { service, demo: controls } = demo;
    controls.actAs("mem_analyst");
    const action = await revoke(demo, "ses_gf_9d21c4");
    await settle();
    expect((await service.actions.get(action.id)).status).toBe("awaiting_approval");
    expect((await service.sessions.get("ses_gf_9d21c4")).status).toBe("active");
    await expect(
      service.actions.decide({ id: action.id, decision: "approve", reason: REASON }),
    ).rejects.toMatchObject({ code: "forbidden" });

    controls.actAs("mem_owner");
    expect((await service.notifications.list())[0]).toMatchObject({ kind: "approval" });
    await service.actions.decide({ id: action.id, decision: "approve", reason: REASON });
    await settle();
    expect((await service.actions.get(action.id)).history.map((h) => [h.status, h.actor])).toEqual([
      ["awaiting_approval", "Priya Raman"],
      ["approved", "Amira Haddad"],
      ["requested", "Rexal (demo)"],
      ["processing", "GreenFarm (demo)"],
      ["enforced", "GreenFarm (demo)"],
    ]);
    expect((await service.sessions.get("ses_gf_9d21c4")).status).toBe("revoked");
  });

  it("send nothing when the request is rejected, and can only be decided once", async () => {
    const demo = setup();
    const { service, demo: controls } = demo;
    controls.actAs("mem_analyst");
    const action = await block(demo);
    controls.actAs("mem_owner");
    await service.actions.decide({ id: action.id, decision: "reject", reason: REASON });
    await settle();
    expect((await service.actions.get(action.id)).status).toBe("rejected");
    expect((await restriction(demo)).status).toBe("rejected");
    await expect(
      service.actions.decide({ id: action.id, decision: "approve", reason: REASON }),
    ).rejects.toMatchObject({ code: "conflict" });
  });

  it("stop an administrator from approving their own high-impact request, and record the attempt", async () => {
    const demo = setup();
    const { service, demo: controls } = demo;
    controls.actAs("mem_admin");
    const privileged = (await service.sessions.list("app_greenfarm")).find(
      (s) => s.account.privileged && s.status === "active",
    )!;
    const action = await revoke(demo, privileged.id, "account");
    expect(action.status).toBe("awaiting_approval");
    await expect(
      service.actions.decide({ id: action.id, decision: "approve", reason: REASON }),
    ).rejects.toMatchObject({ code: "forbidden" });
    const audit = await service.audit.list({ scope: "app_greenfarm", page: 1, pageSize: 1 });
    expect(audit.items[0]).toMatchObject({ result: "denied", actor: "Jonas Weber" });
  });

  it("expire when the session ended before the decision", async () => {
    const demo = setup();
    const { service, demo: controls } = demo;
    controls.actAs("mem_analyst");
    const request = await revoke(demo, "ses_gf_9d21c4");
    controls.actAs("mem_owner");
    await revoke(demo, "ses_gf_9d21c4");
    await settle();
    await service.actions.decide({ id: request.id, decision: "approve", reason: REASON });
    expect((await service.actions.get(request.id)).status).toBe("expired");
  });
});

describe("network restrictions", () => {
  it("start their time limit when the provider confirms, not when somebody asks", async () => {
    const demo = setup();
    const { service, demo: controls } = demo;
    controls.actAs("mem_analyst");
    const action = await block(demo, { durationMinutes: 5 });
    const waiting = await restriction(demo);
    expect(waiting.status).toBe("awaiting_approval");
    expect(waiting.expiresAt).toBeUndefined();

    await vi.advanceTimersByTimeAsync(20 * MINUTE);
    controls.actAs("mem_owner");
    await service.actions.decide({ id: action.id, decision: "approve", reason: REASON });
    await settle();
    expect((await restriction(demo)).status).toBe("enforced");

    await vi.advanceTimersByTimeAsync(5 * MINUTE);
    expect((await restriction(demo)).status).toBe("expired");
    expect((await service.actions.get(action.id)).status).toBe("expired");
  });

  it("tell subscribers when a time limit runs out", async () => {
    const demo = setup();
    await block(demo, { durationMinutes: 5 });
    await settle();
    await vi.advanceTimersByTimeAsync(6 * MINUTE);
    const topics: string[] = [];
    demo.service.subscribe((changed) => topics.push(...changed));
    await restriction(demo);
    expect(topics).toEqual(expect.arrayContaining(["network", "actions", "audit"]));
    topics.length = 0;
    await restriction(demo);
    expect(topics).toEqual([]);
  });

  it("stay in force until their removal is confirmed", async () => {
    const demo = setup();
    const { service } = demo;
    const action = await block(demo);
    await settle();
    const { id } = await restriction(demo);
    await service.network.removeRestriction({ id, reason: REASON });
    expect((await restriction(demo)).status).toBe("enforced");
    await expect(service.network.removeRestriction({ id, reason: REASON })).rejects.toMatchObject({ code: "conflict" });
    await settle();
    expect((await restriction(demo)).status).toBe("reverted");
    expect((await service.actions.get(action.id)).status).toBe("reverted");
  });

  it("do not come back when a removal is rejected after they expired", async () => {
    const demo = setup();
    const { service, demo: controls } = demo;
    const created = await block(demo, { durationMinutes: 5 });
    await settle();
    const { id } = await restriction(demo);
    controls.actAs("mem_analyst");
    const removal = await service.network.removeRestriction({ id, reason: REASON });
    await vi.advanceTimersByTimeAsync(6 * MINUTE);
    controls.actAs("mem_owner");
    expect((await restriction(demo)).status).toBe("expired");
    await service.actions.decide({ id: removal.id, decision: "reject", reason: REASON });
    expect((await restriction(demo)).status).toBe("expired");
    const { history } = await service.actions.get(created.id);
    expect(history.filter((h) => h.status === "expired")).toHaveLength(1);
  });

  it("are refused when they are invalid, duplicated, unsupported or allow-listed", async () => {
    const demo = setup();
    await expect(block(demo, { ip: "203.0.113.999" })).rejects.toMatchObject({ code: "validation" });
    await expect(block(demo, { durationMinutes: 1 })).rejects.toMatchObject({ code: "validation" });
    await expect(block(demo, { ip: "203.0.113.201" })).rejects.toMatchObject({ code: "conflict" });
    await expect(block(demo, { ip: "192.0.2.14" })).rejects.toMatchObject({ code: "conflict" });
    await expect(block(demo, { applicationId: "app_homebase" })).rejects.toMatchObject({ code: "unsupported" });
    await expect(block(demo, { applicationId: "app_nowhere" })).rejects.toMatchObject({ code: "forbidden" });
  });

  it("never count as enforced when the capability was not verified", async () => {
    const demo = setup();
    const action = await block(demo, { applicationId: "app_dwadie", type: "rate_limit" });
    await settle();
    expect((await demo.service.actions.get(action.id)).status).toBe("failed");
    expect((await restriction(demo)).status).toBe("failed");
  });
});
