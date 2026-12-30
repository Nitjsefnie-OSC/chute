import type { components } from '../../src/api/generated/schema';
import type { Area } from './area.ts';

type Item = components['schemas']['NotificationItem'];

export interface NotificationOptions {
  /** The server keeps notifications: seven for the profile, five of them unread. It remembers what is read. */
  notifications?: boolean;
}

const MINUTE = 60_000;

/** Newest first: one from today, four from yesterday with three episodes of one series, two older ones. */
function inbox(): Item[] {
  const now = Date.now();
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  const yesterday = new Date(midnight - 12 * 60 * MINUTE).setHours(12, 0, 0, 0);
  const item = (id: string, at: number, more: Partial<Item>): Item => ({
    id,
    type: 'episode.available',
    profile_id: 'p1',
    reason_flags: {},
    created_at: new Date(at).toISOString(),
    read_at: null,
    ...more,
  });
  const episode = (number: number) =>
    item(`n-e${number}`, yesterday - (3 - number) * MINUTE, {
      series_id: 's1',
      series_title: 'A Show',
      episode_id: `e1${number}`,
      season_number: 1,
      episode_number: number,
      episode_title: `Episode ${number}`,
      poster_url: '/img/poster-show.png',
    });
  const read = { read_at: new Date(yesterday).toISOString() };
  return [
    item('n-film', Math.max(midnight, now - 5 * MINUTE), {
      type: 'request.fulfilled',
      series_id: 'm2',
      series_title: 'Second Title',
      reason_flags: { media_type: 'movie' },
      poster_url: '/img/poster-film.png',
    }),
    episode(3),
    item('n-approved', yesterday - MINUTE / 2, {
      type: 'request.approved',
      reason_flags: { media_type: 'movie', tmdb_id: 102, title: 'The Seventh Allotment' },
      ...read,
    }),
    episode(2),
    episode(1),
    item('n-declined', yesterday - 30 * 24 * 60 * MINUTE, {
      type: 'request.declined',
      reason_flags: {
        media_type: 'series',
        title: 'Night Bus Society',
        reason: 'Zu viele Staffeln',
      },
    }),
    item('n-webhook', yesterday - 40 * 24 * 60 * MINUTE, {
      type: 'webhook.auto_disabled',
      ...read,
    }),
  ];
}

export const notificationsArea: Area = (options) => {
  const items = inbox();
  const unread = () => items.filter(({ read_at }) => !read_at);
  const markRead = (item: Item) => (item.read_at ??= new Date().toISOString());
  return {
    recordedBodies: /^\/api\/v2\/notifications\/read-all$/,
    answer({ route, params, send, sendNothing }) {
      if (!options.notifications) return false;
      switch (route) {
        case 'GET /api/v2/notifications/capabilities':
          // The app reads nothing else of it.
          return send(200, { allowed: true, state: 'available', in_app: { enabled: true } });
        case 'GET /api/v2/notifications/unread-count':
          return send(200, { count: unread().length });
        case 'GET /api/v2/notifications':
          return send(200, {
            items: params.get('status') === 'unread' ? unread() : items,
            page: { has_more: false },
            read_cutoff: 'cutoff',
          });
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
