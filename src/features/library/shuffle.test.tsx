// The Shuffle button of a library's header: when it shows, what it sends and what it opens.
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { components } from '../../api/generated/schema';
import { Session } from '../../api/session';
import { BASE_URL, account } from '../../test/apiFixtures';
import { library } from '../../test/flowFixtures';
import { serveLibrary } from '../../test/libraryFixtures';
import { memoryStorage, renderWithSilo } from '../../test/renderFlow';
import { film, serveShuffle, shuffleCapability, shuffleOf } from '../../test/shuffleFixtures';
import { LibraryScreen } from './LibraryScreen';
import { LibraryMemory } from './libraryMemory';

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

/** Opens the Movies tab and waits until the server has said what it can shuffle. */
async function setup(capability?: Partial<components['schemas']['ShuffleCapability']>) {
  serveLibrary(server, { libraries: [library({ id: '7', name: 'Films', type: 'movies' })] });
  const shuffles = serveShuffle(server);
  let asked = 0;
  server.use(
    http.get(`${BASE_URL}/api/v2/shuffles/capabilities`, () => {
      asked += 1;
      return HttpResponse.json(shuffleCapability(capability));
    }),
  );
  const session = new Session(memoryStorage());
  session.set({
    accessToken: 'a',
    refreshToken: 'r',
    expiresAt: Date.now() + 3600_000,
    user: account,
    profileId: 'p1',
  });
  const onPlay = vi.fn();
  renderWithSilo(
    <LibraryScreen
      kind="movie"
      memory={new LibraryMemory()}
      onPlay={onPlay}
      onOpenDetail={vi.fn()}
      onExploreSection={vi.fn()}
      onOpenCollection={vi.fn()}
    />,
    { session },
  );
  await screen.findByTestId('view-pills');
  await waitFor(() => expect(asked).toBe(1));
  await new Promise((resolve) => setTimeout(resolve, 20));
  return { shuffles, onPlay };
}

const button = () => screen.queryByRole('button', { name: 'Shuffle' });

describe('Shuffle in a library', () => {
  it.each([
    ['cannot shuffle a library', { scope_kinds: ['series' as const] }],
    ['has shuffles switched off', { state: 'disabled' as const }],
    ['does not allow them to this profile', { allowed: false }],
  ])('is not there when the server %s', async (_, capability) => {
    await setup(capability);
    expect(button()).toBeNull();
  });

  it('starts one shuffle of the library, however often it is pressed, and plays its first title from the beginning', async () => {
    const { shuffles, onPlay } = await setup();
    shuffles.shuffle = shuffleOf(film('m4'), film('m5'));
    fireEvent.click(button()!);
    fireEvent.click(button()!);
    await waitFor(() => expect(onPlay).toHaveBeenCalled());
    expect(onPlay.mock.calls).toEqual([
      [
        expect.objectContaining({ content_id: 'm4' }),
        { kind: 'beginning' },
        { id: 'sh1', scopeTitle: 'Films' },
      ],
    ]);
    expect(shuffles.starts).toEqual([{ scope: { kind: 'library', id: '7' } }]);
  });

  it.each([
    [409, 'Nothing here can be played.'],
    [500, "Couldn't start shuffle."],
  ])(
    'says why it did not start on a %i, does not ask again by itself, and works on the next press',
    async (status, text) => {
      const { shuffles, onPlay } = await setup();
      shuffles.failing = status;
      fireEvent.click(button()!);
      expect(await screen.findByTestId('notice')).toHaveTextContent(text);
      expect(onPlay).not.toHaveBeenCalled();
      expect(shuffles.starts).toHaveLength(1);
      shuffles.failing = null;
      fireEvent.click(button()!);
      await waitFor(() => expect(onPlay).toHaveBeenCalledTimes(1));
    },
  );
});
