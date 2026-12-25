import type { EventCategory, MonitoringCapability } from "./types";

interface EventTypeInfo {
  title: string;
  category: EventCategory;
  /** What an application must report for this event to exist. Null: raised by Rexal itself. */
  capability: MonitoringCapability | null;
}

/** Every event type the platform understands. */
export const EVENT_TYPES = {
  "auth.login_succeeded": { title: "Sign-in succeeded", category: "authentication", capability: "authentication" },
  "auth.login_failed": { title: "Authentication failed", category: "authentication", capability: "authentication" },
  "auth.new_device": { title: "Sign-in from a new device", category: "authentication", capability: "authentication" },
  "authz.denied": { title: "Authorization denied", category: "authorization", capability: "authorization" },
  "authz.role_changed": { title: "Account role changed", category: "admin_change", capability: "admin_audit" },
  "admin.settings_changed": { title: "Administrator updated settings", category: "admin_change", capability: "admin_audit" },
  "admin.account_suspended": { title: "Account suspended", category: "admin_change", capability: "admin_audit" },
  "session.expired": { title: "Session expired", category: "session", capability: "sessions" },
  "session.new_network": { title: "Session used from a new network", category: "session", capability: "sessions" },
  "session.revoked": { title: "Session revoked", category: "session", capability: "sessions" },
  "api.input_rejected": { title: "Suspicious input rejected", category: "api_abuse", capability: "api" },
  "api.unknown_endpoint": { title: "Unknown endpoint requested", category: "api_abuse", capability: "api" },
  "api.rate_exceeded": { title: "Request rate above threshold", category: "api_abuse", capability: "api" },
  "api.rate_limited": { title: "Rate limit triggered", category: "api_abuse", capability: "firewall" },
  "file.upload_rejected": { title: "Upload rejected", category: "file_security", capability: "files" },
  "payment.payout_updated": { title: "Vendor payout details updated", category: "payment", capability: "business_logic" },
  "payment.payout_refused": { title: "Payout change refused", category: "payment", capability: "business_logic" },
  "payment.commission_changed": { title: "Commission configuration changed", category: "payment", capability: "business_logic" },
  "firewall.challenged": { title: "Firewall challenge issued", category: "firewall", capability: "firewall" },
  "firewall.blocked": { title: "Request blocked by firewall", category: "firewall", capability: "firewall" },
  "firewall.action_completed": { title: "Firewall action completed", category: "firewall", capability: "firewall" },
  "integration.delivery_failed": { title: "Event delivery failed", category: "integration", capability: null },
  "integration.disconnected": { title: "Security integration disconnected", category: "integration", capability: null },
  "integration.restored": { title: "Security integration restored", category: "integration", capability: null },
} as const satisfies Record<string, EventTypeInfo>;

export type EventType = keyof typeof EVENT_TYPES;

export const eventTypeInfo = (type: EventType): EventTypeInfo => EVENT_TYPES[type];

/** Whether an application that reports `monitoring` can produce this event. */
export function reportsEvent(monitoring: readonly MonitoringCapability[], type: EventType): boolean {
  const { capability } = eventTypeInfo(type);
  return capability === null || monitoring.includes(capability);
}

export const monitoringCapabilityInfo: Record<
  MonitoringCapability,
  { label: string; description: string }
> = {
  authentication: {
    label: "Authentication events",
    description: "Successful and failed sign-ins, and sign-ins from new devices.",
  },
  authorization: {
    label: "Authorization events",
    description: "Requests the application refused because of the account's role.",
  },
  api: {
    label: "API and request events",
    description: "Rejected input, unknown endpoints and unusual request rates.",
  },
  files: {
    label: "File security events",
    description: "Uploads the application refused or quarantined.",
  },
  admin_audit: {
    label: "Administrative audit events",
    description: "Role changes, account suspensions and configuration changes.",
  },
  sessions: {
    label: "Session events",
    description: "Sessions that expired, moved to a new network or were revoked.",
  },
  firewall: {
    label: "Firewall events",
    description: "Requests a protection provider confirmed it blocked, challenged or limited.",
  },
  business_logic: {
    label: "Business logic events",
    description: "Payout and commission changes. Only for applications that have them.",
  },
};
