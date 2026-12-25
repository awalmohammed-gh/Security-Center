import { useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { getServices } from "@/services";
import type { DemoControls } from "@/services/contracts";

const neverChanges = () => () => {};
const followService = (notify: () => void) => getServices().service.subscribe(notify);

/**
 * The demonstration controls. Undefined while the page is pre-rendered, and
 * always once a real backend is connected.
 */
export function useDemo(): DemoControls | undefined {
  const client = useQueryClient();
  const demo = useSyncExternalStore(
    neverChanges,
    () => getServices().demo,
    () => undefined,
  );
  const fault = useSyncExternalStore(
    followService,
    () => getServices().demo?.fault ?? "none",
    () => "none" as const,
  );
  if (!demo) return undefined;
  return {
    ...demo,
    fault,
    actAs: (memberId) => {
      demo.actAs(memberId);
      // Nothing the previous member could see may stay on screen.
      // The sign-in stays, or the whole page would be taken down and built again.
      void client.resetQueries({ predicate: ({ queryKey }) => queryKey[0] !== "sign-in" });
    },
  };
}
