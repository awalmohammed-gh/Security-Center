"use client";

import { CalendarRange, Check, ChevronDown } from "lucide-react";
import { Popover } from "radix-ui";
import { useState, type FormEvent } from "react";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import { PRESETS, parseCustomRange, toLocalInput, type TimeRange } from "@/lib/time-range";
import { Button } from "./button";
import { Field, Input } from "./field";
import { MENU_ITEM, POPOVER } from "./styles";

const label = (range: TimeRange) =>
  range.preset === "custom"
    ? `${formatDateTime(range.from)} – ${formatDateTime(range.to)}`
    : PRESETS.find((p) => p.id === range.preset)!.label;

interface TimeRangePickerProps {
  value: TimeRange;
  onValueChange: (value: TimeRange) => void;
}

export function TimeRangePicker({ value, onValueChange }: TimeRangePickerProps) {
  const [open, setOpen] = useState(false);
  const choose = (range: TimeRange) => {
    onValueChange(range);
    setOpen(false);
  };
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        className={cn(
          "inline-flex h-9 items-center gap-2 rounded-md border border-line-strong px-3 text-data text-ink",
          "hover:bg-hover pointer-coarse:h-11",
        )}
      >
        <CalendarRange className="size-4 text-secondary" aria-hidden />
        <span className="sr-only">Time range: </span>
        {label(value)}
        <ChevronDown className="size-4 text-muted" aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={4}
          collisionPadding={12}
          className={cn(POPOVER, "z-60 grid w-72 gap-1 p-1")}
        >
          <ul aria-label="Time range">
            {PRESETS.map((preset) => {
              const selected = preset.id === value.preset;
              return (
                <li key={preset.id}>
                  <button
                    type="button"
                    aria-current={selected || undefined}
                    onClick={() => choose({ preset: preset.id })}
                    className={cn(MENU_ITEM, "w-full justify-between hover:bg-hover focus-visible:outline-2")}
                  >
                    {preset.label}
                    {selected && <Check className="size-4 text-accent" aria-hidden />}
                  </button>
                </li>
              );
            })}
          </ul>
          <CustomRange value={value} onApply={choose} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function CustomRange({ value, onApply }: { value: TimeRange; onApply: (range: TimeRange) => void }) {
  const custom = value.preset === "custom" ? value : undefined;
  const [from, setFrom] = useState(custom ? toLocalInput(custom.from) : "");
  const [to, setTo] = useState(custom ? toLocalInput(custom.to) : "");
  const [errors, setErrors] = useState<{ from?: string; to?: string }>({});

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = parseCustomRange(from, to);
    if ("errors" in result) setErrors(result.errors);
    else onApply(result.range);
  };
  return (
    <form onSubmit={submit} noValidate className="grid gap-3 border-t border-line p-2 pt-3">
      <p className="text-label text-secondary">Custom range, in your local time</p>
      <Field label="From" required error={errors.from}>
        <Input type="datetime-local" value={from} onChange={(event) => setFrom(event.target.value)} />
      </Field>
      <Field label="To" required error={errors.to}>
        <Input type="datetime-local" value={to} onChange={(event) => setTo(event.target.value)} />
      </Field>
      <Button type="submit" variant="primary">
        Apply range
      </Button>
    </form>
  );
}
