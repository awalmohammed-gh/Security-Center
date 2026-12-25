import { create } from "zustand";

export type ToastTone = "neutral" | "pending" | "success" | "warning" | "error";

export interface ToastMessage {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
}

interface ToastStore {
  toasts: ToastMessage[];
  dismiss: (id: number) => void;
}

const MAX_VISIBLE = 3;
let nextId = 1;

export const useToasts = create<ToastStore>()((set) => ({
  toasts: [],
  dismiss: (id) => set(({ toasts }) => ({ toasts: toasts.filter((t) => t.id !== id) })),
}));

/**
 * Shows a short message. Use `pending` when something was only requested, and
 * `success` only once the result is confirmed.
 */
export function toast(message: Omit<ToastMessage, "id" | "tone"> & { tone?: ToastTone }) {
  const entry: ToastMessage = { tone: "neutral", ...message, id: nextId++ };
  useToasts.setState(({ toasts }) => ({ toasts: [...toasts, entry].slice(-MAX_VISIBLE) }));
}
