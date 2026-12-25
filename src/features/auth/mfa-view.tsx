"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { Mono } from "@/components/ui/text";
import { queries } from "@/hooks/queries";
import { useDemo } from "@/hooks/use-demo";
import type { SecondFactor } from "@/services/contracts";
import { secondFactorSchema } from "@/validation";
import { AuthFrame } from "./auth-frame";
import { AuthGate } from "./auth-gate";
import { AuthProblem } from "./auth-problem";
import { useAuthStep, useSignOut } from "./use-auth-step";

export function MfaView() {
  return (
    <AuthGate needs="mfa_required">
      <SecondFactorForm />
    </AuthGate>
  );
}

const METHODS = {
  authenticator: {
    description: "Open your authenticator app and enter the code it shows for Rexal Security Center.",
    label: "6-digit code",
    other: "Use a recovery code instead",
  },
  recovery_code: {
    description: "Enter one of the recovery codes you saved when you set up your second factor. Each works once.",
    label: "Recovery code",
    other: "Use your authenticator app instead",
  },
} as const;

function SecondFactorForm() {
  const demo = useDemo();
  const { data: session } = useQuery(queries.signIn());
  const verify = useAuthStep((auth, input: { method: SecondFactor; code: string }) => auth.verify(input));
  const leave = useSignOut();
  const [method, setMethod] = useState<SecondFactor>("authenticator");
  const [code, setCode] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const { description, label, other } = METHODS[method];
  const checked = secondFactorSchema[method].safeParse(code);
  const byApp = method === "authenticator";

  function start(nextMethod: SecondFactor, nextCode = "") {
    setMethod(nextMethod);
    setCode(nextCode);
    setSubmitted(false);
    inputRef.current?.focus();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (!checked.success || verify.isPending) return;
    verify.mutate({ method, code: checked.data }, { onError: () => start(method) });
  }

  return (
    <AuthFrame
      title="Confirm it is you"
      description={description}
      demo={
        demo && (
          <Notice
            tone="demo"
            title="This is a demonstration"
            action={
              <Button size="sm" onClick={() => start(method, byApp ? demo.signIn.code : demo.signIn.recoveryCode)}>
                Fill in
              </Button>
            }
          >
            The code is always <Mono className="text-ink">{byApp ? demo.signIn.code : demo.signIn.recoveryCode}</Mono>
          </Notice>
        )
      }
    >
      <form onSubmit={submit} noValidate className="grid gap-4">
        {verify.error && <AuthProblem error={verify.error} />}
        <Field
          label={label}
          required
          hint={session?.status === "mfa_required" ? `Signing in as ${session.email}` : undefined}
          error={submitted && !checked.success ? checked.error.issues[0].message : undefined}
        >
          <Input
            ref={inputRef}
            // The visitor came here to do exactly this, straight from the password.
            autoFocus
            name="code"
            autoComplete="one-time-code"
            inputMode={byApp ? "numeric" : "text"}
            autoCapitalize="characters"
            spellCheck={false}
            className="h-11 font-mono text-section tracking-[0.2em]"
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
        </Field>
        <Button type="submit" variant="primary" loading={verify.isPending}>
          Confirm
        </Button>
        <div className="flex flex-wrap justify-between gap-2">
          <Button variant="ghost" icon={ArrowLeft} loading={leave.isPending} onClick={() => leave.mutate()} className="-ml-3">
            Back
          </Button>
          <Button
            variant="ghost"
            className="-mr-3"
            onClick={() => {
              verify.reset();
              start(byApp ? "recovery_code" : "authenticator");
            }}
          >
            {other}
          </Button>
        </div>
        {!byApp && (
          <p className="text-caption text-muted">
            Lost both? A Platform Owner has to confirm who you are and reset your second factor.
          </p>
        )}
      </form>
    </AuthFrame>
  );
}
