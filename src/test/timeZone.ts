import { vi } from 'vitest';

/**
 * Puts the test in this time zone, `hours` ahead of UTC on the days it is about, or as many as it is
 * at a moment (UTC, in ms) where the clocks change: for `Intl` without a `timeZone` and for the local parts of a `Date`. `process.env.TZ` would not reach a worker thread.
 * Undo with `vi.restoreAllMocks()`.
 */
export function liveIn(zone: string, hours: number | ((at: number) => number)): void {
  const ahead = typeof hours === 'number' ? () => hours : hours;
  const Format = Intl.DateTimeFormat;
  vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function (locales, options) {
    return new Format(locales, { timeZone: zone, ...options });
  });
  for (const part of ['FullYear', 'Month', 'Date', 'Hours', 'Minutes'] as const) {
    vi.spyOn(Date.prototype, `get${part}`).mockImplementation(function (this: Date) {
      const at = this.getTime();
      return new Date(at + ahead(at) * 3600_000)[`getUTC${part}`]();
    });
  }
}
