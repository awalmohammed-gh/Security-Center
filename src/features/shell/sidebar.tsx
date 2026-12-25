"use client";

import { ChevronsUpDown, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dialog } from "radix-ui";
import { Logo, LogoMark } from "@/components/brand/logo";
import { IconButton } from "@/components/ui/button";
import { Avatar } from "@/components/ui/details";
import { Tooltip } from "@/components/ui/tooltip";
import { roleLabel } from "@/domain/labels";
import { usePermissions } from "@/hooks/queries";
import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/cn";
import { START_PAGE } from "@/lib/return-path";
import { usePreferences } from "@/state/preferences";
import { useShell } from "@/state/shell";
import { NAVIGATION, isOpen } from "./navigation";
import { AccountMenu } from "./account-menu";
import { ScopeSelector } from "./scope-selector";

/** The fixed navigation of desktop and tablet. Tablets always show the narrow form. */
export function Sidebar() {
  const { sidebarCollapsed } = usePreferences();
  const roomy = useMediaQuery("(min-width: 1024px)");
  const collapsed = sidebarCollapsed || !roomy;
  return (
    <aside
      id="sidebar"
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-surface md:flex",
        collapsed ? "w-16 items-center" : "w-60",
      )}
    >
      <div className={cn("flex h-14 shrink-0 items-center border-b border-line", collapsed ? "w-full justify-center" : "px-4")}>
        <HomeLink collapsed={collapsed} />
      </div>
      <div className={cn("shrink-0 pt-3", !collapsed && "px-3")}>
        <ScopeSelector iconOnly={collapsed} className={collapsed ? undefined : "w-full"} />
      </div>
      <Navigation collapsed={collapsed} />
      <div className={cn("grid shrink-0 border-t border-line py-2", collapsed ? "justify-items-center" : "px-3")}>
        <Account collapsed={collapsed} />
      </div>
    </aside>
  );
}

/** The same navigation as a panel that slides in on phones. */
export function NavigationDrawer() {
  const { navigationOpen, setNavigationOpen } = useShell();
  const phone = useMediaQuery("(max-width: 767px)");
  const { onOpenAutoFocus, onCloseAutoFocus } = useDialogFocus();
  return (
    <Dialog.Root open={navigationOpen && phone} onOpenChange={setNavigationOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-fade-in bg-overlay" />
        <Dialog.Content
          data-covers-page
          aria-describedby={undefined}
          onOpenAutoFocus={onOpenAutoFocus}
          onCloseAutoFocus={onCloseAutoFocus}
          className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] animate-slide-in-left flex-col border-r border-line bg-surface shadow-pop outline-none"
        >
          <Dialog.Title className="sr-only">Navigation</Dialog.Title>
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-line pr-1.5 pl-4">
            <HomeLink onNavigate={() => setNavigationOpen(false)} />
            <Dialog.Close asChild>
              <IconButton icon={X} label="Close navigation" />
            </Dialog.Close>
          </div>
          <div className="shrink-0 px-3 pt-3">
            <ScopeSelector className="w-full" />
          </div>
          <Navigation onNavigate={() => setNavigationOpen(false)} />
          <div className="shrink-0 border-t border-line px-3 py-2">
            <Account extended />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

interface NavigationProps {
  collapsed?: boolean;
  onNavigate?: () => void;
}

function HomeLink({ collapsed, onNavigate }: NavigationProps) {
  return (
    <Link href={START_PAGE} onNavigate={onNavigate} aria-label="Rexal Security Center, dashboard" className="rounded-md">
      {collapsed ? <LogoMark className="size-7" /> : <Logo />}
    </Link>
  );
}

function Navigation({ collapsed, onNavigate }: NavigationProps) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className={cn("min-h-0 w-full flex-1 overflow-y-auto py-3", collapsed ? "px-3.5" : "px-3")}>
      {NAVIGATION.map(({ group, items }, index) => (
        <div
          key={group}
          role="group"
          aria-label={group}
          className={cn(index > 0 && (collapsed ? "mt-2 border-t border-line pt-2" : "mt-4"))}
        >
          {!collapsed && (
            <p aria-hidden className="px-2.5 pb-1 text-label text-muted">
              {group}
            </p>
          )}
          <ul className="grid gap-0.5">
            {items.map(({ path, title, icon: Icon }) => {
              const current = isOpen(path, pathname);
              return (
                <li key={path}>
                  <Tooltip content={collapsed ? title : undefined} side="right">
                    <Link
                      href={path}
                      onNavigate={onNavigate}
                      aria-current={current ? "page" : undefined}
                      aria-label={collapsed ? title : undefined}
                      className={cn(
                        "flex h-8 items-center gap-2.5 rounded-md text-data pointer-coarse:h-11",
                        collapsed ? "justify-center" : "px-2.5",
                        current
                          ? "bg-accent-soft font-medium text-ink"
                          : "text-secondary hover:bg-hover hover:text-ink",
                      )}
                    >
                      <Icon className={cn("size-4 shrink-0", current && "text-accent")} aria-hidden />
                      {!collapsed && title}
                    </Link>
                  </Tooltip>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Account({ collapsed, extended }: { collapsed?: boolean; extended?: boolean }) {
  const { member } = usePermissions();
  if (!member) return null;
  return (
    <AccountMenu align="start" extended={extended}>
      <button
        type="button"
        aria-label={`Account: ${member.name}, ${roleLabel[member.role]}`}
        className={cn(
          "flex items-center gap-2.5 rounded-md text-left hover:bg-hover pointer-coarse:min-h-11",
          collapsed ? "p-1" : "w-full px-2 py-1.5",
        )}
      >
        <Avatar name={member.name} />
        {!collapsed && (
          <>
            <span className="grid min-w-0 flex-1">
              <span className="truncate text-data leading-tight font-medium">{member.name}</span>
              <span className="truncate text-caption leading-tight text-muted">{roleLabel[member.role]}</span>
            </span>
            <ChevronsUpDown className="size-3.5 shrink-0 text-muted" aria-hidden />
          </>
        )}
      </button>
    </AccountMenu>
  );
}
