import { QueryClient } from "@tanstack/react-query";
import type { ApplicationScope } from "@/domain/types";
import type { SecurityCenterService, Topic } from "@/services/contracts";
import { ServiceError } from "@/services/errors";

declare module "@tanstack/react-query" {
  interface Register {
    queryMeta: {
      /** The kinds of records a query is built from. It reloads when one of them changes. */
      topics: Topic[];
      /** The application the data belongs to, for queries that keep previous data. */
      scope?: ApplicationScope;
    };
  }
}

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // A refusal stays a refusal, and a rate limit must not be hammered.
        retry: (failures, error) =>
          failures < 1 && error instanceof ServiceError && error.code === "unavailable",
        retryDelay: 800,
      },
    },
  });
}

let browserClient: QueryClient | undefined;

/** One client per browser tab. The server gets a new one each time, so nothing is shared between visitors. */
export function getQueryClient(): QueryClient {
  if (typeof window === "undefined") return createQueryClient();
  return (browserClient ??= createQueryClient());
}

/** Reloads exactly the queries that depend on what changed. Returns a stop function. */
export function followChanges(client: QueryClient, service: SecurityCenterService): () => void {
  return service.subscribe((changed) => {
    void client.invalidateQueries({
      predicate: ({ meta }) => meta?.topics.some((topic) => changed.includes(topic)) ?? false,
    });
  });
}
