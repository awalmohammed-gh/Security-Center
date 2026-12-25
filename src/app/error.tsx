"use client";

import { CircleAlert, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

interface ErrorPageProps {
  error: unknown;
  retry: () => void;
}

/**
 * Shown when a page fails to render. The message of the error stays in the
 * console, because it can contain internal details.
 */
export default function ErrorPage({ error, retry }: ErrorPageProps) {
  const reference = error instanceof Error && "digest" in error ? String(error.digest) : undefined;
  return (
    <main className="grid min-h-dvh place-items-center">
      <div role="alert">
        <EmptyState
          page
          icon={CircleAlert}
          title="This page could not be shown"
          action={
            <Button icon={RefreshCw} onClick={retry}>
              Try again
            </Button>
          }
        >
          <p>Your data was not changed. Try again, or reload the page if the problem stays.</p>
          {reference && <p className="mt-1 font-mono text-muted">Reference {reference}</p>}
        </EmptyState>
      </div>
    </main>
  );
}
