import type { DateWindow } from "@/services/contracts";

export type TimeRangePreset = "1h" | "24h" | "7d" | "30d";
export type TimeRange = { preset: TimeRangePreset } | { preset: "custom"; from: string; to: string };

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const PRESETS: { id: TimeRangePreset; label: string; ms: number }[] = [
  { id: "1h", label: "Last hour", ms: HOUR },
  { id: "24h", label: "Last 24 hours", ms: DAY },
  { id: "7d", label: "Last 7 days", ms: 7 * DAY },
  { id: "30d", label: "Last 30 days", ms: 30 * DAY },
];

/** Turns a selection into concrete instants. Call it when fetching, not when rendering. */
export function resolveTimeRange(range: TimeRange, now = Date.now()): DateWindow {
  if (range.preset === "custom") return { from: range.from, to: range.to };
  const ms = PRESETS.find((p) => p.id === range.preset)!.ms;
  return { from: new Date(now - ms).toISOString(), to: new Date(now).toISOString() };
}

/** The shortest preset, a week or more, that still shows something that happened then. */
export function rangeSince(iso: string, now = Date.now()): TimeRange {
  return { preset: now - Date.parse(iso) < 6 * DAY ? "7d" : "30d" };
}

const BUCKET_STEPS = [
  5 * MINUTE,
  15 * MINUTE,
  30 * MINUTE,
  HOUR,
  2 * HOUR,
  6 * HOUR,
  12 * HOUR,
  DAY,
  2 * DAY,
  7 * DAY,
];

/** Picks a round bucket size that yields at most about 30 bars. */
export function bucketSize(window: DateWindow): number {
  const span = Date.parse(window.to) - Date.parse(window.from);
  return BUCKET_STEPS.find((step) => span / step <= 30) ?? Math.ceil(span / 30 / DAY) * DAY;
}

/** An instant as the local date and time that a `datetime-local` field expects. */
export function toLocalInput(iso: string): string {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * MINUTE).toISOString().slice(0, 16);
}

/** Checks two `datetime-local` values and turns them into a range. */
export function parseCustomRange(
  from: string,
  to: string,
  now = Date.now(),
): { range: TimeRange } | { errors: { from?: string; to?: string } } {
  const [start, end] = [new Date(from).getTime(), new Date(to).getTime()];
  const errors: { from?: string; to?: string } = {};
  if (Number.isNaN(start)) errors.from = "Choose a start.";
  else if (start >= now) errors.from = "The start must be in the past.";
  if (Number.isNaN(end)) errors.to = "Choose an end.";
  else if (end <= start) errors.to = "The end must be after the start.";
  if (errors.from || errors.to) return { errors };
  return { range: { preset: "custom", from: new Date(start).toISOString(), to: new Date(end).toISOString() } };
}
