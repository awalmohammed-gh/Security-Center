import { severityLabel } from "@/domain/labels";
import type { EventSeverity } from "@/domain/types";
import { cn } from "@/lib/cn";

const LEVEL: Record<EventSeverity, number> = { critical: 4, high: 3, medium: 2, low: 1, info: 0 };

export const severityColor: Record<EventSeverity, string> = {
  critical: "text-crit",
  high: "text-high",
  medium: "text-warn",
  low: "text-secondary",
  info: "text-muted",
};

/** Four bars, filled up to the level. Readable without seeing the colour. */
export function SeverityIcon({ severity, className }: { severity: EventSeverity; className?: string }) {
  return (
    <svg viewBox="0 0 14 12" aria-hidden className={cn("h-3 w-3.5 shrink-0", severityColor[severity], className)}>
      {[0, 1, 2, 3].map((bar) => (
        <rect
          key={bar}
          x={bar * 3.75}
          y={9 - bar * 3}
          width="2.75"
          height={3 + bar * 3}
          rx="0.75"
          fill="currentColor"
          opacity={bar < LEVEL[severity] ? 1 : 0.28}
        />
      ))}
    </svg>
  );
}

export function Severity({ severity, className }: { severity: EventSeverity; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 align-top whitespace-nowrap", className)}>
      <SeverityIcon severity={severity} />
      {severityLabel[severity]}
    </span>
  );
}
