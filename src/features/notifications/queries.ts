import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import { toApiError } from '../../api/client';
import type { components } from '../../api/generated/schema';
import { lacksRoute } from '../../api/problem';
import { useNotify } from '../../app/notice';
import { useSilo } from '../../app/SiloContext';
import { useT, type MessageKey } from '../../i18n';
import { retryUnlessMissing } from '../detail/queries';
import type { NotificationFilter } from './notificationsMemory';

type S = components['schemas'];
export type Notification = S['NotificationItem'];
type NotificationPage = S['NotificationListOutputBody'];

const PAGE_SIZE = 50;

/** Every read of a profile's notifications starts with it; whether there are any at all is apart. */
const readsOf = (baseUrl: string, profileId: string) => ['notifications', baseUrl, profileId];

function useReader() {
  const { client, baseUrl, session } = useSilo();
  const profileId = session.get()?.profileId ?? '';
  return { client, baseUrl, profileId, reads: readsOf(baseUrl, profileId) };
}

/**
 * Whether the server keeps notifications for this profile. Only its own yes counts, and that holds while a
 * later read fails, unless the server turns out to have no such route; then it is not asked again.
 */
export function useNotificationsOffered(): boolean {
  const { client, baseUrl, profileId } = useReader();
  const { data, error } = useQuery({
    queryKey: ['notificationsOffered', baseUrl, profileId],
    retry: retryUnlessMissing,
    enabled: (query) => !lacksRoute(query.state.error),
    queryFn: async () => {
      const { data, error, response } = await client.GET('/api/v2/notifications/capabilities', {});
      if (!data) throw toApiError(error, response);
      return data.allowed && data.state === 'available' && data.in_app.enabled;
    },
  });
  return data === true && !lacksRoute(error);
}

/** How many are unread, 0 until it is known. */
export function useUnreadCount(enabled = true): number {
  const { client, reads } = useReader();
  const { data = 0 } = useQuery({
    queryKey: [...reads, 'count'],
    enabled,
    // Not every server tells of new ones over the socket, and none does while the app is in the background.
    refetchOnWindowFocus: 'always',
    queryFn: async () => {
      const { data, error, response } = await client.GET('/api/v2/notifications/unread-count', {});
      if (!data) throw toApiError(error, response);
      return data.count;
    },
  });
  return data;
}

/** One that came in between two reads moves the others on, so a page can repeat the end of the last one. */
function asList({ pages }: InfiniteData<NotificationPage>) {
  const byId = new Map(pages.flatMap(({ items }) => items).map((item) => [item.id, item]));
  return { items: [...byId.values()], cutoff: pages[0]!.read_cutoff };
}

/**
 * The profile's notifications, newest first, as far as they are loaded. `cutoff` is the server's mark for
 * what the first page showed: read up to there, what arrived later stays unread.
 */
export function useNotifications(filter: NotificationFilter) {
  const { client, reads } = useReader();
  return useInfiniteQuery({
    queryKey: [...reads, 'list', filter],
    refetchOnWindowFocus: 'always',
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await client.GET('/api/v2/notifications', {
        params: { query: { status: filter, limit: PAGE_SIZE, cursor: pageParam } },
      });
      if (!data) throw toApiError(error, response);
      return data;
    },
    getNextPageParam: ({ page }) => (page?.has_more ? page.next_cursor : undefined),
    select: asList,
  });
}

/**
 * List and count are read again. What is on its way is cancelled first: a first read would otherwise be
 * waited for, and it can still have the old state. `all` includes the page that a title covers.
 */
export async function readNotificationsAgain(
  queryClient: QueryClient,
  baseUrl: string,
  profileId: string,
  refetchType: 'active' | 'all',
) {
  const queryKey = readsOf(baseUrl, profileId);
  await queryClient.cancelQueries({ queryKey });
  await queryClient.invalidateQueries({ queryKey, refetchType });
}

/** One that went through stays pending until the page shows it; one that failed can be tried again at once. */
function useMarking(
  send: (variable: string) => Promise<{ error?: unknown; response: Response }>,
  failed: MessageKey,
) {
  const { baseUrl, profileId } = useReader();
  const queryClient = useQueryClient();
  const notify = useNotify();
  const t = useT();
  return useMutation({
    mutationFn: async (variable: string) => {
      const { error, response } = await send(variable);
      if (!response.ok) throw toApiError(error, response);
    },
    onError: () => notify(t(failed)),
    onSettled: async (_, error) => {
      const readAgain = readNotificationsAgain(queryClient, baseUrl, profileId, 'all');
      if (!error) await readAgain;
    },
  });
}

/** Marks the notification with this id. */
export function useMarkRead() {
  const { client } = useSilo();
  return useMarking(
    (id) => client.POST('/api/v2/notifications/{id}/read', { params: { path: { id } } }),
    'notifications.markFailed',
  );
}

/** Marks everything up to this `cutoff`. */
export function useMarkAllRead() {
  const { client } = useSilo();
  return useMarking(
    (through) => client.POST('/api/v2/notifications/read-all', { body: { through } }),
    'notifications.markAllFailed',
  );
}
