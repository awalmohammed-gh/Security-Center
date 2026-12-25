import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";

interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  /** Shown beside the title, for example a demonstration tag. */
  tags?: ReactNode;
  actions?: ReactNode;
}

export function PageHeader({ title, description, tags, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="grid gap-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-page">{title}</h1>
          {tags}
        </div>
        {description && <p className="max-w-3xl text-body text-secondary">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

interface PanelProps {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  /** Lets the content touch the edges. For tables and lists. */
  flush?: boolean;
  /** Heading level. Use 3 when the panel sits under a section heading. */
  level?: 2 | 3;
  className?: string;
  children: ReactNode;
}

/** A titled surface. The heading names the region for screen readers. */
export function Panel({ title, description, actions, flush, level = 2, className, children }: PanelProps) {
  const id = useId();
  const Heading = `h${level}` as const;
  return (
    <section
      aria-labelledby={id}
      className={cn("flex min-w-0 flex-col overflow-clip rounded-lg border border-line bg-surface", className)}
    >
      <header className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5">
        {/* The text wraps first. The actions move below only when it would get narrower than 12rem. */}
        <div className="grid min-w-0 flex-1 basis-48">
          <Heading id={id} className="text-panel">
            {title}
          </Heading>
          {description && <p className="text-caption text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      <div className={cn("flex-1", flush ? "border-t border-line" : "px-4 pb-4")}>{children}</div>
    </section>
  );
}
