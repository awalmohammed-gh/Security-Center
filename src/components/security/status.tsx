import {
  actionStatusLabel,
  capabilityStateLabel,
  incidentStatusLabel,
  integrationStatusLabel,
  monitoringStatusLabel,
  sessionStatusLabel,
} from "@/domain/labels";
import type {
  ActionStatus,
  CapabilityState,
  IncidentStatus,
  IntegrationStatus,
  MonitoringStatus,
  SessionStatus,
} from "@/domain/types";
import { cn } from "@/lib/cn";

/**
 * One shape language for every status:
 *
 *   dashed ring   waiting for a person
 *   ring          observed or requested, nothing confirmed
 *   half ring     under way
 *   solid         confirmed: a tick for success, a cross for failure
 *   ring + dash   over, no longer applies
 *
 * Hollow never means done. The shape carries the meaning, the colour repeats it.
 */
export type StatusShape = "waiting" | "open" | "underway" | "done" | "failed" | "over";

const SHAPES: Record<StatusShape, React.ReactNode> = {
  waiting: <circle cx="7" cy="7" r="5" strokeDasharray="2.4 2.84" />,
  open: <circle cx="7" cy="7" r="5" />,
  underway: (
    <>
      <circle cx="7" cy="7" r="5" />
      <path d="M7 2a5 5 0 0 1 0 10Z" fill="currentColor" stroke="none" />
    </>
  ),
  done: (
    <>
      <circle cx="7" cy="7" r="5.9" fill="currentColor" stroke="none" />
      <path d="m4.6 7.2 1.7 1.7 3.2-3.6" className="stroke-surface" />
    </>
  ),
  failed: (
    <>
      <circle cx="7" cy="7" r="5.9" fill="currentColor" stroke="none" />
      <path d="m5 5 4 4m0-4L5 9" className="stroke-surface" />
    </>
  ),
  over: (
    <>
      <circle cx="7" cy="7" r="5" />
      <path d="M4.8 7h4.4" />
    </>
  ),
};

export function StatusGlyph({ shape, className }: { shape: StatusShape; className?: string }) {
  return (
    <svg
      viewBox="0 0 14 14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={cn("size-3.5 shrink-0", className)}
    >
      {SHAPES[shape]}
    </svg>
  );
}

type Look = [shape: StatusShape, colour: string];

const MUTED = "text-muted";
const ACCENT = "text-accent";
const OK = "text-ok";
const WARN = "text-warn";
const CRIT = "text-crit";

export const actionLook: Record<ActionStatus, Look> = {
  proposed: ["waiting", MUTED],
  awaiting_approval: ["waiting", WARN],
  approved: ["open", ACCENT],
  requested: ["open", ACCENT],
  processing: ["underway", ACCENT],
  enforced: ["done", OK],
  failed: ["failed", CRIT],
  unsupported: ["over", MUTED],
  expired: ["over", MUTED],
  reverted: ["over", MUTED],
  rejected: ["over", MUTED],
};

const incidentLook: Record<IncidentStatus, Look> = {
  open: ["open", WARN],
  investigating: ["underway", ACCENT],
  contained: ["done", ACCENT],
  resolved: ["done", OK],
  false_positive: ["over", MUTED],
};

const monitoringLook: Record<MonitoringStatus, Look> = {
  operational: ["done", OK],
  delayed: ["underway", WARN],
  degraded: ["underway", WARN],
  disconnected: ["failed", CRIT],
  not_configured: ["waiting", MUTED],
};

const integrationLook: Record<IntegrationStatus, Look> = {
  connected: ["done", OK],
  delayed: ["underway", WARN],
  invalid_format: ["underway", WARN],
  insufficient_permissions: ["underway", WARN],
  auth_failed: ["failed", CRIT],
  disconnected: ["failed", CRIT],
  not_configured: ["waiting", MUTED],
};

const sessionLook: Record<SessionStatus, Look> = {
  active: ["open", "text-secondary"],
  revocation_pending: ["underway", ACCENT],
  revoked: ["done", OK],
  expired: ["over", MUTED],
};

const capabilityLook: Record<CapabilityState, Look> = {
  verified: ["done", OK],
  configured: ["open", WARN],
  unsupported: ["over", MUTED],
};

function StatusText({ look: [shape, colour], className, children }: { look: Look; className?: string; children: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 align-top whitespace-nowrap", className)}>
      <StatusGlyph shape={shape} className={colour} />
      {children}
    </span>
  );
}

interface StatusProps<T> {
  status: T;
  className?: string;
}

export const ActionStatusText = ({ status, className }: StatusProps<ActionStatus>) => (
  <StatusText look={actionLook[status]} className={className}>
    {actionStatusLabel[status]}
  </StatusText>
);
export const IncidentStatusText = ({ status, className }: StatusProps<IncidentStatus>) => (
  <StatusText look={incidentLook[status]} className={className}>
    {incidentStatusLabel[status]}
  </StatusText>
);
export const MonitoringStatusText = ({ status, className }: StatusProps<MonitoringStatus>) => (
  <StatusText look={monitoringLook[status]} className={className}>
    {monitoringStatusLabel[status]}
  </StatusText>
);
export const IntegrationStatusText = ({ status, className }: StatusProps<IntegrationStatus>) => (
  <StatusText look={integrationLook[status]} className={className}>
    {integrationStatusLabel[status]}
  </StatusText>
);
export const SessionStatusText = ({ status, className }: StatusProps<SessionStatus>) => (
  <StatusText look={sessionLook[status]} className={className}>
    {sessionStatusLabel[status]}
  </StatusText>
);
export const CapabilityStateText = ({ status, className }: StatusProps<CapabilityState>) => (
  <StatusText look={capabilityLook[status]} className={className}>
    {capabilityStateLabel[status]}
  </StatusText>
);
