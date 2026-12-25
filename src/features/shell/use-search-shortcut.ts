import { useEffect } from "react";
import { useShell } from "@/state/shell";

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || target.matches("input, textarea, select"));

/** Opens search with Ctrl+K, Cmd+K or "/". Not on top of another dialog. */
export function useSearchShortcut() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const combination = (event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "k";
      const slash = event.key === "/" && !event.ctrlKey && !event.metaKey && !isTyping(event.target);
      if (!combination && !slash) return;
      const { dialog, open, closeDialog } = useShell.getState();
      const covered = document.querySelector('[role="alertdialog"], [role="dialog"][data-covers-page], [role="menu"]');
      if (dialog !== "search" && covered) return;
      event.preventDefault();
      if (dialog === "search") closeDialog();
      else open("search");
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
}
