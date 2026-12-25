"use client";

import { Check, type LucideIcon } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { MENU_ITEM, POPOVER } from "./styles";

interface MenuProps {
  /** The button that opens the menu. */
  trigger: ReactNode;
  align?: "start" | "end";
  children: ReactNode;
}

export function Menu({ trigger, align = "end", children }: MenuProps) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={align}
          sideOffset={4}
          collisionPadding={8}
          className={cn(
            POPOVER,
            "z-60 max-h-(--radix-dropdown-menu-content-available-height) min-w-52 overflow-y-auto p-1",
          )}
        >
          {children}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

interface MenuItemProps {
  icon?: LucideIcon;
  destructive?: boolean;
  /** Shown under the label. Use it to say why an item is unavailable. */
  hint?: string;
  disabled?: boolean;
  onSelect: () => void;
  children: ReactNode;
}

export function MenuItem({ icon: Icon, destructive, hint, disabled, onSelect, children }: MenuItemProps) {
  return (
    <DropdownMenu.Item
      disabled={disabled}
      onSelect={onSelect}
      className={cn(MENU_ITEM, destructive && !disabled && "text-crit")}
    >
      {Icon && <Icon className={cn("size-4 shrink-0", !destructive && "text-secondary")} aria-hidden />}
      <span className="grid">
        {children}
        {hint && <span className="text-caption text-muted">{hint}</span>}
      </span>
    </DropdownMenu.Item>
  );
}

export const MenuSeparator = () => <DropdownMenu.Separator className="my-1 h-px bg-line" />;

export const MenuLabel = ({ children }: { children: ReactNode }) => (
  <DropdownMenu.Label className="px-2 pt-2 pb-1 text-label text-muted">{children}</DropdownMenu.Label>
);

interface MenuChoiceProps<T extends string> {
  value: T;
  onValueChange: (value: T) => void;
  options: { value: T; label: string; hint?: string; icon?: LucideIcon }[];
}

export function MenuChoice<T extends string>({ value, onValueChange, options }: MenuChoiceProps<T>) {
  return (
    <DropdownMenu.RadioGroup value={value} onValueChange={(next) => onValueChange(next as T)}>
      {options.map(({ value: key, label, hint, icon: Icon }) => (
        <DropdownMenu.RadioItem key={key} value={key} className={MENU_ITEM}>
          {Icon && <Icon className="size-4 shrink-0 text-secondary" aria-hidden />}
          <span className="grid flex-1">
            {label}
            {hint && <span className="text-caption text-muted">{hint}</span>}
          </span>
          <DropdownMenu.ItemIndicator>
            <Check className="size-4 text-accent" aria-hidden />
          </DropdownMenu.ItemIndicator>
        </DropdownMenu.RadioItem>
      ))}
    </DropdownMenu.RadioGroup>
  );
}
