"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { CircleAlert, Lock, RefreshCw, SearchX, ServerCrash, Timer, type LucideIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/format";
import { describeError, toServiceError, type ServiceErrorCode } from "@/services/errors";
import { Button } from "./button";
import { EmptyState } from "./empty-state";
import { Notice } from "./notice";

/* ── Loading ────────────────────────────────────────────────────────────── */

/** A placeholder with the size of the text or block that will replace it. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn("block h-4 animate-pulse-soft rounded-sm bg-line", className)} />;
}

export function Loading({ label = "Loading", children }: { label?: string; children: ReactNode }) {
  return (
    <div role="status" aria-busy>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/* ── Error ──────────────────────────────────────────────────────────────── */

const ERROR_ICONS: Partial<Record<ServiceErrorCode, LucideIcon>> = {
  forbidden: Lock,
  unauthenticated: Lock,
  not_found: SearchX,
  rate_limited: Timer,
  unavailable: ServerCrash,
};

function useCountdown(seconds: number) {
  const [left, setLeft] = useState(seconds);
  const running = left > 0;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setLeft((value) => value - 1), 1000);
    return () => clearInterval(timer);
  }, [running]);
  return left;
}

interface ErrorStateProps {
  error: unknown;
  onRetry?: () => void;
  retrying?: boolean;
  className?: string;
}

/** Says what went wrong and what to do next. Offers a retry only when that can help. */
export function ErrorState({ error, onRetry, retrying, className }: ErrorStateProps) {
  const { title, message, guidance, error: known } = describeError(error);
  const wait = useCountdown(known.retryAfterSeconds ?? 0);
  return (
    <div role="alert">
      <EmptyState
        icon={ERROR_ICONS[known.code] ?? CircleAlert}
        title={title}
        className={className}
        action={
          onRetry &&
          known.retryable && (
            <Button
              icon={RefreshCw}
              onClick={onRetry}
              loading={retrying}
              disabledReason={wait > 0 ? `Available in ${wait} seconds` : undefined}
            >
              Retry
            </Button>
          )
        }
      >
        <p>{message}</p>
        <p>{guidance}</p>
      </EmptyState>
    </div>
  );
}

/* ── Query ──────────────────────────────────────────────────────────────── */

interface QueryViewProps<T> {
  query: UseQueryResult<T>;
  /** Placeholder with the same size as the real content, so nothing jumps. */
  skeleton: ReactNode;
  children: (data: T) => ReactNode;
}

/**
 * Shows the right state of one query: loading, failed, or data. If a refresh
 * fails, the last data stays and says how old it is. If access was refused, the
 * data goes: someone who lost access must not keep reading it.
 */
export function QueryView<T>({ query, skeleton, children }: QueryViewProps<T>) {
  const { data, error, errorUpdatedAt, dataUpdatedAt, isFetching, isPlaceholderData, refetch } = query;
  const retry = () => void refetch();
  const refused = error !== null && !toServiceError(error).retryable;
  if (error && (data === undefined || refused)) {
    // A new failure restarts the countdown.
    return <ErrorState key={errorUpdatedAt} error={error} onRetry={retry} retrying={isFetching} />;
  }
  if (data === undefined) return <Loading>{skeleton}</Loading>;
  return (
    <>
      {error && (
        <Notice
          tone="warning"
          live
          title={`Not updated since ${formatTime(new Date(dataUpdatedAt).toISOString())}`}
          className="m-3"
          action={
            <Button size="sm" onClick={retry} loading={isFetching}>
              Retry
            </Button>
          }
        >
          {describeError(error).message}
        </Notice>
      )}
      {/* Filters changed: the frame stays, dimmed, until the new data is here. */}
      <div
        aria-busy={isPlaceholderData || undefined}
        className={cn("transition-opacity", isPlaceholderData && "opacity-60 delay-150")}
      >
        {children(data)}
      </div>
    </>
  );
}
