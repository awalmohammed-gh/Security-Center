"use client";

import type { LucideIcon } from "lucide-react";
import { Tabs as TabsPrimitive, ToggleGroup } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { CountBadge } from "./tag";
import { Tooltip } from "./tooltip";

interface TabsProps<T extends string> {
  label: string;
  value: T;
  onValueChange: (value: T) => void;
  tabs: { value: T; label: string; count?: number }[];
  /** The content of the selected tab. */
  children: ReactNode;
  className?: string;
}

export function Tabs<T extends string>({ label, value, onValueChange, tabs, children, className }: TabsProps<T>) {
  return (
    <TabsPrimitive.Root value={value} onValueChange={(next) => onValueChange(next as T)} className={className}>
      <TabsPrimitive.List aria-label={label} className="flex gap-1 overflow-x-auto border-b border-line px-1">
        {tabs.map((tab) => (
          <TabsPrimitive.Trigger
            key={tab.value}
            value={tab.value}
            className={cn(
              "-mb-px flex h-10 shrink-0 items-center gap-2 border-b-2 border-transparent px-3 text-data text-secondary",
              "-outline-offset-2 hover:text-ink pointer-coarse:h-11",
              "data-[state=active]:border-accent data-[state=active]:font-medium data-[state=active]:text-ink",
            )}
          >
            {tab.label}
            {tab.count !== undefined && <CountBadge>{tab.count}</CountBadge>}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
      <TabsPrimitive.Content value={value} className="pt-4 outline-offset-4">
        {children}
      </TabsPrimitive.Content>
    </TabsPrimitive.Root>
  );
}

interface SegmentedControlProps<T extends string> {
  label: string;
  value: T;
  onValueChange: (value: T) => void;
  /** With an icon, the label moves into a tooltip. Use that where space is short. */
  options: { value: T; label: string; icon?: LucideIcon }[];
}

/** Switches between two to four views of the same thing. */
export function SegmentedControl<T extends string>({
  label,
  value,
  onValueChange,
  options,
}: SegmentedControlProps<T>) {
  return (
    <ToggleGroup.Root
      type="single"
      aria-label={label}
      value={value}
      // Clicking the selected option would clear it, and one must always be selected.
      onValueChange={(next) => next && onValueChange(next as T)}
      className="inline-flex shrink-0 rounded-md border border-line bg-sunken p-0.5"
    >
      {options.map(({ value: key, label: name, icon: Icon }) => (
        <Tooltip key={key} content={Icon && name}>
          <ToggleGroup.Item
            value={key}
            aria-label={name}
            className={cn(
              "grid h-7 place-items-center rounded-sm px-2.5 text-label text-secondary transition-colors",
              "hover:text-ink pointer-coarse:h-10 pointer-coarse:min-w-11",
              // `aria-checked`, because the tooltip has a `data-state` of its own.
              "aria-checked:bg-raised aria-checked:text-ink aria-checked:shadow-[0_0_0_1px_var(--line)]",
            )}
          >
            {Icon ? <Icon className="size-4" aria-hidden /> : name}
          </ToggleGroup.Item>
        </Tooltip>
      ))}
    </ToggleGroup.Root>
  );
}
