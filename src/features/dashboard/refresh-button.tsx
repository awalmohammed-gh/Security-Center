"use client";

import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { IconButton } from "@/components/ui/button";
import { useDemo } from "@/hooks/use-demo";
import { formatTime } from "@/lib/format";
import { toast } from "@/state/toasts";

/** Loads everything on the page again. In the demonstration, a few events arrive as well. */
export function RefreshButton({ updatedAt }: { updatedAt: number }) {
  const client = useQueryClient();
  const demo = useDemo();
  const fetching = useIsFetching() > 0;
  const [asked, setAsked] = useState(false);

  async function refresh() {
    setAsked(true);
    const count = demo?.fault === "none" ? demo.receiveEvents() : 0;
    await client.refetchQueries({ type: "active", predicate: ({ queryKey }) => queryKey[0] !== "sign-in" });
    setAsked(false);
    if (count) toast({ title: `${count} simulated ${count === 1 ? "event" : "events"} arrived` });
  }
  return (
    <div className="flex items-center gap-1 text-caption text-muted">
      {updatedAt > 0 && (
        <span className="whitespace-nowrap">
          Updated <span className="tabular-nums">{formatTime(new Date(updatedAt).toISOString())}</span>
        </span>
      )}
      <IconButton
        icon={RefreshCw}
        label={demo ? "Refresh, simulates new events" : "Refresh"}
        spinning={asked && fetching}
        disabled={asked}
        onClick={() => void refresh()}
      />
    </div>
  );
}
