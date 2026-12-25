import type { TeamMember } from "@/domain/types";
import { fieldErrors, resetSchema, secondFactorSchema, signInSchema } from "@/validation";
import type { DemoControls, SecurityCenterService, SignInSession } from "../contracts";
import { ServiceError } from "../errors";
import type { MockContext, SignInState } from "./context";

/**
 * A simulated sign-in. It shows how the pages behave and protects nothing: the
 * credentials below are public, and everything is checked inside the browser.
 * The backend of Stage Two has to do all of this again, for real.
 */

const PASSWORD = "demo-console";
const CODE = "246810";
const RECOVERY_CODE = "DEMO-7Q4K";

const CHALLENGE_LASTS_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const LOCKED_SECONDS = 30;

export const demoSignIn = (team: TeamMember[]): DemoControls["signIn"] => ({
  accounts: team.map(({ email, name, role, status }) => ({
    email,
    name,
    role,
    note: status === "active" ? undefined : "Invitation not accepted, so access is refused",
  })),
  password: PASSWORD,
  code: CODE,
  recoveryCode: RECOVERY_CODE,
});

/** "amira@rexal.example" becomes "a•••a@rexal.example". */
function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  return `${name[0]}•••${name.at(-1)}@${domain}`;
}

const NOT_ACTIVE = {
  invited: "Your invitation has not been accepted yet. Ask a Platform Owner to send it again.",
  suspended: "Your account is suspended. Ask a Platform Owner to restore it.",
};

export function createAuthApi(ctx: MockContext): SecurityCenterService["auth"] {
  let failures = 0;
  let lockedUntil = 0;

  const member = (id: string) => ctx.db.team.find((m) => m.id === id);

  function toSession(state: SignInState): SignInSession {
    if (state.status === "signed_out") return state;
    const found = member(state.memberId);
    if (found?.status !== "active") return { status: "signed_out" };
    if (state.status === "mfa_required") return { status: "mfa_required", email: maskEmail(found.email) };
    return {
      status: "signed_in",
      member: structuredClone(found),
      signedInAt: new Date(state.signedInAt).toISOString(),
      expiresAt: new Date(state.expiresAt).toISOString(),
    };
  }

  const record = (action: string, actor: string, result: "success" | "denied") =>
    ctx.audit({ action, actor, target: "Rexal Security Center", result });

  function refuseWhileLocked() {
    const wait = Math.ceil((lockedUntil - ctx.now()) / 1000);
    if (wait > 0) throw new ServiceError("rate_limited", "Too many attempts. Wait before you try again.", wait);
  }

  return {
    async session() {
      await ctx.delay();
      // Only an outage matters here. The other failures concern security data.
      if (ctx.fault === "unavailable") ctx.failIfAsked();
      return toSession(ctx.currentSignIn());
    },

    async signIn(input) {
      await ctx.delay();
      ctx.failIfAsked();
      refuseWhileLocked();
      const parsed = signInSchema.safeParse(input);
      if (!parsed.success) throw new ServiceError("validation", Object.values(fieldErrors(parsed.error))[0]);

      const found = ctx.db.team.find((m) => m.email === parsed.data.email.toLowerCase());
      if (!found || parsed.data.password !== PASSWORD) {
        failures++;
        if (failures >= MAX_ATTEMPTS) {
          failures = 0;
          lockedUntil = ctx.now() + LOCKED_SECONDS * 1000;
        }
        record("Console sign-in failed", found?.name ?? "Unknown person", "denied");
        ctx.emit(["audit"]);
        refuseWhileLocked();
        // The same answer in both cases, so nobody can find out which accounts exist.
        throw new ServiceError("validation", "The email address or the password is not correct.");
      }
      failures = 0;
      if (found.status !== "active") {
        record("Console sign-in refused", found.name, "denied");
        ctx.emit(["audit"]);
        throw new ServiceError("forbidden", NOT_ACTIVE[found.status]);
      }
      ctx.setSignIn({
        status: "mfa_required",
        memberId: found.id,
        expiresAt: ctx.now() + CHALLENGE_LASTS_MS,
      });
      return toSession(ctx.currentSignIn());
    },

    async verify({ method, code }) {
      await ctx.delay();
      ctx.failIfAsked();
      const state = ctx.currentSignIn();
      if (state.status !== "mfa_required") {
        throw new ServiceError("unauthenticated", "This sign-in took too long. Start again.");
      }
      const parsed = secondFactorSchema[method].safeParse(code);
      const expected = method === "authenticator" ? CODE : RECOVERY_CODE;
      const found = member(state.memberId)!;
      if (parsed.data !== expected) {
        failures++;
        record("Console second factor failed", found.name, "denied");
        ctx.emit(["audit"]);
        if (failures >= MAX_ATTEMPTS) {
          failures = 0;
          ctx.setSignIn({ status: "signed_out", reason: "too_many_codes" });
          throw new ServiceError("unauthenticated", "Too many wrong codes. Sign in again.");
        }
        throw new ServiceError("validation", "This code is not correct, or it was already used.");
      }
      failures = 0;
      ctx.actAs(found.id);
      found.lastActiveAt = ctx.db.nowIso();
      record("Signed in to the console", found.name, "success");
      ctx.emit(["audit", "team"]);
      return toSession(ctx.currentSignIn());
    },

    async signOut() {
      // Never fails: leaving has to be possible even when nothing else works.
      await ctx.delay();
      const state = ctx.currentSignIn();
      if (state.status === "signed_in") {
        record("Signed out of the console", ctx.db.memberName(state.memberId), "success");
        ctx.emit(["audit"]);
      }
      ctx.setSignIn({ status: "signed_out", reason: state.status === "signed_in" ? "signed_out" : undefined });
    },

    async requestPasswordReset(input) {
      await ctx.delay();
      ctx.failIfAsked();
      const parsed = resetSchema.safeParse(input);
      if (!parsed.success) throw new ServiceError("validation", Object.values(fieldErrors(parsed.error))[0]);
    },
  };
}
