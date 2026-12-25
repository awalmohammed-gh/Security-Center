import { describe, expect, it } from "vitest";
import { EVENT_TYPES } from "./catalog";
import { PERMISSIONS, can, responseAuthority } from "./permissions";
import { actionAvailability, canDecide, needsApproval } from "./responses";
import { SIGNALS, describeCondition, supportsSignal } from "./signals";
import type { Role, TeamMember } from "./types";

const member = (role: Role, extra: Partial<TeamMember> = {}): TeamMember => ({
  id: `m_${role}`,
  name: role,
  email: `${role}@rexal.example`,
  role,
  applicationScope: "all",
  status: "active",
  ...extra,
});

describe("permissions", () => {
  it("give auditors read access and exports only", () => {
    const allowed = PERMISSIONS.filter((p) => can(member("auditor"), p));
    expect(allowed).toEqual(["record.view", "report.export"]);
    expect(responseAuthority(member("auditor"), "app_a")).toBe("none");
  });

  it("let analysts ask, and administrators act", () => {
    expect(responseAuthority(member("security_analyst"), "app_a")).toBe("request");
    expect(responseAuthority(member("security_admin"), "app_a")).toBe("execute");
  });

  it("stop at the member's applications and at inactive accounts", () => {
    const limited = member("security_admin", { applicationScope: ["app_a"] });
    expect(can(limited, "response.execute", "app_a")).toBe(true);
    expect(can(limited, "response.execute", "app_b")).toBe(false);
    expect(can(member("platform_owner", { status: "suspended" }), "record.view")).toBe(false);
  });
});

describe("responses", () => {
  const revokeAll = { kind: "revoke_account_sessions", applicationId: "app_a", privilegedAccount: true } as const;

  it("need approval for analysts and for ending every session of a privileged account", () => {
    expect(needsApproval(member("security_analyst"), { kind: "block_ip", applicationId: "app_a" })).toBe(true);
    expect(needsApproval(member("security_admin"), { kind: "block_ip", applicationId: "app_a" })).toBe(false);
    expect(needsApproval(member("security_admin"), revokeAll)).toBe(true);
    expect(needsApproval(member("platform_owner"), revokeAll)).toBe(false);
  });

  it("can never be approved by the person who asked", () => {
    const owner = member("platform_owner");
    expect(canDecide(owner, { applicationId: "app_a", requestedById: owner.id })).toBe(false);
    expect(canDecide(owner, { applicationId: "app_a", requestedById: "somebody_else" })).toBe(true);
    expect(canDecide(member("security_analyst"), { applicationId: "app_a", requestedById: "x" })).toBe(false);
  });

  it("follow what the application has proven it can do", () => {
    const capabilities = {
      session_visibility: "verified",
      session_revocation: "verified",
      account_suspension: "configured",
      rate_limiting: "unsupported",
      ip_restriction: "unsupported",
    } as const;
    expect(actionAvailability({ capabilities }, "revoke_session")).toBe("available");
    expect(actionAvailability({ capabilities }, "suspend_account")).toBe("unverified");
    expect(actionAvailability({ capabilities }, "block_ip")).toBe("unsupported");
  });
});

describe("rule conditions", () => {
  it("read as plain sentences", () => {
    const condition = { signal: "failed_login", threshold: 10, windowMinutes: 10, groupBy: "source" } as const;
    expect(describeCondition(condition)).toBe("10 or more failed sign-ins from one source within 10 minutes");
    expect(describeCondition({ ...condition, windowMinutes: 60 })).toMatch(/within 1 hour$/);
    expect(describeCondition({ ...condition, windowMinutes: 90 })).toMatch(/within 1 hour 30 minutes$/);
    expect(describeCondition({ signal: "privilege_change", threshold: 1, windowMinutes: 60, groupBy: "account" })).toBe(
      "Any privilege change for one account",
    );
  });

  it("only use event types that exist, and only for applications that report them", () => {
    for (const signal of Object.values(SIGNALS)) {
      for (const type of signal.eventTypes) expect(EVENT_TYPES).toHaveProperty([type]);
      expect(signal.groupings.length).toBeGreaterThan(0);
    }
    expect(supportsSignal({ monitoring: ["authentication"] }, "failed_login")).toBe(true);
    expect(supportsSignal({ monitoring: ["authentication"] }, "upload_rejected")).toBe(false);
  });
});
