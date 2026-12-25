"use client";

import { useQuery } from "@tanstack/react-query";
import { Box, House, Leaf, Orbit, Store, Users, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Application, ApplicationIcon } from "@/domain/types";
import { Mono } from "@/components/ui/text";
import { Tag } from "@/components/ui/tag";
import { queries } from "@/hooks/queries";
import { cn } from "@/lib/cn";

export const APP_ICONS: Record<ApplicationIcon, LucideIcon> = {
  leaf: Leaf,
  store: Store,
  home: House,
  users: Users,
  orbit: Orbit,
  box: Box,
};

export function AppIcon({ icon, className }: { icon: ApplicationIcon; className?: string }) {
  const Icon = APP_ICONS[icon];
  return (
    <span
      aria-hidden
      className={cn(
        "inline-grid size-6 shrink-0 place-items-center rounded-md border border-line bg-sunken text-secondary",
        className,
      )}
    >
      <Icon className="size-3.5" />
    </span>
  );
}

/** Icon and name of an application, found by id. */
export function AppName({ id, className }: { id: string; className?: string }) {
  const { data } = useQuery(queries.applications());
  const app = data?.find((a) => a.id === id);
  return (
    <span className={cn("inline-flex items-center gap-2 align-top whitespace-nowrap", className)}>
      <AppIcon icon={app?.icon ?? "box"} />
      {app?.name ?? (data ? "Unknown application" : "…")}
    </span>
  );
}

interface AppliesToProps {
  application: Application;
  /** What exactly is affected, for example `["Session", "ses_gf_9d21c4"]`. */
  targets: [label: string, value: ReactNode][];
}

/**
 * States where an action takes effect. Shown before every response, because
 * acting on the wrong application is the mistake this platform must prevent.
 */
export function AppliesTo({ application, targets }: AppliesToProps) {
  return (
    <section aria-label="Applies to" className="rounded-md border border-accent/40 bg-accent-soft">
      <header className="flex flex-wrap items-center gap-2.5 px-3 py-2.5">
        <AppIcon icon={application.icon} className="size-8 bg-surface [&>svg]:size-4" />
        <div className="grid flex-1">
          <span className="text-caption text-secondary">Applies only to</span>
          <span className="font-medium">{application.name}</span>
        </div>
        <Tag>{application.environment === "production" ? "Production" : "Staging"}</Tag>
      </header>
      <dl className="grid gap-1 border-t border-accent/25 px-3 py-2.5 text-data">
        {targets.map(([label, value]) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-4">
            <dt className="text-secondary">{label}</dt>
            <dd className="min-w-0 text-ink">{typeof value === "string" ? <Mono>{value}</Mono> : value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
