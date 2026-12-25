"use client";

import { FlaskConical, X, type LucideIcon } from "lucide-react";
import { Popover } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button } from "./button";
import { POPOVER } from "./styles";

const TONES = {
  neutral: "border-line bg-sunken text-secondary",
  accent: "border-accent/35 bg-accent-soft text-accent",
  ok: "border-ok/35 bg-ok-soft text-ok",
  warn: "border-warn/35 bg-warn-soft text-warn",
  crit: "border-crit/35 bg-crit-soft text-crit",
  analytic: "border-analytic/35 bg-analytic-soft text-analytic",
} as const;
export type TagTone = keyof typeof TONES;

interface TagProps {
  tone?: TagTone;
  icon?: LucideIcon;
  className?: string;
  children: ReactNode;
}

export function Tag({ tone = "neutral", icon: Icon, className, children }: TagProps) {
  return (
    <span
      className={cn(
        "inline-flex h-5.5 shrink-0 items-center gap-1 rounded-sm border px-1.5 text-label whitespace-nowrap",
        TONES[tone],
        className,
      )}
    >
      {Icon && <Icon className="size-3" aria-hidden />}
      {children}
    </span>
  );
}

/** Marks simulated content, and explains on click what that means. */
export function DemoTag({ children = "Demo data" }: { children?: string }) {
  return (
    <Popover.Root>
      <Popover.Trigger className="inline-flex rounded-sm pointer-coarse:min-h-11 pointer-coarse:items-center">
        <Tag tone="analytic" icon={FlaskConical} className="hover:border-analytic">
          {children}
          <span className="sr-only">, explain</span>
        </Tag>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={6}
          collisionPadding={12}
          className={cn(POPOVER, "z-60 max-w-80 p-3 text-data text-secondary")}
        >
          <p className="mb-1 font-medium text-ink">These records are simulated</p>
          No real application, account or firewall is connected. Actions change this demonstration only, and
          nothing is sent anywhere.
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function CountBadge({ tone = "neutral", children }: { tone?: "neutral" | "accent" | "crit"; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-grid h-4.5 min-w-4.5 place-items-center rounded-full px-1.5 text-label tabular-nums",
        tone === "neutral" && "bg-hover text-secondary",
        tone === "accent" && "bg-accent-fill text-on-fill",
        tone === "crit" && "bg-danger-fill text-on-fill",
      )}
    >
      {children}
    </span>
  );
}

export interface ActiveFilter {
  id: string;
  label: string;
  value: string;
  onRemove: () => void;
}

/** Shows which filters shape the list below, and lets each one be removed. */
export function FilterChips({ filters, onReset }: { filters: ActiveFilter[]; onReset: () => void }) {
  if (filters.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ul aria-label="Active filters" className="contents">
        {filters.map(({ id, label, value, onRemove }) => (
          <li
            key={id}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-line bg-surface pl-2.5 text-data pointer-coarse:h-11"
          >
            <span className="text-muted">{label}:</span>
            <span className="max-w-48 truncate">{value}</span>
            <button
              type="button"
              aria-label={`Remove filter ${label}: ${value}`}
              onClick={onRemove}
              className="grid h-full w-7 place-items-center rounded-r-md text-muted hover:bg-hover hover:text-ink pointer-coarse:w-11"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <Button variant="ghost" size="sm" onClick={onReset}>
        Reset filters
      </Button>
    </div>
  );
}
