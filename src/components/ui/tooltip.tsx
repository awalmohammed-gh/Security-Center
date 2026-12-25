"use client";

import { CircleHelp } from "lucide-react";
import { Popover, Tooltip as TooltipPrimitive } from "radix-ui";
import type { ReactNode } from "react";
import { POPOVER } from "./styles";
import { cn } from "@/lib/cn";

interface TooltipProps {
  /** Short supporting text. Without it the child is rendered on its own. */
  content?: ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  children: ReactNode;
}

export function Tooltip({ content, side = "top", children }: TooltipProps) {
  if (!content) return children;
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          sideOffset={6}
          collisionPadding={8}
          className={cn(POPOVER, "z-70 max-w-72 px-2.5 py-1.5 text-caption text-ink")}
        >
          {content}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

/** An explanation that opens on click, because touch screens cannot hover. */
export function HelpTip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={`Help: ${label}`}
        className="inline-grid size-5 shrink-0 place-items-center rounded-full text-muted hover:text-ink pointer-coarse:size-9"
      >
        <CircleHelp className="size-3.5" aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={6}
          collisionPadding={12}
          className={cn(POPOVER, "z-60 max-w-80 p-3 text-data text-secondary")}
        >
          <p className="mb-1 font-medium text-ink">{label}</p>
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
