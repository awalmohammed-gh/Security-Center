"use client";

import { useQuery } from "@tanstack/react-query";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, PasswordInput, Switch } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import { roleLabel } from "@/domain/labels";
import { queries } from "@/hooks/queries";
import { useCountdown } from "@/hooks/use-countdown";
import { useDemo } from "@/hooks/use-demo";
import type { SignedOutReason } from "@/services/contracts";
import { toServiceError } from "@/services/errors";
import { fieldErrors, signInSchema } from "@/validation";
import { AuthFrame } from "./auth-frame";
import { AuthGate } from "./auth-gate";
import { AuthProblem } from "./auth-problem";
import { ResetDialog } from "./reset-dialog";
import { useAuthStep } from "./use-auth-step";

export function LoginView() {
  return (
    <AuthGate needs="signed_out">
      <Login />
    </AuthGate>
  );
}

const REASONS: Record<SignedOutReason, { title: string; text?: string; tone?: "warning" }> = {
  signed_out: { title: "You are signed out" },
  expired: { title: "Your sign-in has ended", text: "Sign in again to continue where you were.", tone: "warning" },
  challenge_expired: { title: "The code was not entered in time", text: "Start again.", tone: "warning" },
  too_many_codes: { title: "Too many wrong codes", text: "Start again with your password.", tone: "warning" },
};

function Login() {
  const { data: session } = useQuery(queries.signIn());
  const signIn = useAuthStep((auth, input: { email: string; password: string }) => auth.signIn(input));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [resetting, setResetting] = useState(false);
  const wait = useCountdown((signIn.error && toServiceError(signIn.error).retryAfterSeconds) || 0);
  const passwordRef = useRef<HTMLInputElement>(null);

  const checked = signInSchema.safeParse({ email, password });
  const errors = submitted && !checked.success ? fieldErrors(checked.error) : {};
  const reason = session?.status === "signed_out" ? session.reason : undefined;

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (!checked.success || signIn.isPending || wait > 0) return;
    signIn.mutate(checked.data, {
      onError: (error) => {
        if (toServiceError(error).code !== "validation") return;
        setPassword("");
        setSubmitted(false);
        passwordRef.current?.focus();
      },
    });
  }

  return (
    <AuthFrame
      title="Sign in"
      description="Use your administrator account. You will be asked for a second factor."
      demo={
        <DemoAccounts
          onPick={(account) => {
            setEmail(account.email);
            setPassword(account.password);
            signIn.reset();
          }}
        />
      }
    >
      <form onSubmit={submit} noValidate className="grid gap-4">
        {signIn.error ? (
          <AuthProblem error={signIn.error} />
        ) : (
          reason && (
            <Notice tone={REASONS[reason].tone} title={REASONS[reason].title} live>
              {REASONS[reason].text}
            </Notice>
          )
        )}
        <Field label="Email address" required error={errors.email}>
          <Input
            type="email"
            name="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </Field>
        <Field label="Password" required error={errors.password}>
          <PasswordInput
            ref={passwordRef}
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </Field>
        <Button
          type="submit"
          variant="primary"
          loading={signIn.isPending}
          disabledReason={wait > 0 ? "Too many attempts" : undefined}
        >
          {wait > 0 ? `Try again in ${wait} s` : "Sign in"}
        </Button>
        <Button variant="ghost" className="justify-self-center" onClick={() => setResetting(true)}>
          Forgot your password?
        </Button>
      </form>
      <ResetDialog open={resetting} onOpenChange={setResetting} email={email} />
    </AuthFrame>
  );
}

function DemoAccounts({ onPick }: { onPick: (account: { email: string; password: string }) => void }) {
  const demo = useDemo();
  const [picked, setPicked] = useState<string>();
  if (!demo) return null;
  const { accounts, password } = demo.signIn;
  return (
    <Notice tone="demo" title="This is a demonstration">
      <p>The sign-in is simulated and protects nothing. Choose a made-up account, and never enter a real password.</p>
      <div className="mt-3 grid gap-3">
        <Select
          label="Demonstration account"
          placeholder="Fill in an account…"
          value={picked}
          onValueChange={(email) => {
            setPicked(email);
            onPick({ email, password });
          }}
          options={accounts.map(({ email, name, role, note }) => ({
            value: email,
            label: name,
            description: note ?? roleLabel[role],
          }))}
        />
        <Switch
          label="Simulate an outage"
          checked={demo.fault === "unavailable"}
          onCheckedChange={(on) => demo.setFault(on ? "unavailable" : "none")}
        />
      </div>
    </Notice>
  );
}
