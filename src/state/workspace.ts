import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { ApplicationScope } from "@/domain/types";
import type { TimeRange } from "@/lib/time-range";

interface WorkspaceStore {
  /** The application every page is limited to, or "all". */
  scope: ApplicationScope;
  timeRange: TimeRange;
  setScope: (scope: ApplicationScope) => void;
  setTimeRange: (timeRange: TimeRange) => void;
}

/**
 * What the administrator is looking at. Kept per browser tab, so two tabs can
 * watch two applications without changing each other.
 */
export const useWorkspace = create<WorkspaceStore>()(
  persist(
    (set) => ({
      scope: "all",
      timeRange: { preset: "24h" },
      setScope: (scope) => set({ scope }),
      setTimeRange: (timeRange) => set({ timeRange }),
    }),
    { name: "rexal-workspace", storage: createJSONStorage(() => sessionStorage) },
  ),
);
