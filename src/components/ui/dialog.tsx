"use client";

import { X } from "lucide-react";
import { AlertDialog, Dialog as DialogPrimitive } from "radix-ui";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/cn";
import { describeError } from "@/services/errors";
import { reasonSchema } from "@/validation";
import { Button, IconButton } from "./button";
import { Field, Input, Textarea } from "./field";
import { Notice } from "./notice";

const OVERLAY = "fixed inset-0 z-50 bg-overlay animate-fade-in";

/** Centred on large screens. Attached to the bottom edge on phones, within reach of the thumb. */
const FRAME =
  "fixed z-50 flex flex-col border border-line bg-surface shadow-pop outline-none " +
  "max-sm:inset-x-0 max-sm:bottom-0 max-sm:max-h-[92dvh] max-sm:animate-rise-in max-sm:rounded-t-xl " +
  "sm:inset-0 sm:m-auto sm:h-fit sm:max-h-[calc(100dvh-4rem)] sm:w-full sm:animate-pop-in sm:rounded-xl";

const FOOTER = "flex shrink-0 flex-wrap justify-end gap-2 border-t border-line px-5 py-3";

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  children: ReactNode;
}

export function Dialog({ open, onOpenChange, title, description, footer, wide, children }: DialogProps) {
  const { onOpenAutoFocus, onCloseAutoFocus } = useDialogFocus();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className={OVERLAY} />
        <DialogPrimitive.Content
          data-covers-page
          onOpenAutoFocus={onOpenAutoFocus}
          onCloseAutoFocus={onCloseAutoFocus}
          className={cn(FRAME, wide ? "sm:max-w-3xl" : "sm:max-w-lg")}
          {...(!description && { "aria-describedby": undefined })}
        >
          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 py-4">
            <div className="grid gap-1">
              <DialogPrimitive.Title className="text-section">{title}</DialogPrimitive.Title>
              {description && (
                <DialogPrimitive.Description className="text-data text-secondary">
                  {description}
                </DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close asChild>
              <IconButton icon={X} label="Close" size="sm" className="-mt-0.5 -mr-1.5" />
            </DialogPrimitive.Close>
          </div>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
          {footer && <div className={FOOTER}>{footer}</div>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/* ── Confirmation ───────────────────────────────────────────────────────── */

interface ConfirmContent {
  title: string;
  /** What the action applies to: application, target and environment. */
  scope: ReactNode;
  effects: string[];
  reversibility: string;
  /** Further context, such as an approval or demonstration notice. */
  notice?: ReactNode;
  /** Further choices, such as a duration. Shown before the reason. */
  fields?: ReactNode;
  /** Must be typed to continue. For actions that affect more than one target. */
  confirmPhrase?: string;
  confirmLabel: string;
  tone?: "destructive" | "primary";
  /** Runs the action. The dialog stays open with an explanation if it throws. */
  onConfirm: (reason: string) => Promise<unknown>;
}

interface ConfirmDialogProps extends ConfirmContent {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Asks for a deliberate decision: what, where, with which effect, and why. */
export function ConfirmDialog({ open, onOpenChange, ...content }: ConfirmDialogProps) {
  const { onOpenAutoFocus, onCloseAutoFocus } = useDialogFocus();
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={OVERLAY} />
        <AlertDialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={onOpenAutoFocus}
          onCloseAutoFocus={onCloseAutoFocus}
          className={cn(FRAME, "sm:max-w-lg")}
        >
          {/* Mounted per opening, so a reopened dialog always starts empty. */}
          <ConfirmForm {...content} onDone={() => onOpenChange(false)} />
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

function ConfirmForm({
  title,
  scope,
  effects,
  reversibility,
  notice,
  fields,
  confirmPhrase,
  confirmLabel,
  tone = "destructive",
  onConfirm,
  onDone,
}: ConfirmContent & { onDone: () => void }) {
  const effectsId = useId();
  const [reason, setReason] = useState("");
  const [phrase, setPhrase] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<unknown>();

  const checked = reasonSchema.safeParse(reason);
  const reasonError = checked.success ? undefined : checked.error.issues[0].message;
  const phraseError =
    confirmPhrase && phrase.trim() !== confirmPhrase ? `Type “${confirmPhrase}” to continue.` : undefined;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (!checked.success || phraseError || pending) return;
    setPending(true);
    setFailure(undefined);
    try {
      await onConfirm(checked.data);
      onDone();
    } catch (error) {
      setFailure(error);
      setPending(false);
    }
  }

  const problem = failure === undefined ? undefined : describeError(failure);
  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-col">
      <AlertDialog.Title className="shrink-0 border-b border-line px-5 py-4 text-section">{title}</AlertDialog.Title>
      <div className="grid gap-4 overflow-y-auto px-5 py-4">
        {scope}
        <div className="grid gap-1.5">
          <h3 id={effectsId} className="text-label text-secondary">
            What will happen
          </h3>
          <ul aria-labelledby={effectsId} className="grid list-disc gap-1 pl-4 text-data marker:text-muted">
            {effects.map((effect) => (
              <li key={effect}>{effect}</li>
            ))}
          </ul>
          <p className="text-data text-secondary">{reversibility}</p>
        </div>
        {notice}
        {fields}
        <Field
          label="Reason"
          required
          hint="Kept in the audit log with your name."
          error={submitted ? reasonError : undefined}
        >
          <Textarea value={reason} onChange={(event) => setReason(event.target.value)} />
        </Field>
        {confirmPhrase && (
          <Field
            label={
              <>
                Type <span className="font-mono text-ink">{confirmPhrase}</span> to confirm
              </>
            }
            required
            error={submitted ? phraseError : undefined}
          >
            <Input value={phrase} onChange={(event) => setPhrase(event.target.value)} spellCheck={false} />
          </Field>
        )}
        {problem && (
          <Notice tone="error" title={problem.title} live>
            {problem.message} {problem.guidance}
          </Notice>
        )}
      </div>
      <div className={FOOTER}>
        <AlertDialog.Cancel asChild>
          <Button variant="ghost">Cancel</Button>
        </AlertDialog.Cancel>
        <Button type="submit" variant={tone} loading={pending}>
          {confirmLabel}
        </Button>
      </div>
    </form>
  );
}

/* ── Slide-out panel ────────────────────────────────────────────────────── */

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Identifies the record shown. When it changes, the panel starts at the top again. */
  recordId: string;
  title: ReactNode;
  /** Small text above the title, for example an identifier. */
  eyebrow?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}

/**
 * Details beside the list they came from. On large screens the page stays
 * usable, so picking another row swaps the content. On phones it fills the screen.
 */
export function Sheet({ open, onOpenChange, recordId, title, eyebrow, footer, children }: SheetProps) {
  const coversPage = useMediaQuery("(max-width: 767px)");
  const { onOpenAutoFocus, onCloseAutoFocus } = useDialogFocus();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange} modal={coversPage}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onOpenAutoFocus={onOpenAutoFocus}
          onCloseAutoFocus={onCloseAutoFocus}
          onInteractOutside={(event) => event.preventDefault()}
          className={cn(
            "fixed inset-y-0 right-0 z-40 flex w-full animate-slide-in flex-col border-l border-line bg-surface",
            "shadow-pop outline-none md:max-w-lg",
          )}
        >
          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 py-4">
            <div className="grid min-w-0 gap-1">
              {eyebrow && <div className="text-caption text-muted">{eyebrow}</div>}
              <DialogPrimitive.Title className="text-section">{title}</DialogPrimitive.Title>
            </div>
            <DialogPrimitive.Close asChild>
              <IconButton icon={X} label="Close panel" size="sm" className="-mr-1.5" />
            </DialogPrimitive.Close>
          </div>
          <div key={recordId} className="flex-1 overflow-y-auto px-5 py-4">
            {children}
          </div>
          {footer && <div className={FOOTER}>{footer}</div>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
