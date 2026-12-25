import { useRef } from "react";

/**
 * Moves focus into a dialog when it opens, and back to where it was when it
 * closes. Radix only does the second for dialogs that contain their own trigger
 * button, and ours are opened from code.
 */
export function useDialogFocus() {
  const returnToRef = useRef<HTMLElement>(null);
  return {
    onOpenAutoFocus(event: Event) {
      const opener = document.activeElement as HTMLElement | null;
      // A menu is gone by the time the dialog closes, but its button is still there.
      const menuButton = opener?.closest('[role="menu"]')?.getAttribute("aria-labelledby");
      returnToRef.current = menuButton ? document.getElementById(menuButton) : opener;
      // Focus the dialog itself: it is read from the top that way, and the
      // tooltip of its first button does not pop up and swallow the Escape key.
      event.preventDefault();
      (event.currentTarget as HTMLElement).focus();
    },
    onCloseAutoFocus(event: Event) {
      event.preventDefault();
      // Leave focus alone if the page already has it, for example on a table row.
      if (document.activeElement === document.body) returnToRef.current?.focus();
    },
  };
}
