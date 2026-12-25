"use client";

import { Check, ChevronDown, type LucideIcon } from "lucide-react";
import { DropdownMenu, Select as SelectPrimitive } from "radix-ui";
import { cn } from "@/lib/cn";
import { useField } from "./field";
import { CONTROL, MENU_ITEM, POPOVER } from "./styles";
import { CountBadge } from "./tag";

export interface Option<T extends string> {
  value: T;
  label: string;
  description?: string;
  icon?: LucideIcon;
}

interface SelectProps<T extends string> {
  value: T | undefined;
  onValueChange: (value: T) => void;
  options: Option<T>[];
  placeholder?: string;
  /** Accessible name. Leave it out inside a `Field`, which already has a label. */
  label?: string;
  className?: string;
}

export function Select<T extends string>({
  value,
  onValueChange,
  options,
  placeholder = "Choose…",
  label,
  className,
}: SelectProps<T>) {
  return (
    <SelectPrimitive.Root value={value ?? ""} onValueChange={(next) => onValueChange(next as T)}>
      <SelectPrimitive.Trigger
        aria-label={label}
        className={cn(
          CONTROL,
          "flex items-center justify-between gap-2 text-left data-[placeholder]:text-muted",
          className,
        )}
        {...useField()}
      >
        <span className="min-w-0 truncate">
          <SelectPrimitive.Value placeholder={placeholder} />
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted" aria-hidden />
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={4}
          collisionPadding={8}
          className={cn(
            POPOVER,
            "z-60 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) p-1",
          )}
        >
          <SelectPrimitive.Viewport>
            {options.map(({ value: key, label: text, description, icon: Icon }) => (
              <SelectPrimitive.Item key={key} value={key} className={cn(MENU_ITEM, "justify-between gap-4")}>
                <span className="grid">
                  <SelectPrimitive.ItemText>
                    {/* The trigger shows a copy of this, and has to be able to shorten it. */}
                    <span className="flex min-w-0 items-center gap-2">
                      {Icon && <Icon className="size-4 shrink-0 text-secondary" aria-hidden />}
                      <span className="truncate">{text}</span>
                    </span>
                  </SelectPrimitive.ItemText>
                  {description && <span className="text-caption text-muted">{description}</span>}
                </span>
                <SelectPrimitive.ItemIndicator>
                  <Check className="size-4 text-accent" aria-hidden />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}

interface MultiSelectProps<T extends string> {
  label: string;
  options: Option<T>[];
  value: T[];
  onValueChange: (value: T[]) => void;
}

/** A filter that accepts several values. Nothing selected means no restriction. */
export function MultiSelect<T extends string>({ label, options, value, onValueChange }: MultiSelectProps<T>) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        className={cn(
          "inline-flex h-9 shrink-0 items-center gap-2 rounded-md border border-line-strong px-3 text-data text-ink",
          "hover:bg-hover pointer-coarse:h-11",
          value.length > 0 && "border-accent bg-accent-soft",
        )}
      >
        {label}
        {value.length > 0 && <CountBadge tone="accent">{value.length}</CountBadge>}
        <ChevronDown className="size-4 text-muted" aria-hidden />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={4}
          collisionPadding={8}
          className={cn(
            POPOVER,
            "z-60 max-h-(--radix-dropdown-menu-content-available-height) min-w-52 overflow-y-auto p-1",
          )}
        >
          {options.map(({ value: key, label: text, icon: Icon }) => {
            const checked = value.includes(key);
            return (
              <DropdownMenu.CheckboxItem
                key={key}
                checked={checked}
                // Keeps the menu open, so several values can be picked in a row.
                onSelect={(event) => event.preventDefault()}
                onCheckedChange={(next) => onValueChange(next ? [...value, key] : value.filter((v) => v !== key))}
                className={MENU_ITEM}
              >
                <span
                  className={cn(
                    "grid size-4 shrink-0 place-items-center rounded-sm border border-line-strong text-on-fill",
                    checked && "border-accent-fill bg-accent-fill",
                  )}
                >
                  {checked && <Check className="size-3" strokeWidth={3} aria-hidden />}
                </span>
                {Icon && <Icon className="size-4 text-secondary" aria-hidden />}
                {text}
              </DropdownMenu.CheckboxItem>
            );
          })}
          {value.length > 0 && (
            <>
              <DropdownMenu.Separator className="my-1 h-px bg-line" />
              <DropdownMenu.Item className={cn(MENU_ITEM, "text-secondary")} onSelect={() => onValueChange([])}>
                Clear selection
              </DropdownMenu.Item>
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
