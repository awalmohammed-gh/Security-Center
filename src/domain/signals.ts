import { formatDuration } from "@/lib/format";
import { reportsEvent, type EventType } from "./catalog";
import type {
  Application,
  DetectionCategory,
  ExecutionMode,
  RuleCondition,
  RuleResponse,
} from "./types";

export type RuleGrouping = "source" | "account" | "session" | "application";

export interface SignalInfo {
  label: string;
  /** Used inside sentences: "10 or more failed sign-ins". */
  noun: { one: string; many: string };
  explanation: string;
  category: DetectionCategory;
  eventTypes: readonly EventType[];
  groupings: readonly RuleGrouping[];
}

export const SIGNAL_IDS = [
  "failed_login",
  "new_network",
  "access_denied",
  "privilege_change",
  "request_rate",
  "rate_limit_hit",
  "endpoint_scan",
  "input_rejected",
  "upload_rejected",
  "payout_change",
  "commission_change",
] as const;
export type SignalId = (typeof SIGNAL_IDS)[number];

/** What a rule can count. Each signal maps to event types an application reports. */
export const SIGNALS: Record<SignalId, SignalInfo> = {
  failed_login: {
    label: "Failed sign-ins",
    noun: { one: "failed sign-in", many: "failed sign-ins" },
    explanation: "Sign-in attempts the application refused. Forgotten passwords also count.",
    category: "authentication",
    eventTypes: ["auth.login_failed"],
    groupings: ["source", "account", "application"],
  },
  new_network: {
    label: "Session on a new network",
    noun: { one: "move to a new network", many: "moves to a new network" },
    explanation: "A session appearing on a network it has not used. VPN use also counts.",
    category: "authentication",
    eventTypes: ["session.new_network"],
    groupings: ["session", "account"],
  },
  access_denied: {
    label: "Access denials",
    noun: { one: "access denial", many: "access denials" },
    explanation: "Requests refused because the account's role does not allow them.",
    category: "authorization",
    eventTypes: ["authz.denied"],
    groupings: ["account", "source", "session"],
  },
  privilege_change: {
    label: "Privilege changes",
    noun: { one: "privilege change", many: "privilege changes" },
    explanation: "Role changes reported by the application's audit log.",
    category: "authorization",
    eventTypes: ["authz.role_changed"],
    groupings: ["account", "application"],
  },
  request_rate: {
    label: "High request rate",
    noun: { one: "high-rate report", many: "high-rate reports" },
    explanation: "Reports that a source went over the application's request rate.",
    category: "api_abuse",
    eventTypes: ["api.rate_exceeded"],
    groupings: ["source", "application"],
  },
  rate_limit_hit: {
    label: "Rate limit violations",
    noun: { one: "rate limit violation", many: "rate limit violations" },
    explanation: "Requests the protection provider confirmed it slowed or refused.",
    category: "api_abuse",
    eventTypes: ["api.rate_limited"],
    groupings: ["source", "application"],
  },
  endpoint_scan: {
    label: "Unknown endpoints",
    noun: { one: "unknown endpoint request", many: "unknown endpoint requests" },
    explanation: "Requests for paths that do not exist in the application.",
    category: "api_abuse",
    eventTypes: ["api.unknown_endpoint"],
    groupings: ["source", "application"],
  },
  input_rejected: {
    label: "Rejected input",
    noun: { one: "rejected input", many: "rejected inputs" },
    explanation: "Validation failures the application marked as suspicious.",
    category: "input_file",
    eventTypes: ["api.input_rejected"],
    groupings: ["source", "application"],
  },
  upload_rejected: {
    label: "Rejected uploads",
    noun: { one: "rejected upload", many: "rejected uploads" },
    explanation: "Files the application refused or quarantined.",
    category: "input_file",
    eventTypes: ["file.upload_rejected"],
    groupings: ["account", "source", "application"],
  },
  payout_change: {
    label: "Refused payout changes",
    noun: { one: "refused payout change", many: "refused payout changes" },
    explanation: "Payout changes that failed the application's verification step.",
    category: "business_logic",
    eventTypes: ["payment.payout_refused"],
    groupings: ["session", "account"],
  },
  commission_change: {
    label: "Commission changes",
    noun: { one: "commission change", many: "commission changes" },
    explanation: "Changes to marketplace commission settings.",
    category: "business_logic",
    eventTypes: ["payment.commission_changed"],
    groupings: ["account", "application"],
  },
};

export const detectionCategoryLabel: Record<DetectionCategory, string> = {
  authentication: "Authentication threats",
  authorization: "Authorization threats",
  api_abuse: "API abuse",
  input_file: "Input and file security",
  business_logic: "Business logic security",
};

export const groupingLabel: Record<RuleGrouping, string> = {
  source: "Per source address",
  account: "Per account",
  session: "Per session",
  application: "Across the application",
};

const GROUPING_PHRASE: Record<RuleGrouping, string> = {
  source: "from one source",
  account: "for one account",
  session: "in one session",
  application: "across the application",
};

export const ruleResponseLabel: Record<RuleResponse, string> = {
  record: "Record the finding",
  create_incident: "Create an incident",
  notify: "Notify administrators",
  request_review: "Request administrator review",
  rate_limit: "Rate-limit the source for a limited time",
  revoke_session: "Revoke the affected session",
  suspend_account: "Suspend the account for a limited time",
  block_ip: "Request a firewall block for a limited time",
};

export const executionModeLabel: Record<ExecutionMode, string> = {
  monitor_only: "Monitor only",
  require_approval: "Require approval",
  automatic: "Automatic",
};

export const executionModeHelp: Record<ExecutionMode, string> = {
  monitor_only: "Findings are recorded. No response is sent.",
  require_approval: "A response is proposed and waits for an authorized administrator.",
  automatic: "A narrowly scoped response is sent without waiting for anyone.",
};

/** Plain-language condition, for example "10 or more failed sign-ins from one source within 10 minutes". */
export function describeCondition({ signal, threshold, windowMinutes, groupBy }: RuleCondition): string {
  const { noun } = SIGNALS[signal];
  const group = GROUPING_PHRASE[groupBy];
  // One occurrence is enough, so the time window makes no difference.
  if (threshold === 1) return `Any ${noun.one} ${group}`;
  return `${threshold} or more ${noun.many} ${group} within ${formatDuration(windowMinutes)}`;
}

/** Whether the application reports the events this signal counts. */
export function supportsSignal(application: Pick<Application, "monitoring">, signal: SignalId): boolean {
  return SIGNALS[signal].eventTypes.some((type) => reportsEvent(application.monitoring, type));
}
