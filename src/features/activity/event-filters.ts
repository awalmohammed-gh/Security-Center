import type { Route } from "next";
import { EVENT_CATEGORIES, EVENT_OUTCOMES, EVENT_SEVERITIES } from "@/domain/types";
import { changeQuery, parseList } from "@/lib/filters";

/** The names of the filters in the address of Live Activity. */
export interface ActivityLinkFilters {
  ip?: string;
  /** An account or session id. */
  subject?: string;
  rule?: string;
  incident?: string;
}

export const activityHref = (filters: ActivityLinkFilters) => `/activity${changeQuery("", { ...filters })}` as Route;

const text = (value: string | null) => value?.trim() || undefined;

/** Reads the filters from the address. Anything can be typed there, so unknown values are dropped. */
export const readEventFilters = (params: Pick<URLSearchParams, "get">) => ({
  search: text(params.get("q")),
  categories: parseList(params.get("category"), EVENT_CATEGORIES),
  severities: parseList(params.get("severity"), EVENT_SEVERITIES),
  outcomes: parseList(params.get("outcome"), EVENT_OUTCOMES),
  sourceIp: text(params.get("ip")),
  subject: text(params.get("subject")),
  ruleId: text(params.get("rule")),
  incidentId: text(params.get("incident")),
});
export type EventFilters = ReturnType<typeof readEventFilters>;

/** Removes every filter from the address. */
export const NO_EVENT_FILTERS = {
  q: undefined,
  category: undefined,
  severity: undefined,
  outcome: undefined,
  ip: undefined,
  subject: undefined,
  rule: undefined,
  incident: undefined,
};
