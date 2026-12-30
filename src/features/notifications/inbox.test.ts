import { afterEach, expect, it, vi } from 'vitest';
import { notification } from '../../test/notificationsFixtures';
import { liveIn } from '../../test/timeZone';
import { inboxRows } from './inbox';

afterEach(() => void vi.restoreAllMocks());

/** Berlin around March 28, 2027, a day of 23 hours. */
const inBerlin = () =>
  liveIn('Europe/Berlin', (at) => (at < Date.parse('2027-03-28T01:00:00Z') ? 1 : 2));

const at = (id: string, created_at: string, more = {}) =>
  notification({ id, type: 'watchlist.available', created_at, ...more });
const episode = (id: string, created_at: string, series_id = 's1') =>
  at(id, created_at, { type: 'episode.available', series_id });

/** Each group's heading before its rows; a row names the notifications in it, one under a series is indented. */
const shape = (rows: ReturnType<typeof inboxRows>) =>
  rows.flatMap(({ heading, items, inner }) => [
    ...(heading ? [heading.replace('notifications.group.', '# ')] : []),
    `${inner ? '- ' : ''}${items.map(({ id }) => id).join('+')}`,
  ]);

it('groups by the calendar days of the TV, also over the change of the clocks', () => {
  inBerlin();
  // Monday, five past midnight.
  const now = Date.parse('2027-03-28T22:05:00Z');
  const rows = inboxRows(
    [
      at('ahead', '2027-03-28T22:06:00Z'),
      at('midnight', '2027-03-28T22:00:00Z'),
      at('five-minutes-earlier', '2027-03-28T21:59:59Z'),
      at('start-of-the-short-day', '2027-03-27T23:00:00Z'),
      at('saturday', '2027-03-27T22:59:59Z'),
      at('no-date', 'soon'),
      at('six-days', '2027-03-22T23:00:00Z'),
      at('seven-days', '2027-03-22T22:59:59Z'),
    ],
    now,
    new Set(),
  );
  expect(shape(rows)).toEqual([
    '# today',
    'ahead',
    'midnight',
    '# yesterday',
    'five-minutes-earlier',
    'start-of-the-short-day',
    '# week',
    'saturday',
    'six-days',
    '# older',
    'no-date',
    'seven-days',
  ]);
});

it('makes the episodes of a series one row per group, where its newest stands, and unfolds them under it', () => {
  liveIn('UTC', 0);
  const items = [
    episode('a3', '2026-12-29T12:00:00Z'),
    at('film', '2026-12-29T11:00:00Z', { series_id: 's1' }),
    episode('b1', '2026-12-29T10:00:00Z', 's2'),
    episode('a2', '2026-12-29T09:00:00Z'),
    at('nameless', '2026-12-29T08:00:00Z', { type: 'episode.available' }),
    at('nameless-too', '2026-12-29T07:00:00Z', { type: 'episode.available' }),
    episode('a1', '2026-12-28T12:00:00Z'),
  ];
  const now = Date.parse('2026-12-29T13:00:00Z');
  const rows = inboxRows(items, now, new Set());
  expect(shape(rows)).toEqual([
    '# today',
    'a3+a2',
    'film',
    'b1',
    'nameless',
    'nameless-too',
    '# yesterday',
    'a1',
  ]);

  // Only what has several episodes unfolds.
  const unfolded = new Set(rows.map(({ id }) => id));
  const open = inboxRows(items, now, unfolded);
  expect(shape(open)).toEqual([
    '# today',
    'a3+a2',
    '- a3',
    '- a2',
    'film',
    'b1',
    'nameless',
    'nameless-too',
    '# yesterday',
    'a1',
  ]);
  // Another episode leaves the row its id, and with that the focus.
  const later = [episode('b2', '2026-12-29T12:30:00Z', 's2'), ...items];
  expect(inboxRows(later, now, new Set())[0]).toMatchObject({
    id: rows[2]!.id,
    items: { length: 2 },
  });
});
