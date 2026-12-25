"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useNow } from "@/hooks/use-now";
import { cn } from "@/lib/cn";
import { formatDateTime, formatFullDateTime, formatRelative } from "@/lib/format";
import { toast } from "@/state/toasts";
import { IconButton } from "./button";

/** Addresses, identifiers and endpoints. Fixed width, so similar values are easy to compare. */
export function Mono({ className, children }: { className?: string; children: ReactNode }) {
  return <span className={cn("font-mono text-data break-all", className)}>{children}</span>;
}

/** A technical value with a button that copies it. */
export function Copyable({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      toast({ tone: "error", title: "Could not copy", description: "Select the text and copy it instead." });
    }
  };
  return (
    <span className="inline-flex items-center gap-1">
      <Mono>{value}</Mono>
      <IconButton
        icon={copied ? Check : Copy}
        label={copied ? "Copied" : `Copy ${label}`}
        size="sm"
        // The larger touch target must not push the lines of a list apart.
        className={cn("size-6 pointer-coarse:-my-3", copied && "text-ok")}
        onClick={copy}
      />
      <span role="status" className="sr-only">
        {copied && "Copied"}
      </span>
    </span>
  );
}

/** Exact local time. Hovering shows the year and time zone, `full` always does. Only for data loaded in the browser. */
export function Timestamp({ iso, full, className }: { iso: string; full?: boolean; className?: string }) {
  return (
    <time
      dateTime={iso}
      title={formatFullDateTime(iso)}
      className={cn("font-mono text-data", !full && "whitespace-nowrap", className)}
    >
      {full ? formatFullDateTime(iso) : formatDateTime(iso)}
    </time>
  );
}

/** "3 hr. ago", kept up to date. Hovering shows the exact time. */
export function RelativeTime({ iso, className }: { iso: string; className?: string }) {
  const now = useNow();
  return (
    <time dateTime={iso} title={formatFullDateTime(iso)} className={cn("whitespace-nowrap", className)}>
      {formatRelative(iso, now)}
    </time>
  );
}
