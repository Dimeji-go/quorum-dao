import { useEffect, useState } from "react";

/**
 * Returns the current Unix timestamp in seconds and ticks every `intervalMs`.
 * Keeps render pure while updating timelock countdowns live.
 */
export function useNowSeconds(intervalMs = 15_000): number {
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);

  return nowSec;
}
