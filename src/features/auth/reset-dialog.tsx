"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { useServiceMutation } from "@/hooks/queries";
import { fieldErrors, resetSchema } from "@/validation";
import { AuthProblem } from "./auth-problem";

interface ResetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** What was already typed into the sign-in form. */
  email: string;
}

export function ResetDialog({ open, onOpenChange, email }: ResetDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Reset your password"
      description="We send instructions to your email address."
    >
      {/* Mounted per opening, so it always starts with the current address. */}
      <ResetForm initialEmail={email} onClose={() => onOpenChange(false)} />
    </Dialog>
  );
}

function ResetForm({ initialEmail, onClose }: { initialEmail: string; onClose: () => void }) {
  const [email, setEmail] = useState(initialEmail);
  const [submitted, setSubmitted] = useState(false);
  const request = useServiceMutation((service, input: { email: string }) => service.auth.requestPasswordReset(input));
  const checked = resetSchema.safeParse({ email });

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (checked.success && !request.isPending) request.mutate(checked.data);
  }

  if (request.isSuccess) {
    return (
      <div className="grid gap-4">
        <Notice title="Check your inbox" live>
          If an account exists for <span className="break-all text-ink">{request.variables.email}</span>, instructions
          are on their way.
        </Notice>
        <Notice tone="demo" title="Demonstration only">
          No email was sent, and no password was changed.
        </Notice>
        <Button className="justify-self-end" onClick={onClose}>
          Back to sign-in
        </Button>
      </div>
    );
  }
  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      {request.error && <AuthProblem error={request.error} />}
      <Field
        label="Email address"
        required
        error={submitted && !checked.success ? fieldErrors(checked.error).email : undefined}
      >
        <Input
          type="email"
          autoComplete="username"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </Field>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={request.isPending}>
          Send instructions
        </Button>
      </div>
    </form>
  );
}
