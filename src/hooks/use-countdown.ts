import { useEffect, useState } from "react";

/** Counts down from a number of seconds to zero. Starts again when the number changes. */
export function useCountdown(seconds: number): number {
  const [from, setFrom] = useState(seconds);
  const [left, setLeft] = useState(seconds);
  if (from !== seconds) {
    setFrom(seconds);
    setLeft(seconds);
  }
  const running = left > 0;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setLeft((value) => value - 1), 1000);
    return () => clearInterval(timer);
  }, [running]);
  return left;
}
