import { describe, expect, it } from "vitest";
import { cn } from "./cn";
import { formatDuration, formatRelative, formatTimeLeft, percentChange } from "./format";
import { PRESETS, bucketSize, parseCustomRange, resolveTimeRange, toLocalInput } from "./time-range";

const NOW = Date.UTC(2026, 3, 12, 14, 22);
const ago = (seconds: number) => new Date(NOW - seconds * 1000).toISOString();

describe("time ranges", () => {
  it.each(PRESETS)("$label becomes a window that ends now, in 30 bars or fewer", ({ id, ms }) => {
    const window = resolveTimeRange({ preset: id }, NOW);
    expect(Date.parse(window.to) - Date.parse(window.from)).toBe(ms);
    expect(Math.ceil(ms / bucketSize(window))).toBeLessThanOrEqual(30);
  });

  it("keeps custom ranges as they are, however long", () => {
    const range = { preset: "custom", from: "2024-01-01T00:00:00.000Z", to: "2026-01-01T00:00:00.000Z" } as const;
    const window = resolveTimeRange(range, NOW);
    expect(window).toEqual({ from: range.from, to: range.to });
    expect((Date.parse(window.to) - Date.parse(window.from)) / bucketSize(window)).toBeLessThanOrEqual(31);
  });
});

describe("custom ranges", () => {
  it("survive a round trip through the form fields", () => {
    const from = "2026-04-10T08:30:00.000Z";
    const to = "2026-04-11T09:45:00.000Z";
    expect(parseCustomRange(toLocalInput(from), toLocalInput(to), NOW)).toEqual({
      range: { preset: "custom", from, to },
    });
  });

  it("explain what is wrong", () => {
    const [monday, tuesday] = ["2026-04-06T10:00", "2026-04-07T10:00"];
    expect(parseCustomRange("", "", NOW)).toEqual({ errors: { from: "Choose a start.", to: "Choose an end." } });
    expect(parseCustomRange(tuesday, monday, NOW)).toEqual({ errors: { to: "The end must be after the start." } });
    expect(parseCustomRange("2027-01-01T10:00", "2027-01-02T10:00", NOW)).toEqual({
      errors: { from: "The start must be in the past." },
    });
  });
});

describe("formatting", () => {
  it("describes how long ago something happened", () => {
    expect(formatRelative(ago(5), NOW)).toBe("just now");
    expect(formatRelative(ago(120), NOW)).toBe("2 min. ago");
    expect(formatRelative(ago(3 * 3600), NOW)).toBe("3 hr. ago");
    expect(formatRelative(ago(30 * 3600), NOW)).toBe("1 day ago");
    expect(formatRelative(ago(-10), NOW)).toBe("just now");
  });

  it("never rounds up into the next unit", () => {
    expect(formatRelative(ago(59 * 60 + 50), NOW)).toBe("1 hr. ago");
    expect(formatRelative(ago(23 * 3600 + 50 * 60), NOW)).toBe("1 day ago");
  });

  it("names durations", () => {
    expect([1, 45, 60, 90, 1440, 2160, 10_080].map(formatDuration)).toEqual([
      "1 minute",
      "45 minutes",
      "1 hour",
      "1 hour 30 minutes",
      "1 day",
      "1 day 12 hours",
      "7 days",
    ]);
  });

  it("counts down a time limit without ever going negative", () => {
    expect(formatTimeLeft(ago(-15 * 3600), NOW)).toBe("15 hours left");
    expect(formatTimeLeft(ago(-90 * 60), NOW)).toBe("1 hour 30 minutes left");
    expect(formatTimeLeft(ago(-20), NOW)).toBe("Less than a minute left");
    expect(formatTimeLeft(ago(5), NOW)).toBe("Time limit reached");
  });

  it("gives no percentage without a baseline", () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(5, 0)).toBeNull();
    expect(percentChange(5, null)).toBeNull();
  });
});

describe("cn", () => {
  it("keeps a custom text size next to a text colour, and lets the last size win", () => {
    expect(cn("text-data", "text-muted")).toBe("text-data text-muted");
    expect(cn("text-data", "text-body")).toBe("text-body");
  });
});
