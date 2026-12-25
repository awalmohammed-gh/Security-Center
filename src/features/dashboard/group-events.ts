import type { SecurityEvent } from "@/domain/types";

export interface EventGroup {
  latest: SecurityEvent;
  count: number;
}

/** Events that differ in one of these are worth a line of their own. */
const signature = ({ type, applicationId, severity, outcome, sourceIp, account }: SecurityEvent) =>
  JSON.stringify([type, applicationId, severity, outcome, sourceIp, account?.id]);

/**
 * Joins events that repeat directly after each other, newest first. Without it,
 * a single password-guessing attempt would push everything else off the list.
 */
export function groupRepeats(events: SecurityEvent[]): EventGroup[] {
  const groups: EventGroup[] = [];
  for (const event of events) {
    const last = groups.at(-1);
    if (last && signature(last.latest) === signature(event)) last.count++;
    else groups.push({ latest: event, count: 1 });
  }
  return groups;
}
