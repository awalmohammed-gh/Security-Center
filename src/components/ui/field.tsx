"use client";

import { Check, CircleAlert, Eye, EyeOff, Minus, Search, X } from "lucide-react";
import {
  Checkbox as CheckboxPrimitive,
  RadioGroup as RadioPrimitive,
  Switch as SwitchPrimitive,
} from "radix-ui";
import { createContext, use, useId, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { CONTROL } from "./styles";

/* ── Field ──────────────────────────────────────────────────────────────── */

interface FieldInfo {
  id: string;
  "aria-describedby": string | undefined;
  "aria-invalid": true | undefined;
  "aria-required": true | undefined;
}

const FieldContext = createContext<Partial<FieldInfo>>({});

/** Attributes that connect a control to the label, hint and error of its `Field`. */
export const useField = () => use(FieldContext);

interface FieldProps {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}

/** Label, hint and error message around one control. */
export function Field({ label, hint, error, required, className, children }: FieldProps) {
  const id = useId();
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ");
  return (
    <FieldContext
      value={{
        id,
        "aria-describedby": describedBy || undefined,
        "aria-invalid": error ? true : undefined,
        "aria-required": required || undefined,
      }}
    >
      <div className={cn("grid grid-cols-1 content-start gap-1.5", className)}>
        <label htmlFor={id} className="text-label text-secondary">
          {label}
          {!required && <span className="font-normal text-muted"> (optional)</span>}
        </label>
        {children}
        {error && (
          <p id={`${id}-error`} role="alert" className="flex gap-1.5 text-caption text-crit">
            <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {error}
          </p>
        )}
        {hint && (
          <p id={`${id}-hint`} className="text-caption text-muted">
            {hint}
          </p>
        )}
      </div>
    </FieldContext>
  );
}

/* ── Text ───────────────────────────────────────────────────────────────── */

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input autoComplete="off" className={cn(CONTROL, className)} {...useField()} {...props} />;
}

/** A password field whose content can be checked before it is sent. */
export function PasswordInput(props: Omit<ComponentProps<"input">, "type" | "className">) {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <div className="relative">
      <Input {...props} type={shown ? "text" : "password"} spellCheck={false} className="pr-11" />
      <button
        type="button"
        aria-label={shown ? "Hide password" : "Show password"}
        onClick={() => setShown(!shown)}
        className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-md text-muted hover:text-ink pointer-coarse:w-11"
      >
        <Icon className="size-4" aria-hidden />
      </button>
    </div>
  );
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      rows={3}
      className={cn(CONTROL, "h-auto min-h-18 py-2 pointer-coarse:h-auto", className)}
      {...useField()}
      {...props}
    />
  );
}

interface SearchInputProps extends Omit<ComponentProps<"input">, "value" | "onChange" | "type"> {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
}

export function SearchInput({ label, value, onValueChange, className, ...props }: SearchInputProps) {
  return (
    <div role="search" className={cn("relative", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <input
        type="search"
        aria-label={label}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        className={cn(CONTROL, "px-8.5 [&::-webkit-search-cancel-button]:hidden")}
        {...props}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onValueChange("")}
          className="absolute inset-y-0 right-0 grid w-9 place-items-center text-muted hover:text-ink pointer-coarse:w-11"
        >
          <X className="size-3.5" aria-hidden />
        </button>
      )}
    </div>
  );
}

/* ── Choices ────────────────────────────────────────────────────────────── */

interface LabelledProps {
  label: string;
  description?: string;
}

/**
 * A control and its text as one target, so anywhere on the row can be tapped.
 * The description is announced after the name instead of as part of it.
 */
function LabelledControl({
  label,
  description,
  className,
  children,
}: LabelledProps & {
  className: string;
  children: (names: { "aria-labelledby": string; "aria-describedby"?: string }) => ReactNode;
}) {
  const id = useId();
  return (
    <label className={cn("flex cursor-pointer items-start pointer-coarse:min-h-11 pointer-coarse:items-center", className)}>
      {children({ "aria-labelledby": `${id}-label`, "aria-describedby": description && `${id}-description` })}
      <span className="grid min-w-0">
        <span id={`${id}-label`} className="text-data text-ink">
          {label}
        </span>
        {description && (
          <span id={`${id}-description`} className="text-caption text-muted">
            {description}
          </span>
        )}
      </span>
    </label>
  );
}

export function Checkbox({
  label,
  description,
  ...props
}: LabelledProps & ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <LabelledControl label={label} description={description} className="gap-2.5">
      {(names) => (
        <CheckboxPrimitive.Root
          className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-sm border border-line-strong bg-field text-on-fill data-[state=checked]:border-accent-fill data-[state=checked]:bg-accent-fill data-[state=indeterminate]:border-accent-fill data-[state=indeterminate]:bg-accent-fill"
          {...names}
          {...props}
        >
          <CheckboxPrimitive.Indicator className="group">
            <Check className="size-3 group-data-[state=indeterminate]:hidden" strokeWidth={3} aria-hidden />
            <Minus className="hidden size-3 group-data-[state=indeterminate]:block" strokeWidth={3} aria-hidden />
          </CheckboxPrimitive.Indicator>
        </CheckboxPrimitive.Root>
      )}
    </LabelledControl>
  );
}

export function Switch({
  label,
  description,
  ...props
}: LabelledProps & ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <LabelledControl label={label} description={description} className="flex-row-reverse justify-between gap-4">
      {(names) => (
        <SwitchPrimitive.Root
          className="h-5 w-9 shrink-0 rounded-full border border-line-strong bg-sunken p-px transition-colors data-[state=checked]:border-accent-fill data-[state=checked]:bg-accent-fill"
          {...names}
          {...props}
        >
          <SwitchPrimitive.Thumb className="block size-4 rounded-full bg-secondary transition-transform data-[state=checked]:translate-x-4 data-[state=checked]:bg-on-fill" />
        </SwitchPrimitive.Root>
      )}
    </LabelledControl>
  );
}

interface ChoiceGroupProps<T extends string> {
  label: string;
  value: T;
  onValueChange: (value: T) => void;
  options: { value: T; label: string; description?: string; disabled?: boolean }[];
}

/** One choice out of a few, when each needs a sentence of explanation. */
export function ChoiceGroup<T extends string>({ label, value, onValueChange, options }: ChoiceGroupProps<T>) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <span id={id} className="text-label text-secondary">
        {label}
      </span>
      <RadioPrimitive.Root
        aria-labelledby={id}
        value={value}
        onValueChange={(next) => onValueChange(next as T)}
        className="grid gap-2"
      >
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              "flex cursor-pointer items-start gap-2.5 rounded-md border border-line p-3",
              "hover:border-line-strong has-data-[state=checked]:border-accent has-data-[state=checked]:bg-accent-soft",
              option.disabled && "cursor-not-allowed opacity-60",
            )}
          >
            <RadioPrimitive.Item
              value={option.value}
              disabled={option.disabled}
              className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border border-line-strong bg-field data-[state=checked]:border-accent-fill data-[state=checked]:bg-accent-fill"
            >
              <RadioPrimitive.Indicator className="size-1.5 rounded-full bg-on-fill" />
            </RadioPrimitive.Item>
            <span className="grid gap-0.5">
              <span className="text-data text-ink">{option.label}</span>
              {option.description && <span className="text-caption text-secondary">{option.description}</span>}
            </span>
          </label>
        ))}
      </RadioPrimitive.Root>
    </div>
  );
}
