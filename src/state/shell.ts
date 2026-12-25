import { create } from "zustand";

export type ShellDialog = "search" | "demo" | "profile";

interface ShellStore {
  /** The one dialog of the frame that is open. */
  dialog?: ShellDialog;
  /** The slide-out navigation on phones. */
  navigationOpen: boolean;
  open: (dialog: ShellDialog) => void;
  closeDialog: () => void;
  setNavigationOpen: (open: boolean) => void;
}

/** What is open around the page. Not kept: a refresh starts with a clear view. */
export const useShell = create<ShellStore>()((set) => ({
  navigationOpen: false,
  open: (dialog) => set({ dialog, navigationOpen: false }),
  closeDialog: () => set({ dialog: undefined }),
  setNavigationOpen: (navigationOpen) => set({ navigationOpen }),
}));
