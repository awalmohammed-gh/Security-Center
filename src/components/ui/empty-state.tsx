import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  /** Makes the title the heading of the page. For states that replace a whole page. */
  page?: boolean;
  className?: string;
}

/** Explains why there is nothing to show, and what to do about it. */
export function EmptyState({ icon: Icon, title, children, action, page, className }: EmptyStateProps) {
  const Title = page ? "h1" : "p";
  return (
    <div className={cn("grid justify-items-center gap-1 px-6 py-10 text-center", className)}>
      <span className="mb-2 grid size-10 place-items-center rounded-lg border border-line bg-sunken">
        <Icon className="size-5 text-muted" aria-hidden />
      </span>
      <Title className={cn("text-ink", page ? "text-section" : "font-medium")}>{title}</Title>
      {children && <div className="max-w-md text-data text-secondary">{children}</div>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
