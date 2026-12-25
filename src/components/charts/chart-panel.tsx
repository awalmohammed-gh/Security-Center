"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { ChartColumn, Table } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Panel } from "@/components/ui/panel";
import { QueryView, Skeleton } from "@/components/ui/states";
import { SegmentedControl } from "@/components/ui/tabs";

export type ChartView = "chart" | "table";

interface ChartPanelProps<T> {
  title: string;
  description?: ReactNode;
  level?: 2 | 3;
  query: UseQueryResult<T>;
  /** Draws the data in the chosen view. */
  children: (data: T, view: ChartView) => ReactNode;
}

/**
 * A panel for one chart. The same numbers are always available as a table, so
 * no value depends on hovering or on seeing the chart.
 */
export function ChartPanel<T>({ title, description, level, query, children }: ChartPanelProps<T>) {
  const [view, setView] = useState<ChartView>("chart");
  return (
    <Panel
      title={title}
      description={description}
      level={level}
      actions={
        <SegmentedControl
          label={`${title}: show as`}
          value={view}
          onValueChange={setView}
          options={[
            { value: "chart", label: "Chart", icon: ChartColumn },
            { value: "table", label: "Table", icon: Table },
          ]}
        />
      }
    >
      <QueryView query={query} skeleton={<Skeleton className="h-74 rounded-md" />}>
        {(data) => children(data, view)}
      </QueryView>
    </Panel>
  );
}

/** Frame for the table view. Takes focus, so it can be scrolled with the keyboard. */
export function ChartTable({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className="max-h-64 overflow-auto rounded-md border border-line">
      <table className="w-full text-data">{children}</table>
    </div>
  );
}
