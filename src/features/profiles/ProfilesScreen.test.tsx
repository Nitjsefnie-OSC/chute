import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { Session } from '../../api/session';
import { BASE_URL, account, problem } from '../../test/apiFixtures';
import { profile, profileCollection } from '../../test/flowFixtures';
import { KEY, pressKey } from '../../test/keys';
import { memoryStorage, renderWithSilo } from '../../test/renderFlow';
import { getCurrentFocusKey, setFocus } from '../../app/nav';
import { ProfilesScreen } from './ProfilesScreen';

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function signedIn() {
  const session = new Session(memoryStorage());
  session.set({
    accessToken: 'a',
    refreshToken: 'r',
    expiresAt: Date.now() + 3600_000,
    user: account,
  });
  return session;
}

function listProfiles(items: ReturnType<typeof profile>[]) {
  server.use(
    http.get(`${BASE_URL}/api/v2/profiles`, () => HttpResponse.json(profileCollection(items))),
  );
}

function setup(options: { autoSelect?: boolean } = {}) {
  const onSelected = vi.fn();
  const session = signedIn();
  const view = renderWithSilo(
    <ProfilesScreen
      autoSelect={options.autoSelect ?? true}
      skeletonTiles={3}
      onTilesShown={vi.fn()}
      onSelected={onSelected}
    />,
    { session },
  );
  return { onSelected, ...view };
}

const two = [
  profile({ id: 'p1', name: 'alex' }),
  profile({ id: 'p2', name: 'Sam', has_pin: true, is_primary: false }),
];

/** Opens the PIN prompt of "Sam". */
async function openPin() {
  fireEvent.click(await screen.findByRole('button', { name: /Sam/ }));
  await screen.findByTestId('pin-entry');
}

function verifyPin(valid: boolean, token?: string) {
  const bodies: unknown[] = [];
  server.use(
    http.post(`${BASE_URL}/api/v2/profiles/p2/verify-pin`, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({
        valid,
        expires_at: null,
        ...(token ? { profile_token: token } : {}),
      });
    }),
  );
  return bodies;
}

const typeDigits = (digits: string) => {
  for (const d of digits) fireEvent.keyDown(window, { key: d, keyCode: 48 + Number(d) });
};

describe('ProfilesScreen', () => {
  it('shows a loading cue while the profiles load', async () => {
    server.use(
      http.get(`${BASE_URL}/api/v2/profiles`, async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
        return HttpResponse.json(profileCollection(two));
      }),
    );
    setup();
    const cue = screen.getByRole('status', { name: 'Loading profiles …' });
    expect(await screen.findByTestId('profile-list')).toBeInTheDocument();
    expect(cue).not.toBeInTheDocument();
  });

  it('selects a single profile without a PIN automatically', async () => {
    listProfiles([profile({ id: 'p1' })]);
    const { onSelected, session } = setup();
    await waitFor(() => expect(onSelected).toHaveBeenCalledTimes(1));
    expect(session.get()).toMatchObject({ profileId: 'p1' });
    expect(session.get()?.profileToken).toBeUndefined();
    expect(screen.queryByTestId('profile-list')).not.toBeInTheDocument();
  });

  it('shows the list for a single profile when auto-select is off', async () => {
    listProfiles([profile({ id: 'p1', name: 'Alex' })]);
    const { onSelected } = setup({ autoSelect: false });
    expect(await screen.findByTestId('profile-list')).toBeInTheDocument();
    expect(onSelected).not.toHaveBeenCalled();
  });

  it('does not auto-select a single profile that has a PIN', async () => {
    listProfiles([profile({ id: 'p1', has_pin: true })]);
    const { onSelected } = setup();
    expect(await screen.findByTestId('profile-list')).toBeInTheDocument();
    expect(onSelected).not.toHaveBeenCalled();
  });

  it('lists several profiles as tiles with the name, and the first one has the focus', async () => {
    listProfiles(two);
    setup();
    const list = await screen.findByTestId('profile-list');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent("Who's watching?");
    // Two profiles and the Add profile tile (alex is the primary profile).
    expect(list.querySelectorAll('button')).toHaveLength(3);
    expect(screen.getByRole('button', { name: /alex/ })).toHaveTextContent('alex');
    expect(screen.getByRole('button', { name: /Sam/ })).toHaveTextContent('Sam');
    // The first profile has the focus, so Enter on the remote picks it.
    expect(screen.getByRole('button', { name: /alex/ })).toHaveFocus();
  });

  it('selects a profile without a PIN on click', async () => {
    listProfiles(two);
    const { onSelected, session } = setup();
    fireEvent.click(await screen.findByRole('button', { name: /alex/ }));
    expect(onSelected).toHaveBeenCalledTimes(1);
    expect(session.get()).toMatchObject({ profileId: 'p1' });
  });

  it('ignores Back on the list', async () => {
    listProfiles(two);
    setup();
    await screen.findByTestId('profile-list');
    fireEvent.keyDown(window, { keyCode: 461 });
    expect(screen.getByTestId('profile-list')).toBeInTheDocument();
  });

  it.each([
    ['succeeds', () => new HttpResponse(null, { status: 204 })],
    ['fails', () => HttpResponse.error()],
  ])('Sign out clears the session when logout %s', async (_name, answer) => {
    listProfiles(two);
    let auth: string | null = null;
    server.use(
      http.post(`${BASE_URL}/api/v2/auth/logout`, ({ request }) => {
        auth = request.headers.get('Authorization');
        return answer();
      }),
    );
    const { session } = setup();
    await screen.findByTestId('profile-list');
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    fireEvent.click(
      within(await screen.findByTestId('signout-dialog')).getByRole('button', { name: 'Sign out' }),
    );
    await waitFor(() => expect(session.get()).toBeNull());
    expect(auth).toBe('Bearer a');
  });

  describe('Sign out confirmation', () => {
    async function openDialog() {
      listProfiles(two);
      let logouts = 0;
      server.use(
        http.post(`${BASE_URL}/api/v2/auth/logout`, () => {
          logouts += 1;
          return new HttpResponse(null, { status: 204 });
        }),
      );
      const view = setup();
      await screen.findByTestId('profile-list');
      fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
      await screen.findByTestId('signout-dialog');
      return { ...view, logouts: () => logouts };
    }

    it('asks first, names the server and has Cancel focused', async () => {
      await openDialog();
      expect(screen.getByRole('dialog')).toHaveTextContent(/Sign out of .+\?/);
      await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus());
    });

    it('keeps the focus in the dialog when the profiles arrive while it is open', async () => {
      let release: () => void = () => undefined;
      const gate = new Promise<void>((resolve) => (release = resolve));
      server.use(
        http.get(`${BASE_URL}/api/v2/profiles`, async () => {
          await gate;
          return HttpResponse.json(profileCollection(two));
        }),
      );
      setup();
      // The sign-out button is the only control while the list loads, and holds the focus.
      await waitFor(() => expect(screen.getByRole('button', { name: 'Sign out' })).toHaveFocus());
      await pressKey(KEY.enter);
      await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus());
      release();
      await screen.findByTestId('profile-list');
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    });

    it('Cancel keeps the session and sends nothing', async () => {
      const { session, logouts } = await openDialog();
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(screen.queryByTestId('signout-dialog')).not.toBeInTheDocument());
      await new Promise((resolve) => setTimeout(resolve, 30));
      expect(session.get()).not.toBeNull();
      expect(logouts()).toBe(0);
    });

    it('Back closes the dialog instead of the exit popup and keeps the session', async () => {
      const { session, logouts } = await openDialog();
      fireEvent.keyDown(window, { keyCode: 461 });
      await waitFor(() => expect(screen.queryByTestId('signout-dialog')).not.toBeInTheDocument());
      expect(screen.queryByTestId('exit-dialog')).not.toBeInTheDocument();
      expect(session.get()).not.toBeNull();
      expect(logouts()).toBe(0);
    });
  });

  it('shows an error with Try again when the profiles cannot be loaded', async () => {
    server.use(
      http.get(
        `${BASE_URL}/api/v2/profiles`,
        () => HttpResponse.json(problem('internal', 500), { status: 500 }),
        {
          once: true,
        },
      ),
    );
    setup();
    expect(await screen.findByTestId('error-state')).toHaveTextContent('could not be loaded');
    listProfiles(two);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('profile-list')).toBeInTheDocument();
  });

  it('says when the account has no profile', async () => {
    listProfiles([]);
    setup();
    expect(await screen.findByText('This account has no profile.')).toBeInTheDocument();
  });
});

describe('PIN entry', () => {
  it('takes the PIN from the remote number keys and verifies it', async () => {
    listProfiles(two);
    const bodies = verifyPin(true, 'pvt_abc');
    const { onSelected, session } = setup();
    await openPin();
    typeDigits('123');
    expect(bodies).toEqual([]);
    typeDigits('4');
    await waitFor(() => expect(onSelected).toHaveBeenCalledTimes(1));
    expect(bodies).toEqual([{ pin: '1234' }]);
    expect(session.get()).toMatchObject({ profileId: 'p2', profileToken: 'pvt_abc' });
  });

  it('submits once even if pad clicks or more digits arrive while checking', async () => {
    listProfiles(two);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const bodies: unknown[] = [];
    server.use(
      http.post(`${BASE_URL}/api/v2/profiles/p2/verify-pin`, async ({ request }) => {
        bodies.push(await request.json());
        await gate;
        return HttpResponse.json({ valid: true, expires_at: null, profile_token: 'pvt_once' });
      }),
    );
    const { onSelected } = setup();
    await openPin();
    typeDigits('1234');
    await waitFor(() => expect(bodies).toEqual([{ pin: '1234' }]));
    typeDigits('5678');
    fireEvent.click(screen.getByRole('button', { name: '9' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    release();
    await waitFor(() => expect(onSelected).toHaveBeenCalledTimes(1));
    expect(bodies).toEqual([{ pin: '1234' }]);
  });
  it('takes the PIN from the on-screen digit pad', async () => {
    listProfiles(two);
    const bodies = verifyPin(true, 'pvt_pad');
    const { onSelected, session } = setup();
    await openPin();
    for (const digit of ['9', '0', '7', '2']) {
      fireEvent.click(screen.getByRole('button', { name: digit }));
    }
    await waitFor(() => expect(onSelected).toHaveBeenCalledTimes(1));
    expect(bodies).toEqual([{ pin: '9072' }]);
    expect(session.get()?.profileToken).toBe('pvt_pad');
  });

  it('deletes the last digit with the Delete key of the pad', async () => {
    listProfiles(two);
    const bodies = verifyPin(true, 'pvt_x');
    setup();
    await openPin();
    typeDigits('125');
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    typeDigits('34');
    await waitFor(() => expect(bodies).toEqual([{ pin: '1234' }]));
  });

  it('deletes one digit per repeat while OK is held on Delete, and takes a held digit once', async () => {
    listProfiles(two);
    setup();
    await openPin();
    const dots = () => screen.getByTestId('pin-dots').getAttribute('aria-label');
    /** OK on the key, held for `repeats` repeats and released. */
    const hold = async (id: string, repeats: number) => {
      await act(async () => void (await setFocus(`pin-${id}`)));
      for (let i = 0; i <= repeats; i += 1) {
        await act(async () => {
          fireEvent.keyDown(document.activeElement!, { keyCode: KEY.enter, repeat: i > 0 });
          await new Promise((resolve) => setTimeout(resolve, 5));
        });
      }
      fireEvent.keyUp(document.activeElement!, { keyCode: KEY.enter });
      await act(() => new Promise<void>((resolve) => setTimeout(resolve, 5)));
    };
    await hold('7', 3);
    expect(dots()).toBe('1 digits entered');
    typeDigits('12');
    await hold('delete', 1);
    expect(dots()).toBe('1 digits entered');
    await hold('delete', 4);
    expect(dots()).toBe('0 digits entered');
    expect(getCurrentFocusKey()).toBe('pin-delete');
  });

  it('shows the Delete key as a backspace icon, named by aria-label, without text', async () => {
    listProfiles(two);
    setup();
    await openPin();
    const key = screen.getByRole('button', { name: 'Delete' });
    expect(key).toHaveAttribute('aria-label', 'Delete');
    expect(key.textContent).toBe('');
    expect(key.querySelector('svg')).not.toBeNull();
  });

  it('keeps pin-screen off the list and the create form (picker stays on the list)', async () => {
    listProfiles(two);
    setup();
    await screen.findByTestId('profile-list');
    expect(screen.getByTestId('profiles-screen')).toHaveClass('picker');
    expect(screen.getByTestId('profiles-screen')).not.toHaveClass('pin-screen');
    fireEvent.click(screen.getByRole('button', { name: 'Add profile' }));
    await screen.findByRole('heading', { name: 'New profile' });
    expect(screen.getByTestId('profiles-screen')).not.toHaveClass('pin-screen');
    expect(screen.getByTestId('profiles-screen')).not.toHaveClass('picker');
  });

  it('marks the PIN screen for centring, as the picker is marked', async () => {
    listProfiles(two);
    setup();
    await openPin();
    expect(screen.getByTestId('profiles-screen')).toHaveClass('pin-screen');
  });

  it('is operable with arrows and Enter only (digit pad grid)', async () => {
    listProfiles(two);
    const bodies = verifyPin(true, 'pvt_x');
    setup();
    await openPin();
    // Focus starts on 1; choose 5, 8, 0, 0 without ever finding a submit key.
    await waitFor(() => expect(screen.getByRole('button', { name: '1' })).toHaveFocus());
    await pressKey(KEY.down);
    await pressKey(KEY.right);
    expect(screen.getByRole('button', { name: '5' })).toHaveFocus();
    await pressKey(KEY.enter);
    expect(screen.getByTestId('pin-dots')).toHaveAttribute('aria-label', '1 digits entered');
    await pressKey(KEY.down);
    await pressKey(KEY.enter);
    await pressKey(KEY.down);
    expect(screen.getByRole('button', { name: '0' })).toHaveFocus();
    await pressKey(KEY.enter);
    await pressKey(KEY.enter);
    await waitFor(() => expect(bodies).toEqual([{ pin: '5800' }]));
  });

  it('shows the wrong-PIN message, clears the entry and stays on the PIN screen', async () => {
    listProfiles(two);
    verifyPin(false);
    const { onSelected, session } = setup();
    await openPin();
    typeDigits('0000');
    expect(await screen.findByTestId('pin-message')).toHaveTextContent(
      'Wrong PIN. Chute only accepts four digits. Change a longer or shorter PIN in another Silo client (e.g. the web app).',
    );
    expect(screen.getByTestId('pin-dots')).toHaveAttribute('aria-label', '0 digits entered');
    expect(onSelected).not.toHaveBeenCalled();
    expect(session.get()?.profileId).toBeUndefined();
    fireEvent.keyDown(window, { keyCode: 461 });
    expect(await screen.findByTestId('profile-list')).toBeInTheDocument();
  });

  it.each([
    ['300', 'Try again in 5 min.'],
    ['45', 'Try again in 45 s.'],
  ])('shows the lockout with the wait time for Retry-After %s', async (retryAfter, text) => {
    listProfiles(two);
    server.use(
      http.post(`${BASE_URL}/api/v2/profiles/p2/verify-pin`, () =>
        HttpResponse.json(problem('rate_limited', 429), {
          status: 429,
          headers: { 'Retry-After': retryAfter },
        }),
      ),
    );
    const { onSelected } = setup();
    await openPin();
    typeDigits('1111');
    expect(await screen.findByTestId('pin-message')).toHaveTextContent(text);
    expect(onSelected).not.toHaveBeenCalled();
  });

  it('does not replay a failed check by itself', async () => {
    listProfiles(two);
    let calls = 0;
    server.use(
      http.post(`${BASE_URL}/api/v2/profiles/p2/verify-pin`, () => {
        calls += 1;
        return HttpResponse.json(problem('internal', 503), { status: 503 });
      }),
    );
    setup();
    await openPin();
    typeDigits('1111');
    expect(await screen.findByTestId('pin-message')).toHaveTextContent('could not be checked');
    expect(calls).toBe(1);
  });

  it('sends nothing until four digits are entered', async () => {
    listProfiles(two);
    const bodies = verifyPin(true, 't');
    setup();
    await openPin();
    expect(screen.queryByRole('button', { name: 'OK' })).not.toBeInTheDocument();
    typeDigits('123');
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(bodies).toEqual([]);
  });

  it('returns from the PIN prompt to the list with Back, not out of the screen', async () => {
    listProfiles(two);
    const { session } = setup();
    await openPin();
    fireEvent.keyDown(window, { keyCode: 461 });
    expect(await screen.findByTestId('profile-list')).toBeInTheDocument();
    expect(session.get()).not.toBeNull();
  });
});

describe('PIN entry key sources and length', () => {
  it('accepts digits that arrive with keyCode only (top row and numpad)', async () => {
    listProfiles(two);
    const bodies = verifyPin(true, 't');
    setup();
    await openPin();
    fireEvent.keyDown(window, { key: 'Unidentified', keyCode: 49 });
    fireEvent.keyDown(window, { keyCode: 97 });
    fireEvent.keyDown(window, { key: 'Unidentified', keyCode: 48 });
    fireEvent.keyDown(window, { keyCode: 105 });
    await waitFor(() => expect(bodies).toEqual([{ pin: '1109' }]));
  });
});
