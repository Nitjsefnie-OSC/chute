import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { translate, type MessageKey } from '../../i18n';
import { liveIn } from '../../test/timeZone';
import type { RequestSeason } from './queries';
import {
  choosable,
  latest,
  numbersOf,
  preselected,
  seasonFacts,
  seasonRanges,
  seasonsToSend,
  seasonTag,
  upcoming,
} from './seasonChoice';

const TODAY = '2026-03-10';
const TOMORROW = '2026-03-11';

// The server compares in UTC, where it is still the day before the viewer's.
beforeEach(() => {
  vi.useFakeTimers({ now: new Date(`${TODAY}T23:30:00Z`), toFake: ['Date'] });
  liveIn('Asia/Tokyo', 9);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** A season that has aired and is missing. */
const season = (season_number: number, overrides: Partial<RequestSeason> = {}): RequestSeason => ({
  season_number,
  air_date: '2020-01-01',
  episode_count: 8,
  availability: 'missing',
  requested: false,
  ...overrides,
});

const SERIES = [
  season(1, { availability: 'available' }),
  season(2, { availability: 'partial' }),
  season(3, { requested: true }),
  season(4, { air_date: TODAY }),
  season(5, { air_date: TOMORROW }),
  season(6, { episode_count: 0 }),
  season(7, { air_date: undefined, episode_count: 0 }),
  season(8, { air_date: TOMORROW, requested: true }),
];
/** Nothing of it has aired. */
const ANNOUNCED = [season(1, { air_date: undefined }), season(2, { air_date: TOMORROW })];

it('offers the seasons that are neither complete nor asked for, and starts with those that have aired', () => {
  expect(numbersOf(SERIES.filter(choosable))).toEqual([2, 4, 5, 6, 7]);
  expect(numbersOf(preselected(SERIES))).toEqual([2, 4]);
  expect(numbersOf(upcoming(SERIES))).toEqual([5, 6, 7]);
});

it.each([
  ['the last one that has aired', SERIES, 4],
  ['nothing, when that one is there or asked for', SERIES.slice(0, 3), undefined],
  [
    'the first with a date, before any has aired',
    [...ANNOUNCED, season(3, { air_date: '2027-01-01' })],
    2,
  ],
  ['nothing without a date', ANNOUNCED.slice(0, 1), undefined],
])('the newest season is %s', (_, seasons, number) => {
  expect(latest(seasons)?.season_number).toBe(number);
});

it.each<[string, RequestSeason[], number[], inLibrary: boolean, number[] | undefined]>([
  ['leaves an unchanged choice to the server', SERIES, [2, 4], true, undefined],
  ['sends a season less', SERIES, [2], true, [2]],
  ['sends a season more', SERIES, [2, 4, 5], true, [2, 4, 5]],
  ['has nothing to send once every season is off', SERIES, [], false, []],
  ['leaves a series that has yet to start to the server', ANNOUNCED, [], false, undefined],
  ['has nothing to send when the library has all that aired', ANNOUNCED, [], true, []],
  ['sends a season to come', ANNOUNCED, [2], false, [2]],
])('%s', (_, seasons, chosen, inLibrary, sent) => {
  expect(seasonsToSend(seasons, chosen, inLibrary)).toEqual(sent);
});

it.each([
  [[1, 2, 3, 5], '1–3, 5'],
  [[2, 4, 5], '2, 4–5'],
  [[7], '7'],
])('writes the seasons %j as "%s"', (numbers, text) => {
  expect(seasonRanges(numbers)).toBe(text);
});

it.each<[facts: string, tag: string | null, Partial<RequestSeason>]>([
  ['2020 · 8 episodes', null, {}],
  ['2020 · 8 episodes', 'In the library', { availability: 'available', requested: true }],
  ['2020 · 8 episodes', 'Requested', { availability: 'partial', requested: true }],
  ['2020 · 8 episodes', 'Partly there', { availability: 'partial' }],
  ['2026 · 8 episodes', 'Not out yet', { air_date: TOMORROW }],
  ['2026', null, { air_date: TOMORROW, episode_count: 0 }],
  ['8 episodes', null, { air_date: undefined }],
  ['Not announced', null, { air_date: undefined, episode_count: 0 }],
])('a season\'s card says "%s" and "%s" for %o', (facts, tag, overrides) => {
  const t = (key: MessageKey, params?: Record<string, string | number>) =>
    translate('en', key, params);
  const shown = season(1, overrides);
  const word = seasonTag(shown);
  expect([seasonFacts(shown, t), word && t(word)]).toEqual([facts, tag]);
});
