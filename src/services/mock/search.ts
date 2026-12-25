import { incidentStatusLabel, monitoringStatusLabel, sessionStatusLabel } from "@/domain/labels";
import type { AccountRef } from "@/domain/types";
import type { SearchHit, SearchKind, SecurityCenterService } from "../contracts";
import { matchesSearch, type MockContext } from "./context";

const HITS_PER_KIND = 4;

/** The console's own service: whether it responds, and search across all records. */
export function createPlatformApi(ctx: MockContext): SecurityCenterService["platform"] {
  return {
    health: () => ctx.read(() => ({ checkedAt: new Date(ctx.now()).toISOString() })),

    search: ({ scope, text }) =>
      ctx.read(() => {
        const { db } = ctx;
        const visible = ctx.inScope(scope);
        if (!text.trim()) return [];

        /** Filters one kind of record by scope and text, then describes the matches. */
        const find = <T extends { id: string }>(
          kind: SearchKind,
          records: T[],
          applicationOf: (record: T) => string,
          fields: (record: T) => (string | undefined)[],
          describe: (record: T) => Pick<SearchHit, "title" | "detail">,
        ) => {
          const matches = records.filter((r) => visible(applicationOf(r)) && matchesSearch(text, fields(r)));
          return {
            kind,
            total: matches.length,
            hits: matches
              .slice(0, HITS_PER_KIND)
              .map((r) => ({ kind, id: r.id, applicationId: applicationOf(r), ...describe(r) })),
          };
        };

        // Accounts live in the applications. The console knows those that appear in its records.
        const accounts = new Map<string, AccountRef & { applicationId: string }>();
        for (const { account, applicationId } of [...db.sessions, ...db.events]) {
          if (account) accounts.set(account.id, { ...account, applicationId });
        }

        return [
          find(
            "application",
            db.applications,
            (a) => a.id,
            (a) => [a.id, a.name, a.type, a.technology],
            (a) => ({ title: a.name, detail: `${a.type}, ${monitoringStatusLabel[a.monitoringStatus].toLowerCase()}` }),
          ),
          find(
            "incident",
            db.incidents.toSorted((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt)),
            (i) => i.applicationId,
            (i) => [i.id, i.title, ...i.affected.flatMap((r) => [r.label, r.reference])],
            (i) => ({ title: i.title, detail: `${i.id}, ${incidentStatusLabel[i.status].toLowerCase()}` }),
          ),
          find(
            "account",
            [...accounts.values()],
            (a) => a.applicationId,
            (a) => [a.id, a.label, a.role],
            (a) => ({ title: a.label, detail: `${a.role}, ${a.id}` }),
          ),
          find(
            "session",
            db.sessions,
            (s) => s.applicationId,
            (s) => [s.id, s.account.id, s.account.label, s.sourceIp],
            (s) => ({ title: s.id, detail: `${s.account.label}, ${sessionStatusLabel[s.status].toLowerCase()}` }),
          ),
          find(
            "event",
            db.events,
            (e) => e.applicationId,
            (e) => [e.id, e.title, e.sourceIp, e.sessionId, e.account?.id, e.account?.label],
            (e) => ({ title: e.title, detail: e.sourceIp ? `${e.id}, from ${e.sourceIp}` : e.id }),
          ),
        ].filter((group) => group.total > 0);
      }),
  };
}
