import { can, hasApplicationAccess, type Permission } from "@/domain/permissions";
import type { ApplicationScope, AuditRecord, TeamMember } from "@/domain/types";
import type { DateWindow, DemoFault, Page, PageRequest, SignedOutReason, Topic } from "../contracts";
import { ServiceError } from "../errors";
import { DemoDatabase, type DemoSnapshot } from "./database";

export interface SnapshotStorage {
  load(): DemoSnapshot | undefined;
  save(snapshot: DemoSnapshot): void;
  clear(): void;
}

/** What the demo remembers about the sign-in. Never a password, a code or a token. */
export type SignInState =
  | { status: "signed_out"; reason?: SignedOutReason }
  | { status: "mfa_required"; memberId: string; expiresAt: number }
  | { status: "signed_in"; memberId: string; signedInAt: number; expiresAt: number };

export interface SignInStorage {
  load(): SignInState | undefined;
  save(state: SignInState): void;
}

export const SIGN_IN_LASTS_MS = 8 * 60 * 60 * 1000;

export interface MockOptions {
  now?: () => number;
  /** Shortest and longest simulated response time, in milliseconds. */
  latency?: [min: number, max: number];
  /** Delay before an action is processing, then before its result is known. */
  actionDelays?: [processing: number, result: number];
  storage?: SnapshotStorage;
  signInStorage?: SignInStorage;
  /** Starts with this member signed in. For tests. */
  signedInAs?: string;
}

/**
 * Shared plumbing for the mock service modules: latency, faults, permission
 * checks, change notifications and saving. It plays the part of the server.
 */
export class MockContext {
  db: DemoDatabase;
  fault: DemoFault = "none";
  failNext = false;

  private listeners = new Set<(topics: Topic[]) => void>();
  private signIn: SignInState = { status: "signed_out" };
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private saveTimer?: ReturnType<typeof setTimeout>;

  constructor(private readonly options: MockOptions = {}) {
    this.db = new DemoDatabase({ now: options.now, snapshot: options.storage?.load() });
    this.signIn = options.signInStorage?.load() ?? this.signIn;
    if (options.signedInAs) this.actAs(options.signedInAs);
  }

  /* ── Requests ─────────────────────────────────────────────────────────── */

  /** Runs a query after the simulated delay and returns a copy the caller may keep. */
  async read<T>(query: () => T): Promise<T> {
    await this.simulateRequest();
    return structuredClone(query());
  }

  /** Like `read`, then tells subscribers which kinds of records changed. */
  async write<T>(topics: Topic[], change: () => T): Promise<T> {
    await this.simulateRequest();
    const result = structuredClone(change());
    this.emit(topics);
    return result;
  }

  private async simulateRequest() {
    await this.delay();
    this.failIfAsked();
  }

  async delay() {
    const [min, max] = this.options.latency ?? [160, 420];
    if (max > 0) {
      await new Promise((resolve) => setTimeout(resolve, min + Math.random() * (max - min)));
    }
  }

  /** Throws the failure chosen in the demonstration controls. */
  failIfAsked() {
    if (this.fault === "unavailable") {
      throw new ServiceError("unavailable", "The security data service did not respond.");
    }
    if (this.fault === "rate_limited") {
      throw new ServiceError("rate_limited", "The administration API is limiting requests.", 30);
    }
    if (this.fault === "forbidden") {
      throw new ServiceError("forbidden", "Your role does not allow this request.");
    }
  }

  /* ── Identity and access ──────────────────────────────────────────────── */

  now = () => (this.options.now ?? Date.now)();

  /** The sign-in as it is right now, after time limits. */
  currentSignIn(): SignInState {
    const { signIn } = this;
    if (signIn.status !== "signed_out" && this.now() >= signIn.expiresAt) {
      this.setSignIn({
        status: "signed_out",
        reason: signIn.status === "signed_in" ? "expired" : "challenge_expired",
      });
    }
    return this.signIn;
  }

  setSignIn(state: SignInState) {
    this.signIn = state;
    this.options.signInStorage?.save(state);
    this.emit(["auth"]);
  }

  actAs(memberId: string) {
    const signedInAt = this.now();
    this.setSignIn({ status: "signed_in", memberId, signedInAt, expiresAt: signedInAt + SIGN_IN_LASTS_MS });
  }

  /** Empty when nobody is signed in. */
  get actorId(): string {
    const signIn = this.currentSignIn();
    return signIn.status === "signed_in" ? signIn.memberId : "";
  }

  actor(): TeamMember {
    const { actorId } = this;
    const member = this.db.team.find((m) => m.id === actorId);
    if (!member || member.status !== "active") {
      throw new ServiceError("unauthenticated", "Sign in to continue.");
    }
    return member;
  }

  /**
   * Returns a filter for records in scope. "all" means every application this
   * member may access, which is not always every application there is.
   */
  inScope(scope: ApplicationScope): (applicationId: string | undefined) => boolean {
    const actor = this.actor();
    if (scope !== "all") {
      if (!this.db.application(scope) || !hasApplicationAccess(actor, scope)) {
        throw new ServiceError("forbidden", "You do not have access to this application.");
      }
      return (id) => id === scope;
    }
    return (id) =>
      id === undefined ? actor.applicationScope === "all" : hasApplicationAccess(actor, id);
  }

  /** Finds one record. Records outside the member's scope look the same as missing ones. */
  find<T extends { id: string; applicationId: string }>(records: T[], id: string, what: string): T {
    // Identity first, so a visitor without a sign-in learns nothing about which ids exist.
    const actor = this.actor();
    const record = records.find((r) => r.id === id);
    if (!record || !hasApplicationAccess(actor, record.applicationId)) {
      throw new ServiceError("not_found", `This ${what} could not be found.`);
    }
    return record;
  }

  /** Returns the member when they hold the permission. Otherwise refuses. */
  authorize(permission: Permission, applicationId: string, attempted: string, target: string): TeamMember {
    const actor = this.actor();
    if (!can(actor, permission, applicationId)) {
      this.refuse(attempted, applicationId, target, "Your role does not allow this action.");
    }
    return actor;
  }

  /** Records the refused attempt in the audit log, then refuses it. */
  refuse(attempted: string, applicationId: string | undefined, target: string, message: string): never {
    this.audit({ action: `${attempted} refused`, applicationId, target, result: "denied" });
    this.emit(["audit"]);
    throw new ServiceError("forbidden", message);
  }

  audit(record: Omit<AuditRecord, "id" | "at" | "actor" | "actorType"> & Partial<AuditRecord>) {
    this.db.audit.unshift({
      id: this.db.nextId("aud"),
      at: this.db.nowIso(),
      actor: this.db.memberName(this.actorId),
      actorType: "administrator",
      ...record,
    });
  }

  /* ── Changes and time ─────────────────────────────────────────────────── */

  subscribe(listener: (topics: Topic[]) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(topics: Topic[]) {
    this.listeners.forEach((listener) => listener(topics));
    const { storage } = this.options;
    if (!storage) return;
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => storage.save(this.db.toSnapshot()), 250);
  }

  /** Schedules work that `reset` can cancel. */
  later(step: "processing" | "result", work: () => void) {
    const [processing, result] = this.options.actionDelays ?? [900, 1800];
    const timer = setTimeout(
      () => {
        this.timers.delete(timer);
        work();
      },
      step === "processing" ? processing : result,
    );
    this.timers.add(timer);
  }

  reset() {
    this.timers.forEach(clearTimeout);
    this.timers.clear();
    clearTimeout(this.saveTimer);
    this.options.storage?.clear();
    this.fault = "none";
    this.failNext = false;
    this.db = new DemoDatabase({ now: this.options.now });
  }
}

/* ── Query helpers ──────────────────────────────────────────────────────── */

export const inWindow = (iso: string, window?: DateWindow) =>
  !window || (iso >= window.from && iso <= window.to);

export function matchesSearch(search: string | undefined, fields: (string | undefined)[]): boolean {
  const needle = search?.trim().toLowerCase();
  return !needle || fields.some((field) => field?.toLowerCase().includes(needle));
}

/** An empty or missing filter means "no restriction". */
export const oneOf = <T>(allowed: T[] | undefined, value: T) => !allowed?.length || allowed.includes(value);

export function paginate<T, K extends string>(
  items: T[],
  request: PageRequest<K>,
  sortValue: (item: T, key: K) => string | number,
): Page<T> {
  const { page, pageSize, sort } = request;
  let ordered = items;
  if (sort) {
    const direction = sort.direction === "asc" ? 1 : -1;
    ordered = [...items].sort((a, b) => {
      const x = sortValue(a, sort.key);
      const y = sortValue(b, sort.key);
      return x < y ? -direction : x > y ? direction : 0;
    });
  }
  // Filtering can leave the requested page past the end, so clamp it.
  const lastPage = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, page), lastPage);
  return {
    items: ordered.slice((current - 1) * pageSize, current * pageSize),
    total: items.length,
    page: current,
    pageSize,
  };
}
