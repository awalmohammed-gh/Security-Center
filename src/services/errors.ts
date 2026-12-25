export type ServiceErrorCode =
  | "unauthenticated"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "validation"
  | "unsupported"
  | "rate_limited"
  | "unavailable";

/** The only error type a service implementation may throw. */
export class ServiceError extends Error {
  constructor(
    readonly code: ServiceErrorCode,
    message: string,
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "ServiceError";
  }

  get retryable(): boolean {
    return this.code === "unavailable" || this.code === "rate_limited";
  }
}

export function toServiceError(error: unknown): ServiceError {
  if (error instanceof ServiceError) return error;
  return new ServiceError("unavailable", "The request could not be completed.");
}

const TITLES: Record<ServiceErrorCode, string> = {
  unauthenticated: "Your session has ended",
  forbidden: "You do not have access",
  not_found: "Record not found",
  conflict: "This record has changed",
  validation: "Check the details",
  unsupported: "Not supported by this application",
  rate_limited: "Too many requests",
  unavailable: "Data is unavailable",
};

const GUIDANCE: Record<ServiceErrorCode, string> = {
  unauthenticated: "Sign in again to continue.",
  forbidden: "Ask a Platform Owner if you need access.",
  not_found: "It may have been removed, or it may belong to another application.",
  conflict: "Refresh to see the current state before acting.",
  validation: "Correct the highlighted fields and try again.",
  unsupported: "Review the application's response capabilities for alternatives.",
  rate_limited: "Wait a moment, then retry.",
  unavailable: "Retry. If it keeps failing, check application health.",
};

export function describeError(error: unknown) {
  const e = toServiceError(error);
  return { title: TITLES[e.code], message: e.message, guidance: GUIDANCE[e.code], error: e };
}
