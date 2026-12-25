import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { changeQuery } from "@/lib/filters";

type Changes = Record<string, string | string[] | undefined>;

/**
 * The filters of a page live in its address. So a filtered list can be
 * bookmarked, sent to a colleague, or linked to from another page.
 */
export function useUrlFilters() {
  const params = useSearchParams();
  const change = (changes: Changes) => {
    const { pathname, search } = window.location;
    // Replaces the entry, so Back leaves the page instead of undoing filters one by one.
    window.history.replaceState(null, "", pathname + changeQuery(search, changes));
  };
  return { params, change };
}

/**
 * The text of a search field that is applied shortly after typing stops.
 * It still follows the applied value when something else changes that.
 */
export function useSearchDraft(applied: string, onApply: (text: string) => void, delayMs = 250) {
  const [state, setState] = useState({ text: applied, seen: applied, sent: applied });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (state.seen !== applied) {
    // Our own text coming back must not overwrite what was typed in the meantime.
    setState({ seen: applied, sent: applied, text: applied === state.sent ? state.text : applied });
  }
  const setText = (text: string) => {
    setState((current) => ({ ...current, text }));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setState((current) => ({ ...current, sent: text.trim() }));
      onApply(text);
    }, delayMs);
  };
  return [state.text, setText] as const;
}
