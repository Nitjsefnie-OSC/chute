import { act, renderHook, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { delay, HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import type { components } from '../../api/generated/schema';
import { SiloProvider } from '../../app/SiloContext';
import { BASE_URL, problemResponse } from '../../test/apiFixtures';
import { KEY, pressKey } from '../../test/keys';
import {
  notification,
  notificationCapabilities,
  NOTIFICATIONS,
} from '../../test/notificationsFixtures';
import { renderWithSilo, testDevice } from '../../test/renderFlow';
import { serveSettings } from '../../test/settingsFixtures';
import { signedInSession } from '../../test/spoilerFixtures';
import { NotificationsMemory } from './notificationsMemory';
import { NotificationsScreen } from './NotificationsScreen';
import { useNotificationsOffered } from './queries';

type Page = components['schemas']['NotificationListOutputBody'];

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const says = (more: Parameters<typeof notificationCapabilities>[0]) => () =>
  HttpResponse.json(notificationCapabilities(more));
const yes = says({});
const refuses = (status: number) => () => problemResponse('refused', status);

it.each<[string, reads: (() => Response)[], offered: boolean]>([
  ['the server says yes', [yes], true],
  ['a later read fails', [yes, refuses(500)], true],
  ['the route is missing later', [yes, refuses(404)], false],
  ['the first read fails', [refuses(500)], false],
  ['the profile may not', [says({ allowed: false })], false],
  ['they are not set up', [says({ state: 'not_configured' })], false],
  ['the inbox is off', [says({ in_app: { enabled: false } })], false],
])('whether there is a page when %s', async (_, reads, offered) => {
  let read = 0;
  let asked = 0;
  server.use(
    http.get(`${NOTIFICATIONS}/capabilities`, () => {
      asked += 1;
      return reads[read]!();
    }),
  );
  const queryClient = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  const session = signedInSession();
  const { result } = renderHook(useNotificationsOffered, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={queryClient}>
        <SiloProvider baseUrl={BASE_URL} session={session} device={testDevice}>
          {children}
        </SiloProvider>
      </QueryClientProvider>
    ),
  });
  const readAgain = () =>
    act(async () => {
      await queryClient.refetchQueries();
      // React Query tells the hook a task later.
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  // Not before the first answer.
  expect(result.current).toBe(false);
  for (; read < reads.length; read += 1) await readAgain();
  expect(result.current).toBe(offered);

  // Only a server without the route is not asked any more.
  read = reads.length - 1;
  const before = asked;
  await readAgain();
  expect(asked > before).toBe(reads[read]!().status !== 404);
});

/** Five films on two pages; one has come in between the two reads, so the second repeats the last one. */
function serveInbox() {
  const film = (number: number) =>
    notification({
      id: `n${number}`,
      type: 'request.approved',
      reason_flags: { title: `Film ${number}` },
    });
  const page = (cutoff: string, from: number, next_cursor?: string): Page => ({
    items: Array.from({ length: 3 }, (_, i) => film(from + i)),
    page: { has_more: !!next_cursor, next_cursor },
    read_cutoff: cutoff,
  });
  server.use(
    http.get(NOTIFICATIONS, ({ request }) =>
      HttpResponse.json(
        new URL(request.url).searchParams.has('cursor') ? page('second', 3) : page('first', 1, 'c'),
      ),
    ),
    http.get(`${NOTIFICATIONS}/unread-count`, () => HttpResponse.json({ count: 5 })),
    http.get(`${BASE_URL}/api/v2/requests/status`, refuses(404)),
  );
  serveSettings(server);
  const ignore = () => undefined;
  renderWithSilo(
    <NotificationsScreen
      memory={new NotificationsMemory()}
      onOpenDetail={ignore}
      onOpenRequest={ignore}
    />,
    { session: signedInSession() },
  );
}
const button = (name: string | RegExp) => screen.getByRole('button', { name });

it('marks all as read up to where the first page was read, with the second one loaded', async () => {
  serveInbox();
  const through: unknown[] = [];
  server.use(
    http.post(`${NOTIFICATIONS}/read-all`, async ({ request }) => {
      through.push(await request.json());
      await delay(50);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  await waitFor(() => expect(button(/Film 5/)).toBeInTheDocument());
  expect(screen.getAllByRole('button', { name: /Film 3/ })).toHaveLength(1);
  act(() => button('Mark all as read').click());
  await waitFor(() => expect(button('Mark all as read')).toHaveAttribute('aria-disabled', 'true'));
  act(() => button('Mark all as read').click());
  await waitFor(() => expect(button('Mark all as read')).toHaveAttribute('aria-disabled', 'false'));
  expect(through).toEqual([{ through: 'first' }]);
});

it('says when a notification could not be marked, and reads the list again', async () => {
  serveInbox();
  const read = vi.fn();
  server.events.on('request:start', ({ request }) => {
    if (request.url.startsWith(`${NOTIFICATIONS}?`)) read();
  });
  server.use(http.post(`${NOTIFICATIONS}/n1/read`, refuses(500)));
  await waitFor(() => expect(button(/Film 5/)).toBeInTheDocument());
  expect(read).toHaveBeenCalledTimes(2);
  await waitFor(() => expect(document.activeElement).not.toBe(document.body));
  await pressKey(KEY.down);
  expect(button(/Film 1/)).toHaveFocus();
  await pressKey(KEY.enter);
  expect(await screen.findByText('The notification could not be marked as read.')).toBeVisible();
  await waitFor(() => expect(read).toHaveBeenCalledTimes(4));
  server.events.removeAllListeners();
});

it('shows the count from after the marking, not one that was asked for before it', async () => {
  serveInbox();
  const held: (() => void)[] = [];
  server.use(
    http.get(`${NOTIFICATIONS}/unread-count`, async () => {
      const count = held.length === 0 ? 5 : 4;
      const wait = new Promise<void>((resolve) => held.push(resolve));
      if (count === 5) await wait;
      return HttpResponse.json({ count });
    }),
    http.post(`${NOTIFICATIONS}/n1/read`, () => new HttpResponse(null, { status: 204 })),
  );
  await waitFor(() => expect(button(/Film 1/)).toBeInTheDocument());
  await waitFor(() => expect(held).toHaveLength(1));
  act(() => button(/Film 1/).click());
  expect(await screen.findByRole('tab', { name: 'Unread (4)' })).toBeInTheDocument();
  await act(async () => {
    held[0]!();
    await delay(50);
  });
  expect(screen.getByRole('tab', { name: 'Unread (4)' })).toBeInTheDocument();
});
