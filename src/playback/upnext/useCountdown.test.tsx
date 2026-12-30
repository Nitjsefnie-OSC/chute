import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCountdown } from './useCountdown';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

/** The count of a stream with `left` seconds to go; `playTo` moves the playhead. */
function count(left: number, ended = false) {
  const playhead = { left };
  const secondsLeft = () => playhead.left;
  const done = vi.fn();
  const { result, rerender } = renderHook(
    (over: boolean) => useCountdown(over, secondsLeft, done),
    {
      initialProps: ended,
    },
  );
  const playTo = (seconds: number) => {
    playhead.left = seconds;
    advance(1000);
  };
  return { result, done, playTo, end: () => rerender(true) };
}

describe('useCountdown', () => {
  it('follows the playhead to the end of the stream, and is over with it, once', () => {
    const { result, done, playTo, end } = count(29.6);
    expect(result.current).toEqual({ seconds: 30, total: 30 });
    playTo(12.2);
    expect(result.current).toEqual({ seconds: 13, total: 30 });
    // The picture is paused.
    advance(60_000);
    expect(result.current).toEqual({ seconds: 13, total: 30 });
    // Back by a seek, to before the moment the count appeared: the ring is full, not more.
    playTo(45);
    expect(result.current).toEqual({ seconds: 45, total: 45 });
    // The last frames can lie past the length the server names.
    playTo(-0.4);
    expect(result.current).toEqual({ seconds: 1, total: 45 });
    expect(done).not.toHaveBeenCalled();
    end();
    expect(done).toHaveBeenCalledTimes(1);
    advance(60_000);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('runs 10 s of its own when it appears after the end, once', () => {
    const { result, done } = count(0, true);
    expect(result.current).toEqual({ seconds: 10, total: 10 });
    advance(9000);
    expect(result.current).toEqual({ seconds: 1, total: 10 });
    expect(done).not.toHaveBeenCalled();
    advance(1000);
    expect(result.current).toBeNull();
    advance(60_000);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('runs them from the end when it appears with less than a second to go (a skip to the end)', () => {
    const { result, done, end } = count(0.4);
    advance(5000);
    expect(result.current).toBeNull();
    end();
    expect(result.current).toEqual({ seconds: 10, total: 10 });
    advance(10_000);
    expect(done).toHaveBeenCalledTimes(1);
  });
});
