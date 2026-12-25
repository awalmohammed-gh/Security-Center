import { QueryObserver } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { ServiceError } from "@/services/errors";
import type { Topic } from "@/services/contracts";
import { setup } from "@/services/mock/testing";
import { queries } from "./queries";
import { followChanges, getQueryClient } from "./query-client";

function watch(client: ReturnType<typeof getQueryClient>, name: string, topics: Topic[]) {
  const load = vi.fn(async () => name);
  const stop = new QueryObserver(client, { queryKey: [name], queryFn: load, meta: { topics } }).subscribe(() => {});
  return { load, stop };
}

describe("live updates", () => {
  it("reload the queries that depend on a change, and leave the others alone", async () => {
    const { service } = setup();
    const client = getQueryClient();
    const stopFollowing = followChanges(client, service);
    const incidents = watch(client, "incidents", ["incidents"]);
    const audit = watch(client, "audit", ["audit", "team"]);
    const rules = watch(client, "rules", ["rules"]);
    await vi.advanceTimersByTimeAsync(10);

    await service.incidents.addNote({ id: "INC-1048", content: "Checked with the host." });
    await vi.advanceTimersByTimeAsync(10);
    expect([incidents, audit, rules].map((q) => q.load.mock.calls.length)).toEqual([2, 2, 1]);

    stopFollowing();
    await service.incidents.addNote({ id: "INC-1048", content: "Not followed any more." });
    await vi.advanceTimersByTimeAsync(10);
    expect(incidents.load).toHaveBeenCalledTimes(2);
    [incidents, audit, rules].forEach((q) => q.stop());
  });
});

describe("changing what a list shows", () => {
  const incidents = (scope: string, search?: string) => ({
    ...queries.incidents({ scope, search }),
    queryFn: async () => [{ title: `${scope} ${search ?? ""}` }] as never,
  });

  it("keeps the previous rows for a filter, but never for another application", async () => {
    vi.useFakeTimers();
    const observer = new QueryObserver(getQueryClient(), incidents("app_greenfarm"));
    const stop = observer.subscribe(() => {});
    await vi.advanceTimersByTimeAsync(10);
    const greenfarm = observer.getCurrentResult().data;
    expect(greenfarm).toHaveLength(1);

    observer.setOptions(incidents("app_greenfarm", "login"));
    expect(observer.getCurrentResult()).toMatchObject({ data: greenfarm, isPlaceholderData: true });

    await vi.advanceTimersByTimeAsync(10);
    observer.setOptions(incidents("app_dwadie", "login"));
    expect(observer.getCurrentResult()).toMatchObject({ data: undefined, isPending: true });
    stop();
  });
});

describe("failed reads", () => {
  it.each([
    ["unavailable", 2],
    ["rate_limited", 1],
    ["forbidden", 1],
  ] as const)("%s is tried %i time(s)", async (code, attempts) => {
    vi.useFakeTimers();
    const load = vi.fn(async () => {
      throw new ServiceError(code, "No.");
    });
    const client = getQueryClient();
    const result = client.fetchQuery({ queryKey: [code], queryFn: load, retry: client.getDefaultOptions().queries!.retry });
    const failure = expect(result).rejects.toMatchObject({ code });
    await vi.advanceTimersByTimeAsync(5_000);
    await failure;
    expect(load).toHaveBeenCalledTimes(attempts);
  });
});
