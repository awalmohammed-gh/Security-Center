import { useEffect } from "react";
import { useDemo } from "@/hooks/use-demo";
import { getServices } from "@/services";

const EVERY_MS = 12_000;

/**
 * Lets simulated events arrive while the page is open and visible. Pausing the
 * display does not stop them, just as it would not stop real ones. Does
 * nothing once a real backend is connected.
 */
export function useDemoTraffic() {
  const demo = useDemo();
  const flowing = demo?.fault === "none";
  useEffect(() => {
    if (!flowing) return;
    const timer = setInterval(() => {
      if (!document.hidden) getServices().demo?.receiveEvents(0);
    }, EVERY_MS);
    return () => clearInterval(timer);
  }, [flowing]);
}
