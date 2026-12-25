"use client";

import { CircleAlert, CircleCheck, CircleDashed, Info, TriangleAlert, X, type LucideIcon } from "lucide-react";
import { Toast } from "radix-ui";
import { cn } from "@/lib/cn";
import { useToasts, type ToastTone } from "@/state/toasts";
import { IconButton } from "./button";

const TONES: Record<ToastTone, { icon: LucideIcon; symbol: string }> = {
  neutral: { icon: Info, symbol: "text-secondary" },
  // Hollow: asked for, not confirmed.
  pending: { icon: CircleDashed, symbol: "text-accent" },
  success: { icon: CircleCheck, symbol: "text-ok" },
  warning: { icon: TriangleAlert, symbol: "text-warn" },
  error: { icon: CircleAlert, symbol: "text-crit" },
};

/** Shows the messages sent with `toast()`. Rendered once, for the whole console. */
export function Toaster() {
  const { toasts, dismiss } = useToasts();
  return (
    <Toast.Provider label="Message" swipeDirection="right">
      {toasts.map(({ id, tone, title, description }) => {
        const { icon: Icon, symbol } = TONES[tone];
        return (
          <Toast.Root
            key={id}
            // Problems stay longer, because they need reading.
            duration={tone === "error" || tone === "warning" ? 12_000 : 6_000}
            onOpenChange={(open) => !open && dismiss(id)}
            className={cn(
              "flex animate-rise-in items-start gap-3 rounded-lg border border-line bg-raised py-3 pr-2 pl-3.5 shadow-pop",
              "data-[swipe=move]:translate-x-(--radix-toast-swipe-move-x)",
            )}
          >
            <Icon className={cn("mt-0.5 size-4 shrink-0", symbol)} aria-hidden />
            <div className="grid flex-1 gap-0.5 text-data">
              <Toast.Title className="font-medium">{title}</Toast.Title>
              {description && <Toast.Description className="text-secondary">{description}</Toast.Description>}
            </div>
            <Toast.Close asChild>
              <IconButton icon={X} label="Dismiss" size="sm" className="-mt-1" />
            </Toast.Close>
          </Toast.Root>
        );
      })}
      {/* In the middle: the actions of panels and tables sit in the bottom right corner. */}
      <Toast.Viewport className="fixed inset-x-0 bottom-0 z-80 mx-auto flex w-full flex-col gap-2 p-4 outline-none sm:max-w-md" />
    </Toast.Provider>
  );
}
