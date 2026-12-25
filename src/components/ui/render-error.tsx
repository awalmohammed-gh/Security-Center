"use client";

import { CircleAlert, RefreshCw } from "lucide-react";
import { Button } from "./button";
import { EmptyState } from "./empty-state";

export interface RenderErrorProps {
  error: unknown;
  retry: () => void;
}

/**
 * Shown when a page fails to render. The message of the error stays in the
 * console, because it can contain internal details.
 */
export function RenderError({ error, retry }: RenderErrorProps) {
  const reference = error instanceof Error && "digest" in error ? String(error.digest) : undefined;
  return (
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
  );
}
