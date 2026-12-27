import { vi } from 'vitest';

/**
 * Puts the test in this time zone, `hours` ahead of UTC on the days it is about: for `Intl` without
 * a `timeZone` and for the local parts of a `Date`. `process.env.TZ` would not reach a worker thread.
 * Undo with `vi.restoreAllMocks()`.
 */
export function liveIn(zone: string, hours: number): void {
  const Format = Intl.DateTimeFormat;
  vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function (locales, options) {
    return new Format(locales, { timeZone: zone, ...options });
  });
  for (const part of ['FullYear', 'Month', 'Date', 'Hours', 'Minutes'] as const) {
    vi.spyOn(Date.prototype, `get${part}`).mockImplementation(function (this: Date) {
      return new Date(this.getTime() + hours * 3600_000)[`getUTC${part}`]();
    });
  }
}
