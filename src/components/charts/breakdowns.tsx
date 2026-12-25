import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Severity } from "@/components/security/severity";
import { SEVERITIES, type Severity as SeverityLevel } from "@/domain/types";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";

const FILL: Record<SeverityLevel, string> = {
  critical: "bg-crit",
  high: "bg-high",
  medium: "bg-warn",
  low: "bg-secondary",
};

interface SeverityBreakdownProps {
  counts: Record<SeverityLevel, number>;
  /** The records behind a row. */
  hrefFor?: (severity: SeverityLevel) => Route;
}

/** How a total divides into severities. The rows carry the names and numbers, the bar the proportions. */
export function SeverityBreakdown({ counts, hrefFor }: SeverityBreakdownProps) {
  const total = SEVERITIES.reduce((sum, severity) => sum + counts[severity], 0);
  return (
    <div className="grid gap-3">
      <div aria-hidden className="flex h-2 gap-0.5 overflow-clip rounded-full bg-sunken">
        {SEVERITIES.filter((severity) => counts[severity] > 0).map((severity) => (
          <span key={severity} className={cn("min-w-1", FILL[severity])} style={{ flexGrow: counts[severity] }} />
        ))}
      </div>
      <ul>
        {SEVERITIES.map((severity) => {
          const share = total ? Math.round((counts[severity] / total) * 100) : 0;
          return (
            <Row key={severity} href={hrefFor?.(severity)}>
              <Severity severity={severity} className="flex-1" />
              <span className="font-medium tabular-nums">{formatNumber(counts[severity])}</span>
              <span className="w-10 text-right text-muted tabular-nums">{share}%</span>
            </Row>
          );
        })}
      </ul>
    </div>
  );
}

function Row({ href, children }: { href?: Route; children: ReactNode }) {
  const classes = "flex min-h-9 items-center gap-3 text-data pointer-coarse:min-h-11";
  return (
    <li className="border-t border-line first:border-t-0">
      {href ? (
        <Link href={href} className={cn(classes, "-mx-2 rounded-md px-2 hover:bg-hover")}>
          {children}
        </Link>
      ) : (
        <div className={classes}>{children}</div>
      )}
    </li>
  );
}

interface BarListProps {
  label: string;
  items: { id: string; label: ReactNode; value: number; href?: Route }[];
}

/** Compares a handful of named amounts, longest first. */
export function BarList({ label, items }: BarListProps) {
  const ranked = items.toSorted((a, b) => b.value - a.value);
  const largest = Math.max(1, ...items.map((item) => item.value));
  return (
    <ul aria-label={label} className="grid gap-3">
      {ranked.map(({ id, label: name, value, href }) => (
        <li key={id} className="grid gap-1.5 text-data">
          <div className="flex items-center justify-between gap-4">
            {href ? (
              <Link href={href} className="min-w-0 truncate rounded-sm hover:text-accent">
                {name}
              </Link>
            ) : (
              <span className="min-w-0 truncate">{name}</span>
            )}
            <span className="font-medium tabular-nums">{formatNumber(value)}</span>
          </div>
          <span aria-hidden className="h-1.5 rounded-r-sm bg-sunken">
            <span className="block h-full rounded-r-sm bg-series-1" style={{ width: `${(value / largest) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}
