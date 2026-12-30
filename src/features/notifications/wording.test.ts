import { afterEach, expect, it, vi } from 'vitest';
import type { MessageKey } from '../../i18n';
import { translate, type Params } from '../../i18n/translate';
import { notification } from '../../test/notificationsFixtures';
import { liveIn } from '../../test/timeZone';
import type { Notification } from './queries';
import { agoText, countText, episodesText, targetOf, tmdbPosterPath, wordingOf } from './wording';

afterEach(() => void vi.restoreAllMocks());

const t = (key: MessageKey, params?: Params) => translate('en', key, params);
const S5E2 = { season_number: 5, episode_number: 2 };

it.each<[Partial<Notification>, title: string, line: string]>([
  [{ series_title: 'A Show', ...S5E2, episode_title: 'Tide' }, 'A Show', 'S05E02 — Tide'],
  [{ series_title: 'A Show', episode_title: 'Tide' }, 'A Show', 'Tide'],
  [S5E2, 'New episode', 'S05E02'],
  [{}, 'New episode', 'A new episode is available'],
  [
    { type: 'request.fulfilled', series_title: 'Moss', reason_flags: { media_type: 'movie' } },
    'Moss',
    'The movie you requested is here',
  ],
  [
    { type: 'request.fulfilled', reason_flags: { media_type: 'series', follower: true } },
    'Request available',
    'A series you follow is here',
  ],
  // Only a true `follower` counts, and only the two kinds.
  [
    { type: 'request.fulfilled', reason_flags: { media_type: 7, follower: 'yes' } },
    'Request available',
    'What you requested is here',
  ],
  [
    { type: 'watchlist.available', reason_flags: { media_type: 'series' } },
    'Title on your watchlist',
    'A series on your watchlist is here',
  ],
  [
    { type: 'request.approved', reason_flags: { title: 'Moss' } },
    'Moss',
    'Your request was approved',
  ],
  [
    { type: 'request.declined', reason_flags: { title: ['Moss'], reason: 'Too big' } },
    'Request',
    'Your request was declined · Reason: Too big',
  ],
  [
    { type: 'issue.resolved', reason_flags: { title: 'A Show', ...S5E2, note: 'New file' } },
    'A Show · S05E02',
    'The problem you reported is fixed · New file',
  ],
  [
    { type: 'issue.dismissed', reason_flags: { title: 'A Show', season_number: '5' } },
    'A Show',
    'Your report was closed without a change',
  ],
  [{ type: 'issue.reply', reason_flags: S5E2 }, 'Problem report', 'Your report has an answer'],
  [
    { type: 'webhook.auto_disabled' },
    'A webhook stopped working',
    'You can fix this in the web app.',
  ],
  [
    { type: 'plugin_destination.auto_disabled' },
    'A notification destination stopped working',
    'You can fix this in the web app.',
  ],
  [{ type: 'something.new' }, 'Notification', 'There is something new'],
  [
    { type: 'something.new', reason_flags: null as unknown as Notification['reason_flags'] },
    'Notification',
    'There is something new',
  ],
])('%o says "%s"', (item, title, line) => {
  expect(wordingOf(notification(item), t)).toEqual({ title, line });
});

it.each<[string, Partial<Notification>[], string]>([
  [
    'the range, whatever the order',
    [
      { ...S5E2, episode_number: 10, episode_title: 'Last' },
      { season_number: 4, episode_number: 12, episode_title: 'First' },
      { ...S5E2, episode_title: 'Tide' },
    ],
    'S04E12 – S05E10 · latest: “Last”',
  ],
  ['one episode told twice', [S5E2, S5E2], 'S05E02'],
  ['no number for one of them', [S5E2, {}, S5E2], '3 new episodes'],
])('names several episodes: %s', (_, items, text) => {
  expect(
    episodesText(
      items.map((item) => notification(item)),
      t,
    ),
  ).toBe(text);
});

const film = { media_type: 'movie', tmdb_id: 102 };
it.each<[string, Partial<Notification>, mayRequest: boolean, ReturnType<typeof targetOf>]>([
  [
    'the episode before its series',
    { episode_id: 'e1', series_id: 's1' },
    true,
    { detail: { itemId: 'e1' } },
  ],
  [
    'the title',
    { type: 'request.fulfilled', series_id: 'm1', reason_flags: film },
    false,
    { detail: { itemId: 'm1' } },
  ],
  [
    'the request page',
    { type: 'request.declined', reason_flags: film },
    true,
    { request: { mediaType: 'movie', tmdbId: 102 } },
  ],
  [
    'nowhere for a profile without that page',
    { type: 'request.approved', reason_flags: film },
    false,
    null,
  ],
  [
    'nowhere without a kind',
    { type: 'request.approved', reason_flags: { tmdb_id: 102 } },
    true,
    null,
  ],
  [
    'nowhere with a bad id',
    { type: 'request.approved', reason_flags: { ...film, tmdb_id: 0 } },
    true,
    null,
  ],
  [
    'nowhere with a broken id',
    { type: 'request.approved', reason_flags: { ...film, tmdb_id: 1.5 } },
    true,
    null,
  ],
  [
    'nowhere with a negative id',
    { type: 'request.approved', reason_flags: { ...film, tmdb_id: -1 } },
    true,
    null,
  ],
  [
    'nowhere with an id in words',
    { type: 'request.approved', reason_flags: { ...film, tmdb_id: '102' } },
    true,
    null,
  ],
  ['nowhere for another type', { type: 'issue.reply', reason_flags: film }, true, null],
])('leads to %s', (_, item, mayRequest, target) => {
  expect(targetOf(notification(item), mayRequest)).toEqual(target);
});

it('says how long ago it was, by calendar days from a day on, and the date after a week', () => {
  liveIn('UTC', 0);
  const now = Date.parse('2026-12-29T13:00:30Z');
  const ago = (iso: string) => agoText(iso, now, { t, lang: 'de', format: 'auto' });
  expect(
    [
      '2026-12-29T13:01:00Z',
      '2026-12-29T12:59:31Z',
      '2026-12-29T12:55:00Z',
      '2026-12-29T12:00:31Z',
      '2026-12-29T12:00:30Z',
      '2026-12-29T10:00:00Z',
      '2026-12-28T13:30:00Z',
      '2026-12-28T13:00:00Z',
      // 47 hours, but the day before yesterday.
      '2026-12-27T14:00:00Z',
      '2026-12-23T00:00:00Z',
      '2026-12-22T23:59:59Z',
      '2025-12-22T10:00:00Z',
      'soon',
    ].map(ago),
  ).toEqual([
    'just now',
    'just now',
    'vor 5 Min.',
    'vor 59 Min.',
    'vor 1 Std.',
    'vor 3 Std.',
    'vor 23 Std.',
    'vor 1 Tag',
    'vor 2 Tagen',
    'vor 6 Tagen',
    '22. Dez.',
    '22. Dez. 2025',
    '',
  ]);
});

it('counts up to 99', () => {
  expect([99, 100].map(countText)).toEqual(['99', '99+']);
});

it.each<[string, Partial<Notification>, string | undefined]>([
  [
    'of a request that was decided on',
    { type: 'request.declined', reason_flags: { poster_path: '/abc.jpg' } },
    '/abc.jpg',
  ],
  [
    'not of another type',
    { type: 'issue.reply', reason_flags: { poster_path: '/abc.jpg' } },
    undefined,
  ],
  [
    "not the server's own key",
    { type: 'request.approved', poster_path: '/library/abc.jpg' },
    undefined,
  ],
  [
    'not without its slash',
    { type: 'request.approved', reason_flags: { poster_path: 'abc.jpg' } },
    undefined,
  ],
  [
    'not in another form',
    { type: 'request.approved', reason_flags: { poster_path: ['/abc.jpg'] } },
    undefined,
  ],
])('takes a poster from TMDB: %s', (_, item, path) => {
  expect(tmdbPosterPath(notification(item))).toBe(path);
});
