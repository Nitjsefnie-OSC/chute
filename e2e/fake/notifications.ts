import type { components } from '../../src/api/generated/schema';
import type { Area } from './area.ts';

export type FakeNotification = components['schemas']['NotificationItem'];

export interface NotificationOptions {
  /**
   * The server keeps notifications and remembers what is read: an inbox of seven, five of them unread, or
   * the given ones, newest first, to which the test may add. A decided request has its picture from TMDB, so
   * it needs the test's page (see `startFakeSilo`).
   */
  notifications?: boolean | FakeNotification[];
}

const MINUTE = 60_000;

/** An unread one. */
export const fakeNotification = (
  id: string,
  at: number,
  more: Partial<FakeNotification> = {},
): FakeNotification => ({
  id,
  type: 'episode.available',
  profile_id: 'p1',
  reason_flags: {},
  created_at: new Date(at).toISOString(),
  read_at: null,
  ...more,
});

/** An episode of the first season of "A Show", whose pages the server has. */
export const fakeEpisode = (number: number, at: number, more: Partial<FakeNotification> = {}) =>
  fakeNotification(`n-e${number}`, at, {
    series_id: 's1',
    series_title: 'A Show',
    episode_id: `e1${number}`,
    season_number: 1,
    episode_number: number,
    episode_title: `Episode ${number}`,
    poster_url: '/img/poster-show.png',
    ...more,
  });

/** One from today, four from yesterday with three episodes of one series, two older ones. */
function inbox(): FakeNotification[] {
  const now = Date.now();
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  const yesterday = new Date(midnight - 12 * 60 * MINUTE).setHours(12, 0, 0, 0);
  const read = { read_at: new Date(yesterday).toISOString() };
  return [
    fakeNotification('n-film', Math.max(midnight, now - 5 * MINUTE), {
      type: 'request.fulfilled',
      series_id: 'm2',
      series_title: 'Second Title',
      reason_flags: { media_type: 'movie' },
      poster_url: '/img/poster-film.png',
    }),
    fakeEpisode(3, yesterday),
    fakeNotification('n-approved', yesterday - MINUTE / 2, {
      type: 'request.approved',
      reason_flags: {
        media_type: 'movie',
        tmdb_id: 102,
        title: 'The Seventh Allotment',
        poster_path: '/poster-102.jpg',
      },
      ...read,
    }),
    fakeEpisode(2, yesterday - MINUTE),
    fakeEpisode(1, yesterday - 2 * MINUTE),
    fakeNotification('n-declined', yesterday - 30 * 24 * 60 * MINUTE, {
      type: 'request.declined',
      reason_flags: {
        media_type: 'series',
        title: 'Night Bus Society',
        reason: 'Zu viele Staffeln',
      },
    }),
    fakeNotification('n-webhook', yesterday - 40 * 24 * 60 * MINUTE, {
      type: 'webhook.auto_disabled',
      ...read,
    }),
  ];
}

export const notificationsArea: Area = ({ notifications }) => {
  const items = Array.isArray(notifications) ? notifications : inbox();
  const unread = () => items.filter(({ read_at }) => !read_at);
  const markRead = (item: FakeNotification) => (item.read_at ??= new Date().toISOString());
  return {
    recordedBodies: /^\/api\/v2\/notifications\/read-all$/,
    answer({ route, params, send, sendNothing }) {
      if (!notifications) return false;
      switch (route) {
        case 'GET /api/v2/notifications/capabilities':
          // The app reads nothing else of it.
          return send(200, { allowed: true, state: 'available', in_app: { enabled: true } });
        case 'GET /api/v2/notifications/unread-count':
          return send(200, { count: unread().length });
        case 'GET /api/v2/notifications': {
          const all = params.get('status') === 'unread' ? unread() : items;
          const from = Number(params.get('cursor') ?? 0);
          const to = from + Number(params.get('limit'));
          return send(200, {
            items: all.slice(from, to),
            page:
              to < all.length ? { has_more: true, next_cursor: String(to) } : { has_more: false },
            read_cutoff: 'cutoff',
          });
        }
        case 'POST /api/v2/notifications/read-all':
          items.forEach(markRead);
          return sendNothing();
      }
      const id = /^POST \/api\/v2\/notifications\/([\w-]+)\/read$/.exec(route)?.[1];
      const marked = items.find((item) => item.id === id);
      if (!marked) return false;
      markRead(marked);
      return sendNothing();
    },
  };
};
