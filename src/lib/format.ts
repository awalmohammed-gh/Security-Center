/**
 * Date and number formatting. These read the viewer's time zone, so only call
 * them for client-loaded data, never in markup that is pre-rendered.
 */

const LOCALE = "en-GB";

const dateTime = new Intl.DateTimeFormat(LOCALE, {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});
const full = new Intl.DateTimeFormat(LOCALE, {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
  timeZoneName: "short",
});
const date = new Intl.DateTimeFormat(LOCALE, { day: "2-digit", month: "short", year: "numeric" });
const dayMonth = new Intl.DateTimeFormat(LOCALE, { day: "2-digit", month: "short" });
const time = new Intl.DateTimeFormat(LOCALE, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const number = new Intl.NumberFormat("en-US");
// Always numeric: "yesterday" is a calendar day, and 30 hours ago may be the day before that.
const relative = new Intl.RelativeTimeFormat("en", { numeric: "always", style: "short" });

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso)).replace(",", "");
export const formatFullDateTime = (iso: string) => full.format(new Date(iso));
export const formatDate = (iso: string) => date.format(new Date(iso));
export const formatDayMonth = (iso: string) => dayMonth.format(new Date(iso));
export const formatTime = (iso: string) => time.format(new Date(iso));
export const formatNumber = (n: number) => number.format(n);

/** How long ago something happened, for example "3 hr. ago". */
export function formatRelative(iso: string, now: number): string {
  const seconds = (Date.parse(iso) - now) / 1000;
  // The shared clock can lag a few seconds behind an event that just arrived.
  if (Math.abs(seconds) < 45) return "just now";
  // Compare after rounding, or 59.9 minutes would read "60 min. ago".
  const minutes = Math.round(seconds / 60);
  if (Math.abs(minutes) < 60) return relative.format(minutes, "minute");
  const hours = Math.round(seconds / 3600);
  if (Math.abs(hours) < 24) return relative.format(hours, "hour");
  return relative.format(Math.round(seconds / 86_400), "day");
}

/** For example "1 hour 30 minutes". */
export function formatDuration(minutes: number): string {
  const parts: [amount: number, unit: string][] = [
    [Math.floor(minutes / 1440), "day"],
    [Math.floor((minutes % 1440) / 60), "hour"],
    [Math.round(minutes % 60), "minute"],
  ];
  const text = parts
    .filter(([amount]) => amount > 0)
    .map(([amount, unit]) => `${amount} ${unit}${amount === 1 ? "" : "s"}`)
    .join(" ");
  return text || "less than a minute";
}

/** What is left of a time limit, for example "14 hours 52 minutes left". */
export function formatTimeLeft(iso: string, now: number): string {
  const minutes = Math.ceil((Date.parse(iso) - now) / 60_000);
  if (minutes <= 0) return "Time limit reached";
  return minutes === 1 ? "Less than a minute left" : `${formatDuration(minutes)} left`;
}

/** Null when there is no meaningful baseline to compare with. */
export function percentChange(current: number, previous: number | null): number | null {
  if (!previous) return null;
  return Math.round(((current - previous) / previous) * 100);
}
