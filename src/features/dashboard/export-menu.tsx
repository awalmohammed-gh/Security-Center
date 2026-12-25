"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Menu, MenuItem, MenuLabel } from "@/components/ui/menu";
import { usePermissions, useScope, useServiceMutation } from "@/hooks/queries";
import { toCsv } from "@/lib/csv";
import { downloadText } from "@/lib/download";
import { resolveTimeRange } from "@/lib/time-range";
import type { OverviewReport } from "@/services/contracts";
import { describeError } from "@/services/errors";
import { toast } from "@/state/toasts";

const REPORTS: { id: OverviewReport; label: string; hint: string }[] = [
  { id: "figures", label: "Key figures", hint: "The numbers at the top, with their period" },
  { id: "activity", label: "Activity over time", hint: "The numbers behind the chart" },
  { id: "incidents", label: "Open incidents", hint: "All of them, not only the ones shown" },
];

/** Saves a part of the dashboard as a file for spreadsheets. */
export function ExportMenu() {
  const { scope, timeRange } = useScope();
  const { can } = usePermissions();
  const save = useServiceMutation(async (service, report: OverviewReport) => {
    const { fileName, columns, rows } = await service.analytics.export({
      report,
      scope,
      window: resolveTimeRange(timeRange),
    });
    downloadText(`${fileName}.csv`, toCsv(columns, rows), "text/csv;charset=utf-8");
    return fileName;
  });
  if (!can("report.export")) return null;

  const start = (report: OverviewReport) =>
    save.mutate(report, {
      onSuccess: (name) => toast({ tone: "success", title: "Report exported", description: `${name}.csv, simulated data` }),
      onError: (error) => {
        const { title, message } = describeError(error);
        toast({ tone: "error", title: `Export failed: ${title}`, description: message });
      },
    });
  return (
    <Menu
      trigger={
        <Button icon={Download} loading={save.isPending}>
          Export report
        </Button>
      }
    >
      <MenuLabel>Save as CSV, simulated data</MenuLabel>
      {REPORTS.map(({ id, label, hint }) => (
        <MenuItem key={id} hint={hint} onSelect={() => start(id)}>
          {label}
        </MenuItem>
      ))}
    </Menu>
  );
}
