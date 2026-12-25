import type { SecurityEvent } from "@/domain/types";

export interface EventTemplate
  extends Pick<SecurityEvent, "type" | "summary" | "severity" | "outcome" | "series" | "request"> {
  weight: number;
  /** Which kind of account the event refers to, if any. */
  subject?: "any" | "privileged";
  withIp?: boolean;
  metadata?: Record<string, string>;
}

/**
 * Everyday background activity. Most of it is benign, and none of it is an
 * incident by itself. An application only gets the types it reports.
 */
export const BACKGROUND_TEMPLATES: EventTemplate[] = [
  {
    type: "auth.login_succeeded",
    weight: 34,
    summary: "The account signed in with valid credentials.",
    severity: "info",
    outcome: "allowed",
    subject: "any",
    withIp: true,
    request: { method: "POST", endpoint: "/api/auth/login", status: 200 },
  },
  {
    type: "auth.login_failed",
    weight: 16,
    summary: "The password did not match. A single failure is usually a typing mistake.",
    severity: "low",
    outcome: "failed",
    series: "auth_failure",
    subject: "any",
    withIp: true,
    request: { method: "POST", endpoint: "/api/auth/login", status: 401 },
  },
  {
    type: "authz.denied",
    weight: 7,
    summary: "The account requested a resource its role does not allow.",
    severity: "low",
    outcome: "denied",
    series: "authz_denied",
    subject: "any",
    withIp: true,
    request: { method: "GET", endpoint: "/api/admin/settings", status: 403 },
  },
  {
    type: "session.expired",
    weight: 13,
    summary: "The session reached its inactivity limit and ended normally.",
    severity: "info",
    outcome: "completed",
    subject: "any",
  },
  {
    type: "api.input_rejected",
    weight: 5,
    summary: "Input validation refused the request. The payload was not stored.",
    severity: "low",
    outcome: "rejected",
    series: "suspicious_request",
    withIp: true,
    request: { method: "GET", endpoint: "/api/search", status: 400 },
    metadata: { "Validation rule": "unexpected-operator", "Payload preview": "Withheld" },
  },
  {
    type: "api.rate_limited",
    weight: 3,
    summary: "The source went over the request limit, and the provider slowed it down.",
    severity: "low",
    outcome: "rate_limited",
    series: "confirmed_response",
    withIp: true,
    request: { method: "GET", endpoint: "/api/products", status: 429 },
    metadata: { "Confirmed by": "Protection provider" },
  },
  {
    type: "firewall.challenged",
    weight: 2.4,
    summary: "The provider asked the client to complete a challenge.",
    severity: "low",
    outcome: "challenged",
    series: "confirmed_response",
    withIp: true,
    metadata: { "Confirmed by": "Protection provider" },
  },
  {
    type: "file.upload_rejected",
    weight: 2,
    summary: "The declared file type did not match the content.",
    severity: "low",
    outcome: "rejected",
    series: "suspicious_request",
    subject: "any",
    withIp: true,
    request: { method: "POST", endpoint: "/api/media/upload", status: 422 },
    metadata: { "Declared type": "image/png", "Detected type": "application/octet-stream" },
  },
  {
    type: "admin.settings_changed",
    weight: 1.6,
    summary: "An administrator changed a configuration value.",
    severity: "info",
    outcome: "completed",
    subject: "privileged",
    withIp: true,
    metadata: { Section: "General settings" },
  },
  {
    type: "payment.payout_updated",
    weight: 0.8,
    summary: "A vendor changed payout details and passed the verification step.",
    severity: "info",
    outcome: "completed",
    subject: "any",
    withIp: true,
    metadata: { Verification: "Passed", "Account details": "Withheld" },
  },
];
