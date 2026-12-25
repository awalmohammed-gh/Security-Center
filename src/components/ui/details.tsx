import { type ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Label and value pairs. Values that are missing are left out instead of shown empty. */
export function Properties({ items, className }: { items: [label: string, value: ReactNode][]; className?: string }) {
  return (
    <dl className={cn("grid gap-x-4 gap-y-2 text-data sm:grid-cols-[9rem_1fr]", className)}>
      {items
        .filter(([, value]) => value !== undefined && value !== null && value !== "")
        .map(([label, value]) => (
          <div key={label} className="grid gap-x-4 sm:col-span-2 sm:grid-cols-subgrid">
            <dt className="text-muted">{label}</dt>
            <dd className="min-w-0 break-words text-ink">{value}</dd>
          </div>
        ))}
    </dl>
  );
}

/** Initials instead of a photo, so no image has to be stored or fetched. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const words = name.trim().split(/\s+/);
  const initials = [words[0], words.length > 1 ? words.at(-1) : ""].map((word) => word?.[0] ?? "").join("");
  return (
    <span
      aria-hidden
      className={cn(
        "inline-grid size-7 shrink-0 place-items-center rounded-full border border-line bg-raised text-label text-secondary uppercase",
        className,
      )}
    >
      {initials}
    </span>
  );
}
