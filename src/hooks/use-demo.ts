import { useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { getServices } from "@/services";
import type { DemoControls } from "@/services/contracts";

const neverChanges = () => () => {};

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
  if (!demo) return undefined;
  return {
    ...demo,
    actAs: (memberId) => {
      demo.actAs(memberId);
      // Nothing the previous member could see may stay on screen.
      void client.resetQueries();
    },
  };
}
