import type { QueryClient } from '@tanstack/react-query';
import { notLosingTitles } from '../features/lists/removals';
import { notificationRefreshes } from '../features/notifications/refreshes';
import { catalogRefreshes } from './catalogReads';
import { watchEvents } from './eventSocket';
import type { SiloContextValue } from './SiloContext';

/** Keeps what the screens of the open profile have read in step with the server's events. */
export function watchProfile(silo: SiloContextValue, client: QueryClient) {
  const { baseUrl } = silo;
  return watchEvents(silo, (profileId) => {
    const reads = catalogRefreshes(client, baseUrl, profileId);
    const notifications = notificationRefreshes(client, baseUrl, profileId);
    return {
      channels: {
        catalog(frame) {
          if (frame.type !== 'event' || frame.event !== 'catalog.item.changed') return;
          const data = frame.data as Record<string, unknown> | null;
          if (data?.change !== 'metadata_updated') return;
          const { content_id: id, library_id: library } = data;
          if (typeof id !== 'string' || !id.trim()) return;
          if (library !== undefined && (typeof library !== 'string' || !library.trim())) return;
          reads.edit(id, library);
        },
        notifications: notifications.frame,
      },
      onGap: reads.catchUp,
      onDisconnect() {
        reads.reset();
        notifications.reset();
      },
      onReturn: notifications.catchUp,
      onAccessChanged() {
        const canRefresh = notLosingTitles(client);
        void client.invalidateQueries({
          predicate(query) {
            // Viewer reads key the profile immediately after the server, except the account's picker.
            const key = query.queryKey;
            const server = key.indexOf(baseUrl);
            return (
              server !== -1 &&
              (key[server + 1] === profileId || key[0] === 'profiles') &&
              canRefresh(query)
            );
          },
        });
      },
    };
  });
}
