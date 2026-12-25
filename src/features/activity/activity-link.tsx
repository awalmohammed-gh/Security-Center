"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useScope } from "@/hooks/queries";
import { rangeSince } from "@/lib/time-range";
import { usePreview } from "@/state/preview";
import { activityHref, type ActivityLinkFilters } from "./event-filters";

interface ActivityLinkProps {
  filters: ActivityLinkFilters;
  applicationId: string;
  /** The oldest record that must be visible there. */
  since: string;
  className?: string;
  children: ReactNode;
}

/** Opens Live Activity with a filter, on the right application and with a time range that shows the records. */
export function ActivityLink({ filters, applicationId, since, className, children }: ActivityLinkProps) {
  const { setScope, setTimeRange } = useScope();
  const close = usePreview((state) => state.close);
  return (
    <Link
      href={activityHref(filters)}
      className={className}
      onNavigate={() => {
        setScope(applicationId);
        setTimeRange(rangeSince(since));
        close();
      }}
    >
      {children}
    </Link>
  );
}
