"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { Tooltip } from "radix-ui";
import { useEffect, type ReactNode } from "react";
import { Toaster } from "@/components/ui/toaster";
import { followChanges, getQueryClient } from "@/hooks/query-client";
import { getServices } from "@/services";
import { followPreferences } from "@/state/preferences";

/** Everything the whole console shares: data loading, live updates, theme and tooltips. */
export function Providers({ children }: { children: ReactNode }) {
  const client = getQueryClient();
  useEffect(() => followPreferences(), []);
  useEffect(() => followChanges(client, getServices().service), [client]);
  return (
    <QueryClientProvider client={client}>
      <Tooltip.Provider delayDuration={300}>
        {children}
        <Toaster />
      </Tooltip.Provider>
    </QueryClientProvider>
  );
}
