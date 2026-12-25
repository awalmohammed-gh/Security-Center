import { ArrowDownRight, ArrowRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/states";
import { cn } from "@/lib/cn";

/** Key figures side by side on one surface, instead of a wall of separate cards. */
export function MetricStrip({ label, children }: { label: string; children: ReactNode }) {
  return (
    // The columns follow the width of the strip itself, so it also fits beside a sidebar or panel.
    <div className="@container">
      <ul
        aria-label={label}
        className="grid grid-cols-2 gap-px overflow-clip rounded-lg border border-line bg-line @2xl:grid-cols-3 @6xl:grid-cols-6"
      >
        {children}
      </ul>
    </div>
  );
}

interface MetricProps {
  icon: LucideIcon;
  label: string;
  /** Undefined while loading. */
  value: string | undefined;
  detail?: ReactNode;
  /** Difference in percent. More events are not better or worse, so it has no colour. */
  change?: { percent: number; versus: string };
  /** The page that shows the records behind the number. */
  href?: Route;
}

export function Metric({ icon: Icon, label, value, detail, change, href }: MetricProps) {
  const Trend = change && (change.percent > 0 ? ArrowUpRight : change.percent < 0 ? ArrowDownRight : ArrowRight);
  return (
    <li className={cn("relative grid content-start gap-1 bg-surface p-3 sm:p-4", href && "hover:bg-raised")}>
      <div className="flex gap-2 text-label text-secondary">
        <Icon className="size-4 shrink-0 text-muted" aria-hidden />
        {href ? (
          <Link href={href} className="rounded-sm after:absolute after:inset-0 hover:text-ink">
            {label}
          </Link>
        ) : (
          label
        )}
      </div>
      {value === undefined ? <Skeleton className="my-1 h-6 w-16" /> : <p className="text-metric">{value}</p>}
      {change && Trend && (
        <p className="flex items-center gap-1 text-caption text-secondary">
          <Trend className="size-3.5" aria-hidden />
          {change.percent > 0 && "+"}
          {change.percent}% vs {change.versus}
        </p>
      )}
      {detail && <div className="text-caption text-secondary">{detail}</div>}
    </li>
  );
}
