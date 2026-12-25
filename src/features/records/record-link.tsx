"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { usePreview, type RecordRef } from "@/state/preview";

/** Opens another record in the panel beside the page. */
export function RecordLink({ record, className, children }: { record: RecordRef; className?: string; children: ReactNode }) {
  const show = usePreview((state) => state.show);
  return (
    <button
      type="button"
      onClick={() => show(record)}
      className={cn(
        "rounded-sm text-left text-accent underline decoration-accent/40 underline-offset-3 hover:decoration-accent pointer-coarse:min-h-11",
        className,
      )}
    >
      {children}
    </button>
  );
}
