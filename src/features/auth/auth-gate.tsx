"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { LogoMark } from "@/components/brand/logo";
import { ErrorState } from "@/components/ui/states";
import { queries } from "@/hooks/queries";
import { returnPath, START_PAGE } from "@/lib/return-path";
import type { SignInSession } from "@/services/contracts";

/** The page that belongs to a sign-in state. Remembers where the visitor wanted to go. */
function pageFor(session: SignInSession): Route {
  // Read here and not with a hook: the address of an incident is unknown while the page is prepared in advance.
  const { pathname: from, search } = window.location;
  if (session.status === "signed_in") return returnPath(search);
  if (session.status === "mfa_required") return `/mfa${search}` as Route;
  if (from === "/mfa") return `/login${search}` as Route;
  // Leaving on purpose starts fresh next time. Being signed out does not.
  const forget = from === START_PAGE || session.reason === "signed_out";
  return (forget ? "/login" : `/login?next=${encodeURIComponent(from + search)}`) as Route;
}

/**
 * Shows its content only in the right sign-in state, and leads to the right
 * page otherwise. This decides what is displayed. It is not protection: the
 * service checks every request itself, and the real backend must as well.
 */
export function AuthGate({ needs, children }: { needs: SignInSession["status"]; children: ReactNode }) {
  const client = useQueryClient();
  const router = useRouter();
  // Asked again every minute, so a sign-in that ran out is noticed on an idle screen.
  const { data: session, error, refetch, isFetching } = useQuery({
    ...queries.signIn(),
    refetchInterval: 60_000,
  });

  useEffect(() => {
    if (!session || session.status === needs) return;
    if (session.status === "signed_out") {
      // The content is gone from the page by now. Drop the records behind it, too.
      client.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== "sign-in" });
    }
    router.replace(pageFor(session));
  }, [session, needs, client, router]);

  if (session?.status === needs) return children;
  if (error && !session) {
    return (
      <main className="grid min-h-dvh place-items-center">
        <ErrorState page error={error} onRetry={() => void refetch()} retrying={isFetching} />
      </main>
    );
  }
  return (
    <main className="grid min-h-dvh place-items-center">
      {/* Appears only when it takes a moment, so a quick check does not flicker. */}
      <div role="status" className="grid animate-fade-in justify-items-center gap-3 [animation-delay:400ms] [animation-fill-mode:both]">
        <LogoMark className="size-9" />
        <span className="text-data text-secondary">Checking your sign-in…</span>
      </div>
    </main>
  );
}
