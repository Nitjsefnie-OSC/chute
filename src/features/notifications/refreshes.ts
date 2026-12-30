import type { QueryClient } from '@tanstack/react-query';
import { REQUEST_READS } from '../requests/queries';
import { readNotificationsAgain } from './queries';

/** What arrives within this time is read once: a scan can fulfil many requests at a stroke. */
const COLLECT_MS = 500;
const EVENTS: unknown[] = ['notification.created', 'notification.read'];

const isOfRequest = (notification: unknown) => {
  const type = (notification as { type?: unknown } | null | undefined)?.type;
  return typeof type === 'string' && type.startsWith('request.');
};

/** Reads again what the frames of the notifications' channel tell of. */
export function notificationRefreshes(
  queryClient: QueryClient,
  baseUrl: string,
  profileId: string,
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let requestsToo = false;

  function reset() {
    clearTimeout(timer);
    timer = undefined;
    requestsToo = false;
  }

  return {
    frame({ type, event, data }: { type?: unknown; event?: unknown; data?: unknown }) {
      if (type !== 'snapshot' && !(type === 'event' && EVENTS.includes(event))) return;
      // A snapshot lists the unread ones, and with them what became of requests while nobody listened.
      if ([data].flat().some(isOfRequest)) requestsToo = true;
      timer ??= setTimeout(() => {
        void readNotificationsAgain(queryClient, baseUrl, profileId, 'active');
        if (requestsToo) void queryClient.invalidateQueries({ queryKey: REQUEST_READS });
        reset();
      }, COLLECT_MS);
    },
    reset,
  };
}
