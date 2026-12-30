import { useEffect, useState } from 'react';
import { useOnceWhen } from '../useOnceWhen';

/** Seconds the end screen counts down when nothing was counted before the stream ended. */
const AFTER_END_SECONDS = 10;
/** How often the playhead is read; the count itself changes once a second. */
const READ_MS = 250;

/**
 * The seconds until the next title starts by itself, and what they started from. A count that
 * appears while the stream plays shows what is left of it, so it stands still when the picture does,
 * and is over when the stream ends. One that appears after the end, or so late that no second is
 * left to show (a skip to the very end), runs its own seconds once the stream has ended. `onDone` is
 * called once, when the count is over. Null while there is nothing to show.
 *
 * `secondsLeft` must be stable: the playhead is read here, so that only the count is drawn again.
 */
export function useCountdown(
  ended: boolean,
  secondsLeft: () => number,
  onDone: () => void,
): { seconds: number; total: number } | null {
  const [byPlayhead] = useState(() => !ended && secondsLeft() >= 1);
  const [count, setCount] = useState(() => {
    const total = byPlayhead ? Math.ceil(secondsLeft()) : AFTER_END_SECONDS;
    return { seconds: total, total };
  });

  const over = byPlayhead ? ended : count.seconds === 0;
  const running = !over && (byPlayhead || ended);
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(
      () =>
        setCount((was) => {
          const seconds = byPlayhead ? Math.max(1, Math.ceil(secondsLeft())) : was.seconds - 1;
          return seconds === was.seconds ? was : { seconds, total: Math.max(was.total, seconds) };
        }),
      byPlayhead ? READ_MS : 1000,
    );
    return () => clearInterval(timer);
  }, [running, byPlayhead, secondsLeft]);
  useOnceWhen(over, onDone);

  return running ? count : null;
}
