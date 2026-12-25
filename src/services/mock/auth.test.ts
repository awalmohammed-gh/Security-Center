import { describe, expect, it, vi } from "vitest";
import type { SignInState } from "./context";
import { MINUTE, setup } from "./testing";

const amira = { email: "amira@rexal.example", password: "demo-console" };
const start = (state?: SignInState) => {
  let saved = state;
  const signInStorage = { load: () => saved, save: (next: SignInState) => void (saved = next) };
  return { ...setup({ signedInAs: undefined, signInStorage }), saved: () => saved };
};

describe("the simulated sign-in", () => {
  it("shows no records before both steps are done", async () => {
    const { service } = start();
    const refused = { code: "unauthenticated" };
    expect(await service.auth.session()).toEqual({ status: "signed_out" });
    await expect(service.applications.list()).rejects.toMatchObject(refused);

    expect(await service.auth.signIn(amira)).toEqual({ status: "mfa_required", email: "a•••a@rexal.example" });
    await expect(service.applications.list()).rejects.toMatchObject(refused);

    const session = await service.auth.verify({ method: "authenticator", code: "246 810" });
    expect(session).toMatchObject({ status: "signed_in", member: { name: "Amira Haddad" } });
    expect(await service.applications.list()).toHaveLength(5);
  });

  it("accepts a recovery code in place of the authenticator, but not in its field", async () => {
    const { service } = start();
    await service.auth.signIn(amira);
    const code = "demo-7q4k";
    await expect(service.auth.verify({ method: "authenticator", code })).rejects.toMatchObject({ code: "validation" });
    expect(await service.auth.verify({ method: "recovery_code", code })).toMatchObject({ status: "signed_in" });
  });

  it("answers the same for a wrong password and an unknown account", async () => {
    const { service } = start();
    const wrong = await service.auth.signIn({ ...amira, password: "guess" }).catch((e) => e);
    const unknown = await service.auth.signIn({ ...amira, email: "nobody@rexal.example" }).catch((e) => e);
    expect([wrong.code, wrong.message]).toEqual([unknown.code, unknown.message]);
    const reset = (email: string) => service.auth.requestPasswordReset({ email });
    expect(await reset(amira.email)).toEqual(await reset("nobody@rexal.example"));
  });

  it("pauses after five wrong passwords, even for the right one", async () => {
    const { service } = start();
    const attempts = [];
    for (let i = 0; i < 5; i++) {
      attempts.push(await service.auth.signIn({ ...amira, password: "guess" }).catch((e) => e.code));
    }
    expect(attempts).toEqual(["validation", "validation", "validation", "validation", "rate_limited"]);
    await expect(service.auth.signIn(amira)).rejects.toMatchObject({ code: "rate_limited", retryAfterSeconds: 30 });
    vi.advanceTimersByTime(30_000);
    expect(await service.auth.signIn(amira)).toMatchObject({ status: "mfa_required" });
  });

  it("starts over after five wrong codes, or when the code takes too long", async () => {
    const { service } = start();
    await service.auth.signIn(amira);
    for (let i = 0; i < 5; i++) await service.auth.verify({ method: "authenticator", code: "000000" }).catch(() => {});
    expect(await service.auth.session()).toEqual({ status: "signed_out", reason: "too_many_codes" });

    await service.auth.signIn(amira);
    vi.advanceTimersByTime(5 * MINUTE);
    expect(await service.auth.session()).toEqual({ status: "signed_out", reason: "challenge_expired" });
  });

  it("refuses a member whose invitation is open, and says so only with the right password", async () => {
    const { service } = start();
    const lena = { email: "lena@rexal.example", password: "demo-console" };
    await expect(service.auth.signIn({ ...lena, password: "guess" })).rejects.toMatchObject({ code: "validation" });
    await expect(service.auth.signIn(lena)).rejects.toMatchObject({ code: "forbidden" });
    expect(await service.auth.session()).toEqual({ status: "signed_out" });
  });

  it("ends after eight hours, tells subscribers, and shuts off the records", async () => {
    const { service } = setup();
    const heard: string[] = [];
    service.subscribe((topics) => heard.push(...topics));
    vi.advanceTimersByTime(8 * 60 * MINUTE);
    await expect(service.events.get("any")).rejects.toMatchObject({ code: "unauthenticated" });
    expect(heard).toContain("auth");
    expect(await service.auth.session()).toEqual({ status: "signed_out", reason: "expired" });
  });

  it("survives a page refresh, and stores neither password nor code", async () => {
    const first = start();
    await first.service.auth.signIn(amira);
    await first.service.auth.verify({ method: "authenticator", code: "246810" });
    expect(JSON.stringify(first.saved())).not.toMatch(/demo-console|246810/);
    const second = start(first.saved());
    expect(await second.service.auth.session()).toMatchObject({ status: "signed_in", member: { id: "mem_owner" } });
  });

  it("can always be left, and is written to the audit log", async () => {
    const { service, demo } = setup();
    demo.setFault("unavailable");
    await service.auth.signOut();
    demo.setFault("none");
    expect(await service.auth.session()).toEqual({ status: "signed_out", reason: "signed_out" });
    demo.actAs("mem_owner");
    const { items } = await service.audit.list({ scope: "all", page: 1, pageSize: 1 });
    expect(items[0]).toMatchObject({ action: "Signed out of the console", actor: "Amira Haddad" });
  });
});

describe("search", () => {
  const kinds = (groups: { kind: string }[]) => groups.map((g) => g.kind);

  it("finds every kind of record by name, id or address", async () => {
    const { service } = setup();
    const find = (text: string) => service.platform.search({ scope: "all", text });
    expect((await find("greenfarm"))[0]).toMatchObject({ kind: "application", hits: [{ id: "app_greenfarm" }] });
    expect(kinds(await find("INC-1046"))).toContain("incident");
    expect(kinds(await find("ses_gf_9d21c4"))).toEqual(expect.arrayContaining(["incident", "session", "event"]));
    expect(kinds(await find("usr_gf_4427"))).toEqual(expect.arrayContaining(["account", "session", "event"]));
    expect(await find("no such record")).toEqual([]);
    expect(await find("  ")).toEqual([]);
  });

  it("stays inside the chosen application, and inside what the member may see", async () => {
    const { service, demo } = setup();
    const apps = async (scope: string) =>
      new Set((await service.platform.search({ scope, text: "e" })).flatMap((g) => g.hits.map((h) => h.applicationId)));
    expect(await apps("app_dwadie")).toEqual(new Set(["app_dwadie"]));
    demo.actAs("mem_admin");
    expect(await apps("all")).toEqual(new Set(["app_greenfarm"]));
    await expect(apps("app_dwadie")).rejects.toMatchObject({ code: "forbidden" });
  });
});
