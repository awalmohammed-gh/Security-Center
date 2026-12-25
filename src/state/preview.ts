import { create } from "zustand";
import type { SearchKind } from "@/services/contracts";

/** A record that can be looked at beside any page. */
export interface RecordRef {
  kind: SearchKind | "action";
  id: string;
  applicationId: string;
}

interface PreviewStore {
  record?: RecordRef;
  show: (record: RecordRef) => void;
  close: () => void;
}

export const usePreview = create<PreviewStore>()((set) => ({
  show: (record) => set({ record }),
  close: () => set({ record: undefined }),
}));
