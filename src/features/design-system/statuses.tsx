import type { ReactNode } from "react";
import { Severity } from "@/components/security/severity";
import {
  ActionStatusText,
  CapabilityStateText,
  IncidentStatusText,
  IntegrationStatusText,
  MonitoringStatusText,
  SessionStatusText,
} from "@/components/security/status";
import { Panel } from "@/components/ui/panel";
import { CountBadge, Tag } from "@/components/ui/tag";
import {
  capabilityStateLabel,
  integrationStatusLabel,
  monitoringStatusLabel,
  sessionStatusLabel,
} from "@/domain/labels";
import { ACTION_STATUSES, EVENT_SEVERITIES, INCIDENT_STATUSES } from "@/domain/types";

const keys = <K extends string>(labels: Record<K, string>) => Object.keys(labels) as K[];

const GROUPS: [title: string, items: ReactNode[]][] = [
  ["Severity", EVENT_SEVERITIES.map((s) => <Severity key={s} severity={s} />)],
  ["Incident", INCIDENT_STATUSES.map((s) => <IncidentStatusText key={s} status={s} />)],
  ["Response action", ACTION_STATUSES.map((s) => <ActionStatusText key={s} status={s} />)],
  ["Session", keys(sessionStatusLabel).map((s) => <SessionStatusText key={s} status={s} />)],
  ["Monitoring", keys(monitoringStatusLabel).map((s) => <MonitoringStatusText key={s} status={s} />)],
  ["Integration", keys(integrationStatusLabel).map((s) => <IntegrationStatusText key={s} status={s} />)],
  ["Response capability", keys(capabilityStateLabel).map((s) => <CapabilityStateText key={s} status={s} />)],
  [
    "Tags and counts",
    [
      <Tag key="n">Production</Tag>,
      <Tag key="a" tone="accent">
        Assigned to you
      </Tag>,
      <Tag key="w" tone="warn">
        Unverified
      </Tag>,
      <Tag key="v" tone="analytic">
        Simulated
      </Tag>,
      <span key="c" className="flex gap-1.5">
        <CountBadge>12</CountBadge>
        <CountBadge tone="accent">3</CountBadge>
        <CountBadge tone="crit">2</CountBadge>
      </span>,
    ],
  ],
];

export function Statuses() {
  return (
    <Panel level={3} title="All states">
      <div className="grid gap-x-6 gap-y-6 sm:grid-cols-2 xl:grid-cols-4">
        {GROUPS.map(([title, items]) => (
          <div key={title}>
            <h4 className="mb-2 text-label text-muted">{title}</h4>
            <ul className="grid gap-1.5 text-data">
              {items.map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Panel>
  );
}
