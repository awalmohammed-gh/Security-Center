import { describe, expect, it } from "vitest";
import { allEvents, lastDays, setup } from "./testing";

describe("exports", () => {
  const exportAs = (service: ReturnType<typeof setup>["service"], report: "figures" | "activity" | "incidents", scope = "all") =>
    service.analytics.export({ report, scope, window: lastDays(1) });

  it("hold the same numbers as the page, and say that they are simulated", async () => {
    const { service } = setup();
    const overview = await service.analytics.overview("all", lastDays(1));
    const figures = await exportAs(service, "figures");
    expect(figures.rows.find(([name]) => name === "Security events")?.[1]).toBe(overview.events.total);
    expect((await exportAs(service, "incidents")).rows).toHaveLength(overview.incidents.open);
    for (const report of ["figures", "activity", "incidents"] as const) {
      const { columns, rows, fileName } = await exportAs(service, report);
      expect(fileName).toMatch(new RegExp(`^rexal-demo-${report}-[a-z0-9-]+$`));
      for (const row of rows) expect([row.length, row.at(-1)]).toEqual([columns.length, "Simulated"]);
    }
  });

  it("stay inside the application, and are kept in the audit log", async () => {
    const { service } = setup();
    const { rows } = await exportAs(service, "incidents", "app_dwadie");
    expect(new Set(rows.map((row) => row[2]))).toEqual(new Set(["Dwadie"]));
    const { items } = await service.audit.list({ scope: "app_dwadie", page: 1, pageSize: 1 });
    expect(items[0]).toMatchObject({ action: "Report exported", actor: "Amira Haddad", applicationId: "app_dwadie" });
  });

  it("of a limited member hold only their applications, and they can see the audit entry", async () => {
    const { service, demo } = setup();
    demo.actAs("mem_admin");
    const { rows } = await exportAs(service, "incidents");
    expect(new Set(rows.flatMap((row) => [row[2], row.at(-2)]))).toEqual(new Set(["GreenFarm"]));
    await expect(exportAs(service, "incidents", "app_dwadie")).rejects.toMatchObject({ code: "forbidden" });
    const { items } = await service.audit.list({ scope: "all", page: 1, pageSize: 1 });
    expect(items[0]).toMatchObject({ action: "Report exported", actor: "Jonas Weber" });
  });
});

describe("a refresh", () => {
  it("adds a few events from applications that report, and nothing else", async () => {
    const { service, demo } = setup();
    const all = () => service.events.list({ scope: "all", ...allEvents });
    const incidents = await service.incidents.list({ scope: "all" });
    const before = await all();
    const count = demo.receiveEvents();
    const after = await all();
    expect(count).toBeGreaterThan(0);
    expect(after.total - before.total).toBe(count);
    const known = new Set(before.items.map(({ id }) => id));
    const added = after.items.filter(({ id }) => !known.has(id));
    expect(added.every(({ applicationId }) => ["app_greenfarm", "app_dwadie"].includes(applicationId))).toBe(true);
    expect(after.items.map((e) => e.occurredAt)).toEqual(after.items.map((e) => e.occurredAt).toSorted().toReversed());
    expect(await service.incidents.list({ scope: "all" })).toEqual(incidents);
  });
});
