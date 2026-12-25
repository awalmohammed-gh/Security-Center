"use client";

import { LoaderCircle, type LucideIcon } from "lucide-react";
import { Slot } from "radix-ui";
import type { ComponentProps, MouseEvent } from "react";
import { cn } from "@/lib/cn";
import { Tooltip } from "./tooltip";

const VARIANTS = {
  primary: "bg-accent-fill text-on-fill hover:bg-accent-fill-hover",
  secondary: "border border-line bg-raised text-ink hover:border-line-strong",
  outline: "border border-line-strong text-ink hover:bg-hover",
  ghost: "text-secondary hover:bg-hover hover:text-ink",
  destructive: "bg-danger-fill text-on-fill hover:bg-danger-fill-hover",
} as const;

const SIZES = {
  sm: "h-7 gap-1.5 px-2.5 text-label",
  md: "h-9 gap-2 px-3.5 text-data",
} as const;

const BASE =
  "inline-flex shrink-0 items-center justify-center rounded-md font-medium whitespace-nowrap transition-colors " +
  "aria-disabled:cursor-not-allowed aria-disabled:opacity-55 pointer-coarse:min-h-11";

interface ButtonProps extends Omit<ComponentProps<"button">, "disabled"> {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  icon?: LucideIcon;
  loading?: boolean;
  /**
   * Why the button cannot be used right now. It stays focusable, so keyboard
   * and screen reader users can find out as well.
   */
  disabledReason?: string;
  /** Gives the look of a button to the child, for example a link. */
  asChild?: boolean;
}

export function Button({
  variant = "secondary",
  size = "md",
  icon: Icon,
  loading = false,
  disabledReason,
  asChild = false,
  type = "button",
  className,
  children,
  onClick,
  ...props
}: ButtonProps) {
  const classes = cn(BASE, VARIANTS[variant], SIZES[size], className);
  const symbol = loading ? (
    <LoaderCircle className="size-4 animate-spin" aria-hidden />
  ) : (
    Icon && <Icon className="size-4" aria-hidden />
  );

  if (asChild) {
    return (
      <Slot.Root className={classes} {...props}>
        {symbol}
        <Slot.Slottable>{children}</Slot.Slottable>
      </Slot.Root>
    );
  }

  const inactive = loading || disabledReason !== undefined;
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (inactive) event.preventDefault();
    else onClick?.(event);
  };
  return (
    <Tooltip content={disabledReason}>
      <button
        type={type}
        className={classes}
        aria-disabled={inactive || undefined}
        aria-busy={loading || undefined}
        onClick={handleClick}
        {...props}
      >
        {symbol}
        {children}
      </button>
    </Tooltip>
  );
}

interface IconButtonProps extends Omit<ComponentProps<"button">, "aria-label" | "children"> {
  icon: LucideIcon;
  /** Read by screen readers and shown as a tooltip. */
  label: string;
  size?: "sm" | "md";
  spinning?: boolean;
  side?: "top" | "right" | "bottom" | "left";
}

export function IconButton({
  icon: Icon,
  label,
  size = "md",
  spinning,
  side,
  disabled,
  className,
  onClick,
  ...props
}: IconButtonProps) {
  return (
    <Tooltip content={label} side={side}>
      <button
        type="button"
        aria-label={label}
        // Not `disabled`: a button that turns itself off, such as "Next page"
        // on the last page, would otherwise drop the keyboard focus.
        aria-disabled={disabled || undefined}
        onClick={(event) => (disabled ? event.preventDefault() : onClick?.(event))}
        className={cn(
          "inline-grid shrink-0 place-items-center rounded-md text-secondary transition-colors",
          "hover:bg-hover hover:text-ink pointer-coarse:size-11",
          "aria-disabled:cursor-not-allowed aria-disabled:opacity-40",
          size === "sm" ? "size-7" : "size-9",
          className,
        )}
        {...props}
      >
        <Icon className={cn("size-4", spinning && "animate-spin")} aria-hidden />
      </button>
    </Tooltip>
  );
}
