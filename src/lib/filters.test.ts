import { describe, expect, it } from "vitest";
import { changeQuery, parseList } from "./filters";
import { rangeSince } from "./time-range";

const SIZES = ["small", "medium", "large"] as const;

describe("filters in an address", () => {
  it("keep known values only, in their usual order", () => {
    expect(parseList("large,small", SIZES)).toEqual(["small", "large"]);
    expect(parseList("huge,<script>,medium,medium", SIZES)).toEqual(["medium"]);
    expect(parseList(null, SIZES)).toEqual([]);
  });

  it("change one at a time, and disappear when empty", () => {
    const query = changeQuery("?q=shop&size=small", { size: ["small", "large"] });
    expect(query).toBe("?q=shop&size=small,large");
    expect(changeQuery(query, { size: [], q: "  " })).toBe("");
    expect(changeQuery("", { q: "a&b=c #1" })).toBe("?q=a%26b%3Dc+%231");
  });
});

it("a link to an older record chooses a time range that includes it", () => {
  const now = Date.parse("2026-01-31T00:00:00Z");
  expect(rangeSince("2026-01-30T00:00:00Z", now)).toEqual({ preset: "7d" });
  expect(rangeSince("2026-01-10T00:00:00Z", now)).toEqual({ preset: "30d" });
});
