import { cn } from "@/lib/cn";

/**
 * An "R" whose bowl is an eye: a hollow ring that observes, and a solid centre
 * that confirms. The same rule, hollow versus solid, runs through every status.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("size-6", className)}>
      <rect width="24" height="24" rx="5.5" className="fill-accent-fill" />
      <g fill="none" stroke="#fff" strokeWidth="2.25" strokeLinecap="round">
        <path d="M7.4 18.4V10" />
        <circle cx="12.4" cy="10" r="5" />
        <path d="m13.6 15.2 3.2 3.2" />
      </g>
      <circle cx="12.4" cy="10" r="1.75" fill="#fff" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className="size-7 shrink-0" />
      <span className="grid leading-none">
        <span className="text-panel tracking-tight">Rexal</span>
        <span className="text-caption text-muted">Security Center</span>
      </span>
    </span>
  );
}
