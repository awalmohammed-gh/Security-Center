import { queryOptions, useMutation, useQuery, type Query, type QueryKey } from "@tanstack/react-query";
import { can, responseAuthority, type Permission } from "@/domain/permissions";
import type { ApplicationScope, ISODate } from "@/domain/types";
import { resolveTimeRange, type TimeRange } from "@/lib/time-range";
import { getServices } from "@/services";
import type { AuditQuery, EventFilter, EventQuery, IncidentQuery, SecurityCenterService, Topic } from "@/services/contracts";
import { useWorkspace } from "@/state/workspace";

/** Describes one read: how to name it, what it depends on, and how to load it. */
const read = <T>(queryKey: QueryKey, topics: Topic[], load: (service: SecurityCenterService) => Promise<T>) =>
  queryOptions({ queryKey, queryFn: () => load(getServices().service), meta: { topics } });

/**
 * Like `read`, but filters and pages keep the previous data on screen while the
 * next loads. Not when the application changes: the data of one application
 * must never appear under the name of another.
 */
const readSteadily = <T>(
  scope: ApplicationScope,
  queryKey: QueryKey,
  topics: Topic[],
  load: (service: SecurityCenterService) => Promise<T>,
) => ({
  ...read([scope, ...queryKey], topics, load),
  meta: { topics, scope },
  placeholderData: (previous: T | undefined, query?: Pick<Query, "meta">) =>
    query?.meta?.scope === scope ? previous : undefined,
});

type InRange<Q> = Omit<Q, "window"> & { range?: TimeRange };

type AsOf = { asOf?: ISODate };

/** Turns an event filter into a request. `asOf` shows the list as it was then. */
const eventWindow = (range: TimeRange | undefined, asOf: ISODate | undefined) => ({
  window: range && resolveTimeRange(range, asOf ? Date.parse(asOf) : undefined),
  receivedUntil: asOf,
});

/**
 * Every read the console makes. Use as `useQuery(queries.incident(id))`.
 *
 * Time ranges stay relative in the key ("last 24 hours") and become exact
 * instants when the query runs, so refreshing always moves the window to now.
 */
export const queries = {
  signIn: () => read(["sign-in"], ["auth", "team"], (s) => s.auth.session()),
  health: () => ({ ...read(["health"], ["auth"], (s) => s.platform.health()), refetchInterval: 60_000 }),
  search: (scope: ApplicationScope, text: string) => ({
    ...readSteadily(scope, ["search", text], ["incidents", "sessions", "events", "applications"], (s) =>
      s.platform.search({ scope, text }),
    ),
    enabled: text.length > 1,
  }),

  applications: () => read(["applications"], ["applications"], (s) => s.applications.list()),
  application: (id: string) => read(["application", id], ["applications"], (s) => s.applications.get(id)),
  integrations: (scope: ApplicationScope) =>
    read(["integrations", scope], ["applications"], (s) => s.applications.integrations(scope)),

  events: ({ range, asOf, ...query }: InRange<EventQuery> & AsOf) =>
    readSteadily(query.scope, ["events", range, asOf, query], ["events"], (s) =>
      s.events.list({ ...query, ...eventWindow(range, asOf) }),
    ),
  eventSummary: ({ range, asOf, ...filter }: InRange<EventFilter> & AsOf) =>
    readSteadily(filter.scope, ["event-summary", range, asOf, filter], ["events"], (s) =>
      s.events.summary({ ...filter, ...eventWindow(range, asOf) }),
    ),
  relatedEvents: (of: "event" | "incident", id: string, limit = 5) =>
    read(["related-events", of, id, limit], ["events", "incidents"], (s) => s.events.related({ of, id, limit })),
  event: (id: string) => read(["event", id], ["events"], (s) => s.events.get(id)),

  overview: (scope: ApplicationScope, range: TimeRange) =>
    readSteadily(
      scope,
      ["overview", range],
      ["applications", "events", "incidents", "sessions", "actions"],
      (s) => s.analytics.overview(scope, resolveTimeRange(range)),
    ),
  activity: (scope: ApplicationScope, range: TimeRange) =>
    readSteadily(scope, ["activity", range], ["events"], (s) =>
      s.analytics.activity(scope, resolveTimeRange(range)),
    ),

  incidents: ({ range, ...query }: InRange<IncidentQuery>) =>
    readSteadily(query.scope, ["incidents", range, query], ["incidents"], (s) =>
      s.incidents.list({ ...query, window: range && resolveTimeRange(range) }),
    ),
  incident: (id: string) => read(["incident", id], ["incidents"], (s) => s.incidents.get(id)),

  sessions: (scope: ApplicationScope) => read(["sessions", scope], ["sessions"], (s) => s.sessions.list(scope)),
  session: (id: string) => read(["session", id], ["sessions"], (s) => s.sessions.get(id)),
  networkSources: (scope: ApplicationScope) =>
    read(["network-sources", scope], ["network", "incidents"], (s) => s.network.sources(scope)),
  restrictions: (scope: ApplicationScope) =>
    read(["restrictions", scope], ["network"], (s) => s.network.restrictions(scope)),

  rules: (scope: ApplicationScope) => read(["rules", scope], ["rules"], (s) => s.rules.list(scope)),
  actions: (scope: ApplicationScope) => read(["actions", scope], ["actions"], (s) => s.actions.list(scope)),
  action: (id: string) => read(["action", id], ["actions"], (s) => s.actions.get(id)),
  audit: ({ range, ...query }: InRange<AuditQuery>) =>
    readSteadily(query.scope, ["audit", range, query], ["audit"], (s) =>
      s.audit.list({ ...query, window: range && resolveTimeRange(range) }),
    ),

  notifications: () => read(["notifications"], ["notifications"], (s) => s.notifications.list()),
  team: () => read(["team"], ["team"], (s) => s.team.list()),
};

/** Runs a change. The service announces what it touched, so views reload by themselves. */
export const useServiceMutation = <Input, Result>(
  run: (service: SecurityCenterService, input: Input) => Promise<Result>,
) => useMutation({ mutationFn: (input: Input) => run(getServices().service, input) });

/**
 * The scope and time range in use. Falls back to "all" when the chosen
 * application is not one the current member may access.
 */
export function useScope() {
  const { scope, setScope, timeRange, setTimeRange } = useWorkspace();
  const { data: applications } = useQuery(queries.applications());
  const application = applications?.find((a) => a.id === scope);
  const accessible = scope === "all" || !applications || application !== undefined;
  return { scope: accessible ? scope : "all", application, setScope, timeRange, setTimeRange };
}

/** What the signed-in member may do. Everything is refused until the member is known. */
export function usePermissions() {
  const { data: signIn } = useQuery(queries.signIn());
  const member = signIn?.status === "signed_in" ? signIn.member : undefined;
  return {
    member,
    can: (permission: Permission, applicationId?: string) =>
      member !== undefined && can(member, permission, applicationId),
    authority: (applicationId: string) => (member ? responseAuthority(member, applicationId) : "none"),
  };
}
