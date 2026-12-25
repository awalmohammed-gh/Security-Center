import { vi } from "vitest";
import { SIGNALS } from "@/domain/signals";
import type { DetectionRule, SecurityEvent } from "@/domain/types";
import type { MockOptions } from "./context";
import { createMockServices } from ".";

export const NOW = Date.UTC(2026, 3, 12, 14, 22);
export const MINUTE = 60_000;

/** A fresh demo at a fixed moment, signed in as the owner, without the simulated network delay. */
export function setup(options: MockOptions = {}) {
  vi.useFakeTimers({ now: NOW });
  return createMockServices({ latency: [0, 0], signedInAs: "mem_owner", ...options });
}

/** Lets every response action under way reach its result. */
export const settle = () => vi.advanceTimersByTimeAsync(5_000);

export const lastDays = (days: number) => ({
  from: new Date(Date.now() - days * 1440 * MINUTE).toISOString(),
  to: new Date(Date.now()).toISOString(),
});

export const allEvents = { page: 1, pageSize: 100_000 };

/** Whether these events really meet the condition of the rule that is said to have fired. */
export function meetsCondition({ condition }: DetectionRule, events: SecurityEvent[]): boolean {
  const { signal, threshold, windowMinutes } = condition;
  const times = events
    .filter((e) => SIGNALS[signal].eventTypes.includes(e.type))
    .map((e) => Date.parse(e.occurredAt))
    .sort((a, b) => a - b);
  return times.some((t, i) => i >= threshold - 1 && t - times[i - threshold + 1] <= windowMinutes * MINUTE);
}
