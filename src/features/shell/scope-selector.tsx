"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronsUpDown, Layers } from "lucide-react";
import { APP_ICONS } from "@/components/security/application";
import { IconButton } from "@/components/ui/button";
import { Menu, MenuChoice, MenuLabel } from "@/components/ui/menu";
import { monitoringStatusLabel } from "@/domain/labels";
import { queries, usePermissions, useScope } from "@/hooks/queries";
import { cn } from "@/lib/cn";

/** The name and icon of what every page is limited to right now. */
export function useScopeName() {
  const { application } = useScope();
  const { member } = usePermissions();
  const limited = member !== undefined && member.applicationScope !== "all";
  const allName = limited ? "All my applications" : "All applications";
  return { allName, name: application?.name ?? allName, icon: application ? APP_ICONS[application.icon] : Layers };
}

/** Chooses the application that the whole console is limited to. */
export function ScopeSelector({ iconOnly, className }: { iconOnly?: boolean; className?: string }) {
  const { data: applications } = useQuery(queries.applications());
  const { application, setScope } = useScope();
  const { allName, name, icon: Icon } = useScopeName();
  const label = `Application scope: ${name}`;
  return (
    <Menu
      align="start"
      trigger={
        iconOnly ? (
          <IconButton icon={Icon} label={label} side="right" className={cn("border border-line bg-raised", className)} />
        ) : (
          <button
            type="button"
            aria-label={label}
            className={cn(
              "flex h-11 min-w-0 items-center gap-2.5 rounded-md border border-line bg-raised px-2.5 text-left hover:border-line-strong",
              className,
            )}
          >
            <Icon className={cn("size-4 shrink-0 max-[359px]:hidden", application ? "text-accent" : "text-secondary")} aria-hidden />
            <span className="grid min-w-0 flex-1">
              <span className="truncate text-caption leading-tight text-muted">Showing</span>
              <span className="truncate text-data leading-tight font-medium">{name}</span>
            </span>
            <ChevronsUpDown className="size-3.5 shrink-0 text-muted" aria-hidden />
          </button>
        )
      }
    >
      <MenuLabel>Limit the console to</MenuLabel>
      <MenuChoice
        value={application?.id ?? "all"}
        onValueChange={setScope}
        options={[
          { value: "all", label: allName, icon: Layers },
          ...(applications ?? []).map((app) => ({
            value: app.id,
            label: app.name,
            hint: `${monitoringStatusLabel[app.monitoringStatus]}${app.environment === "staging" ? ", staging" : ""}`,
            icon: APP_ICONS[app.icon],
          })),
        ]}
      />
    </Menu>
  );
}
