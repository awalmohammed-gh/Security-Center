"use client";

import { useEffect, type ReactNode } from "react";
import { RecordPreview } from "@/features/records/record-preview";
import { usePermissions } from "@/hooks/queries";
import { usePreview } from "@/state/preview";
import { useShell } from "@/state/shell";
import { ShellDialogs } from "./shell-dialogs";
import { NavigationDrawer, Sidebar } from "./sidebar";
import { TopBar } from "./top-bar";
import { useSearchShortcut } from "./use-search-shortcut";

/** The frame around every page: navigation, scope, search, notifications and account. */
export function ConsoleShell({ children }: { children: ReactNode }) {
  const { member } = usePermissions();
  const memberId = member?.id;
  useSearchShortcut();

  // A record opened by one member must not stay open for the next.
  useEffect(() => () => usePreview.getState().close(), [memberId]);
  useEffect(() => () => useShell.setState({ dialog: undefined, navigationOpen: false }), []);

  return (
    <div className="flex min-h-dvh">
      <a
        href="#content"
        className="sr-only z-70 rounded-md bg-accent-fill px-3 py-2 text-data text-on-fill focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <Sidebar />
      <NavigationDrawer />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main id="content" tabIndex={-1} className="mx-auto w-full max-w-400 flex-1 px-4 py-6 outline-none sm:px-6">
          {children}
        </main>
      </div>
      <RecordPreview />
      <ShellDialogs />
    </div>
  );
}
