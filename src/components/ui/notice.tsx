import { CircleAlert, FlaskConical, Info, Lock, TriangleAlert, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

const TONES: Record<string, { icon: LucideIcon; box: string; symbol: string }> = {
  info: { icon: Info, box: "border-line bg-sunken", symbol: "text-accent" },
  warning: { icon: TriangleAlert, box: "border-warn/35 bg-warn-soft", symbol: "text-warn" },
  error: { icon: CircleAlert, box: "border-crit/35 bg-crit-soft", symbol: "text-crit" },
  demo: { icon: FlaskConical, box: "border-analytic/35 bg-analytic-soft", symbol: "text-analytic" },
  locked: { icon: Lock, box: "border-line bg-sunken", symbol: "text-secondary" },
};

interface NoticeProps {
  tone?: "info" | "warning" | "error" | "demo" | "locked";
  title?: string;
  /** Announces the notice to screen readers when it appears. */
  live?: boolean;
  action?: ReactNode;
  className?: string;
  children?: ReactNode;
}

/** A message that stays on the page, next to what it is about. */
export function Notice({ tone = "info", title, live, action, className, children }: NoticeProps) {
  const { icon: Icon, box, symbol } = TONES[tone];
  return (
    <div
      role={live ? "alert" : undefined}
      className={cn("flex flex-wrap items-start gap-x-3 gap-y-2 rounded-md border px-3 py-2.5", box, className)}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", symbol)} aria-hidden />
      <div className="min-w-48 flex-1 text-data text-secondary">
        {title && <p className="font-medium text-ink">{title}</p>}
        {children}
      </div>
      {action}
    </div>
  );
}
