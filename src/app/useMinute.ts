import { useEffect, useState } from 'react';

const MINUTE = 60_000;

/** The time as of the last full minute, or of the mount. Each turn of the minute draws the caller again. */
export function useMinute(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    // Always read from the clock, never counted on: a timer that was held back in the background
    // still shows the right time, and the next one is due at a full minute again.
    const nextMinute = (Math.floor(now.getTime() / MINUTE) + 1) * MINUTE;
    const id = setTimeout(() => setNow(new Date()), nextMinute - Date.now());
    return () => clearTimeout(id);
  }, [now]);
  return now;
}
