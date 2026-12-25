"use client";

import { ChartColumn } from "lucide-react";
import { useState } from "react";
import { Bar, BarChart, BarStack, CartesianGrid, Tooltip, XAxis, YAxis, type BarShapeProps } from "recharts";
import { EmptyState } from "@/components/ui/empty-state";
import { POPOVER } from "@/components/ui/styles";
import { seriesLabel } from "@/domain/labels";
import { ACTIVITY_SERIES, type ActivitySeries } from "@/domain/types";
import { cn } from "@/lib/cn";
import { formatDateTime, formatDayMonth, formatNumber, formatTime } from "@/lib/format";
import type { ActivityBucket } from "@/services/contracts";
import { ChartTable, type ChartView } from "./chart-panel";

/** Fixed per series, so hiding one never recolours the others. */
const COLOUR: Record<ActivitySeries, string> = {
  auth_failure: "var(--series-1)",
  authz_denied: "var(--series-2)",
  suspicious_request: "var(--series-3)",
  confirmed_response: "var(--series-4)",
};

const TICK = { fontSize: 12, fill: "var(--muted)" };
const TWO_DAYS = 2 * 86_400_000;

/** "14:00 – 15:00", or with dates when the period crosses midnight. */
function formatPeriod({ start, end }: ActivityBucket) {
  const [from, to] = [formatDayMonth(start), formatDayMonth(end)];
  return from === to
    ? `${from}, ${formatTime(start)} – ${formatTime(end)}`
    : `${from} ${formatTime(start)} – ${to} ${formatTime(end)}`;
}

const sum = (bucket: ActivityBucket, series: ActivitySeries[]) =>
  series.reduce((total, key) => total + bucket.counts[key], 0);

/** Security activity over time, as columns stacked by kind. */
export function ActivityChart({ buckets, view }: { buckets: ActivityBucket[]; view: ChartView }) {
  const [hidden, setHidden] = useState<ActivitySeries[]>([]);
  const shown = ACTIVITY_SERIES.filter((series) => !hidden.includes(series));

  if (buckets.every((bucket) => sum(bucket, [...ACTIVITY_SERIES]) === 0)) {
    return (
      <EmptyState icon={ChartColumn} title="No security activity in this period">
        Choose a longer time range, or check that the application is sending events.
      </EmptyState>
    );
  }

  const toggle = (series: ActivitySeries) => {
    const next = hidden.includes(series) ? hidden.filter((s) => s !== series) : [...hidden, series];
    // An empty chart helps nobody, so hiding the last series brings all of them back.
    setHidden(next.length === ACTIVITY_SERIES.length ? [] : next);
  };

  return (
    <div className="grid grid-cols-1 gap-3">
      <Legend shown={shown} onToggle={toggle} />
      {view === "table" ? (
        <ActivityTable buckets={buckets} series={shown} />
      ) : (
        <Columns buckets={buckets} series={shown} />
      )}
    </div>
  );
}

function Columns({ buckets, series }: { buckets: ActivityBucket[]; series: ActivitySeries[] }) {
  // Long ranges are labelled by day, at the first column of each day.
  const byDay = Date.parse(buckets.at(-1)!.end) - Date.parse(buckets[0].start) > TWO_DAYS;
  const ticks = byDay
    ? buckets
        .filter(({ start }, i) => i === 0 || formatDayMonth(start) !== formatDayMonth(buckets[i - 1].start))
        .map(({ start }) => start)
    : undefined;
  return (
    <BarChart
      responsive
      data={buckets}
      title="Security activity over time. The table view lists the same numbers."
      margin={{ top: 4, right: 0, bottom: 0, left: 0 }}
      className="h-64 w-full text-label [&_.recharts-surface]:rounded-md"
    >
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis
          dataKey="start"
          ticks={ticks}
          tickFormatter={byDay ? formatDayMonth : formatTime}
          tick={TICK}
          tickLine={false}
          tickMargin={8}
          axisLine={{ stroke: "var(--line-strong)" }}
          minTickGap={28}
        />
        <YAxis
          width="auto"
          tickFormatter={formatNumber}
          tick={TICK}
          tickLine={false}
          axisLine={false}
          allowDecimals={false}
        />
        <Tooltip
          cursor={{ fill: "var(--hover)", stroke: "none" }}
          isAnimationActive={false}
          content={({ active, payload }) => {
            const bucket = payload[0]?.payload as ActivityBucket | undefined;
            return active && bucket ? <Reading bucket={bucket} series={series} /> : null;
          }}
        />
        <BarStack radius={[4, 4, 0, 0]}>
          {series.map((key) => (
            <Bar
              key={key}
              name={seriesLabel[key]}
              dataKey={(bucket: ActivityBucket) => bucket.counts[key]}
              fill={COLOUR[key]}
              maxBarSize={24}
              shape={Segment}
              isAnimationActive={false}
            />
          ))}
        </BarStack>
      </BarChart>
  );
}

/** One part of a column. Two pixels of background separate it from the part below. */
function Segment({ x, y, width, height, fill, stackedBarStart }: BarShapeProps) {
  const onAxis = y + height > stackedBarStart - 0.5;
  return <rect x={x} y={y} width={width} height={Math.max(height - (onAxis ? 0 : 2), 1)} fill={fill} />;
}

function Swatch({ series, line }: { series: ActivitySeries; line?: boolean }) {
  return (
    <span
      aria-hidden
      style={{ background: COLOUR[series] }}
      className={cn("shrink-0 rounded-xs", line ? "h-0.75 w-3" : "size-2.5")}
    />
  );
}

/** Names the series. Pressing a name hides or shows it. */
function Legend({ shown, onToggle }: { shown: ActivitySeries[]; onToggle: (series: ActivitySeries) => void }) {
  return (
    <ul aria-label="Series" className="-ml-2 flex flex-wrap">
      {ACTIVITY_SERIES.map((series) => {
        const visible = shown.includes(series);
        return (
          <li key={series}>
            <button
              type="button"
              aria-pressed={visible}
              onClick={() => onToggle(series)}
              className={cn(
                "flex h-7 items-center gap-2 rounded-md px-2 text-label hover:bg-hover pointer-coarse:h-11",
                visible ? "text-secondary" : "text-muted line-through",
              )}
            >
              {visible ? <Swatch series={series} /> : <span aria-hidden className="size-2.5 rounded-xs border border-line-strong" />}
              {seriesLabel[series]}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Reading({ bucket, series }: { bucket: ActivityBucket; series: ActivitySeries[] }) {
  return (
    <div className={cn(POPOVER, "grid animate-none gap-1.5 px-3 py-2.5 text-data")}>
      <p className="text-caption text-secondary">{formatPeriod(bucket)}</p>
      <ul className="grid gap-0.5">
        {/* In the order of the column, from top to bottom. */}
        {series.toReversed().map((key) => (
          <li key={key} className="grid grid-cols-[0.75rem_2.5rem_1fr] items-center gap-2">
            <Swatch series={key} line />
            <span className="text-right font-medium tabular-nums">{formatNumber(bucket.counts[key])}</span>
            <span className="text-secondary">{seriesLabel[key]}</span>
          </li>
        ))}
      </ul>
      <p className="grid grid-cols-[0.75rem_2.5rem_1fr] gap-2 border-t border-line pt-1.5">
        <span className="col-start-2 text-right font-medium tabular-nums">{formatNumber(sum(bucket, series))}</span>
        <span className="text-secondary">Total</span>
      </p>
    </div>
  );
}

const CELL = "px-3 py-1.5 text-right tabular-nums first:text-left";

function ActivityTable({ buckets, series }: { buckets: ActivityBucket[]; series: ActivitySeries[] }) {
  return (
    <ChartTable label="Security activity, table">
      <thead className="sticky top-0 bg-sunken text-label text-muted">
        <tr>
          <th scope="col" className={CELL}>
            Period
          </th>
          {series.map((key) => (
            <th key={key} scope="col" className={CELL}>
              {seriesLabel[key]}
            </th>
          ))}
          <th scope="col" className={CELL}>
            Total
          </th>
        </tr>
      </thead>
      <tbody>
        {buckets.map((bucket) => (
          <tr key={bucket.start} className="border-t border-line">
            <th scope="row" className={cn(CELL, "font-mono font-normal whitespace-nowrap text-secondary")}>
              <time dateTime={bucket.start} title={formatDateTime(bucket.start)}>
                {formatPeriod(bucket)}
              </time>
            </th>
            {series.map((key) => (
              <td key={key} className={CELL}>
                {formatNumber(bucket.counts[key])}
              </td>
            ))}
            <td className={cn(CELL, "font-medium")}>{formatNumber(sum(bucket, series))}</td>
          </tr>
        ))}
      </tbody>
    </ChartTable>
  );
}
