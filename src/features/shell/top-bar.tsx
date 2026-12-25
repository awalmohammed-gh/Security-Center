"use client";

import { FlaskConical, Menu as MenuIcon, PanelLeftClose, PanelLeftOpen, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button, IconButton } from "@/components/ui/button";
import { Avatar } from "@/components/ui/details";
import { Menu } from "@/components/ui/menu";
import { usePermissions } from "@/hooks/queries";
import { useDemo } from "@/hooks/use-demo";
import { usePreferences } from "@/state/preferences";
import { useShell } from "@/state/shell";
import { AccountMenu, THEME_ICONS, ThemeChoice } from "./account-menu";
import { HealthIndicator } from "./health-indicator";
import { locate } from "./navigation";
import { NotificationCenter } from "./notification-center";
import { ScopeSelector, useScopeName } from "./scope-selector";

export function TopBar() {
  const { open, setNavigationOpen } = useShell();
  const { member } = usePermissions();
  const { theme, sidebarCollapsed, update } = usePreferences();
  const demo = useDemo();
  return (
    <header data-top-bar className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-1.5 border-b border-line bg-canvas px-2 sm:px-4 md:gap-2 md:px-6">
      <IconButton
        icon={MenuIcon}
        label="Open navigation"
        className="md:hidden"
        onClick={() => setNavigationOpen(true)}
      />
      <IconButton
        icon={sidebarCollapsed ? PanelLeftOpen : PanelLeftClose}
        label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        side="bottom"
        aria-controls="sidebar"
        className="-ml-2 hidden lg:inline-grid"
        onClick={() => update({ sidebarCollapsed: !sidebarCollapsed })}
      />
      <ScopeSelector className="flex-1 md:hidden" />
      <Breadcrumb />
      <button
        type="button"
        aria-label="Search"
        aria-keyshortcuts="Control+K Meta+K /"
        onClick={() => open("search")}
        className="hidden h-9 w-56 items-center gap-2 rounded-md border border-line-strong bg-field px-3 text-data text-muted hover:border-secondary lg:flex pointer-coarse:h-11"
      >
        <Search className="size-4" aria-hidden />
        <span className="flex-1 text-left">Search…</span>
        <kbd aria-hidden className="rounded-sm border border-line px-1 font-mono text-caption">
          /
        </kbd>
      </button>
      <IconButton icon={Search} label="Search" className="lg:hidden" onClick={() => open("search")} />
      <HealthIndicator />
      {demo && (
        <Button variant="ghost" icon={FlaskConical} className="hidden px-2.5 text-analytic md:inline-flex" onClick={() => open("demo")}>
          Demo
        </Button>
      )}
      <NotificationCenter />
      <div className="hidden items-center gap-2 md:flex">
        <Menu trigger={<IconButton icon={THEME_ICONS[theme]} label="Theme" side="bottom" />}>
          <ThemeChoice />
        </Menu>
        {member && (
          <AccountMenu>
            <button
              type="button"
              aria-label={`Account of ${member.name}`}
              className="grid size-9 place-items-center rounded-full pointer-coarse:size-11"
            >
              <Avatar name={member.name} className="hover:border-line-strong" />
            </button>
          </AccountMenu>
        )}
      </div>
    </header>
  );
}

/** Where the administrator is, starting with the application it is about. */
function Breadcrumb() {
  const pathname = usePathname();
  const place = locate(pathname);
  const below = place && pathname !== place.item.path ? pathname.slice(place.item.path.length + 1) : undefined;
  const { name, icon: Icon } = useScopeName();
  return (
    <nav aria-label="Breadcrumb" className="hidden min-w-0 flex-1 md:block">
      <ol className="flex min-w-0 items-center gap-2 text-data">
        <li className="flex shrink-0 items-center gap-1.5 font-medium">
          <span className="sr-only">Showing</span>
          <Icon className="size-4 text-accent" aria-hidden />
          {name}
        </li>
        {place && (
          <>
            <li className="hidden shrink-0 items-center gap-2 text-muted xl:flex">
              <span aria-hidden>/</span>
              {place.group}
            </li>
            <li aria-current={below ? undefined : "page"} className="flex min-w-0 items-center gap-2 text-secondary">
              <span aria-hidden className="text-muted">
                /
              </span>
              {below ? (
                <Link href={place.item.path} className="truncate rounded-sm hover:text-ink hover:underline">
                  {place.item.title}
                </Link>
              ) : (
                <span className="truncate">{place.item.title}</span>
              )}
            </li>
            {below && (
              <li aria-current="page" className="flex shrink-0 items-center gap-2 font-mono text-secondary">
                <span aria-hidden className="text-muted">
                  /
                </span>
                {decodeURIComponent(below)}
              </li>
            )}
          </>
        )}
      </ol>
    </nav>
  );
}
