import { expect, it } from "vitest";
import type { SecurityEvent } from "@/domain/types";
import { groupRepeats } from "./group-events";

const event = (id: string, change: Partial<SecurityEvent> = {}): SecurityEvent => ({
  id,
  applicationId: "app_a",
  occurredAt: "2026-04-12T14:00:00.000Z",
  type: "auth.login_failed",
  category: "authentication",
  title: "Authentication failed",
  summary: "",
  severity: "medium",
  outcome: "failed",
  sourceIp: "203.0.113.24",
  metadata: {},
  ...change,
});

it("joins direct repeats and keeps the newest one", () => {
  const groups = groupRepeats([event("3"), event("2"), event("1")]);
  expect(groups.map(({ latest, count }) => [latest.id, count])).toEqual([["3", 3]]);
});

it("never joins events of another application, source, account or outcome", () => {
  const account = { id: "usr_1", label: "a•••n", role: "Admin", privileged: true };
  const events = [
    event("5"),
    event("4", { applicationId: "app_b" }),
    event("3", { sourceIp: "203.0.113.9" }),
    event("2", { account }),
    event("1", { outcome: "blocked" }),
  ];
  expect(groupRepeats(events)).toHaveLength(5);
});

it("keeps the order when something else happened in between", () => {
  const groups = groupRepeats([event("3"), event("2", { sourceIp: undefined }), event("1")]);
  expect(groups.map(({ latest }) => latest.id)).toEqual(["3", "2", "1"]);
});
