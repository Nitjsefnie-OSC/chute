import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import type { ReactNode } from 'react';
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { SiloProvider } from '../../app/SiloContext';
import { BASE_URL, problemResponse } from '../../test/apiFixtures';
import { testDevice } from '../../test/renderFlow';
import { REQUESTS, requestsStatus } from '../../test/requestsFixtures';
import { signedInSession } from '../../test/spoilerFixtures';
import { useRequestsOffered } from './queries';

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const says = (status: Parameters<typeof requestsStatus>[0]) => () =>
  HttpResponse.json(requestsStatus(status));
const yes = says({});
const refuses = (status: number) => () => problemResponse('refused', status);

it.each<[string, reads: (() => Response)[], offered: boolean]>([
  ['the server says yes', [yes], true],
  ['a later read fails', [yes, refuses(500)], true],
  ['the server is out of reach later', [yes, () => HttpResponse.error()], true],
  ['the route is missing later', [yes, refuses(404)], false],
  ['the first read fails', [refuses(500)], false],
  ['the route is missing', [refuses(404)], false],
  ['requests are switched off', [says({ requests_enabled: false })], false],
  ['the profile may not request', [says({ allowed: false })], false],
])('whether requests are offered when %s', async (_, reads, offered) => {
  const answered = new Set<number>();
  let read = 0;
  server.use(
    http.get(`${REQUESTS}/status`, () => {
      answered.add(read);
      return reads[read]!();
    }),
  );
  const queryClient = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  const session = signedInSession();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <SiloProvider baseUrl={BASE_URL} session={session} device={testDevice}>
        {children}
      </SiloProvider>
    </QueryClientProvider>
  );
  const { result } = renderHook(useRequestsOffered, { wrapper });
  // Not before the first answer.
  expect(result.current).toBe(false);
  for (; read < reads.length; read += 1) {
    await act(async () => {
      await queryClient.refetchQueries();
      // React Query tells the hook a task later.
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
  expect(answered.size).toBe(reads.length);
  expect(result.current).toBe(offered);
});
