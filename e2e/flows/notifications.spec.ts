import { expect, test, type Page } from '@playwright/test';
import { openFromBar } from '../bar.ts';
import { fakeEpisode, fakeNotification } from '../fake/notifications.ts';
import { startFakeSilo, stopFakeServers, type FakeOptions } from '../fakeSilo.ts';
import { distIndexUrl } from '../paths.ts';
import { watchLines } from './support.ts';

test.afterAll(stopFakeServers);

test('Notifications: the number in the menu, a series unfolded, an episode and back onto its line, and all read', async ({
  page,
}) => {
  const { origin, seen } = await startFakeSilo(
    { notifications: true, series: true, episodeCount: 3 },
    page,
  );
  const press = (key: string) => page.keyboard.press(key);
  const focused = page.locator(':focus');
  const tab = page.getByRole('button', { name: 'Entdecken', exact: true });
  const entry = (name: string) => page.getByRole('menuitem', { name, exact: true });
  const line = page.getByTestId('notification').getByRole('button');
  const dot = (scope = focused) => scope.getByRole('img', { name: 'Ungelesen' });

  await page.goto(`${distIndexUrl}?server=${origin}`);
  await expect(page.getByLabel('Serveradresse')).toBeFocused();
  await press('ArrowDown');
  await press('Enter');
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeFocused({
    timeout: 10_000,
  });
  for (let i = 0; i < 3; i += 1) await press('ArrowRight');
  await expect(tab).toBeFocused();
  await press('Enter');
  await expect(entry('Benachrichtigungen, 5 ungelesen')).toBeVisible();
  await press('ArrowUp');
  await press('ArrowDown');
  await press('ArrowDown');
  await press('ArrowDown');
  await expect(entry('Benachrichtigungen, 5 ungelesen')).toBeFocused();
  await press('Enter');

  await expect(page.getByTestId('line-group')).toHaveText(['Heute', 'Gestern', 'Älter']);
  await expect(line).toContainText([
    'Dein angefragter Film ist jetzt da',
    'S01F01 – S01F03 · zuletzt „Episode 3“3 neu',
    'Deine Anfrage wurde genehmigt',
    'Deine Anfrage wurde abgelehnt · Grund: Zu viele Staffeln',
    'Ein Webhook funktioniert nicht mehr',
  ]);
  // The library need not have what was asked for, so its poster is TMDB's.
  await expect(line.filter({ hasText: 'The Seventh Allotment' }).locator('img')).toHaveAttribute(
    'src',
    /^https:\/\/image\.tmdb\.org\/.*\/poster-102\.jpg$/,
  );
  await press('ArrowDown');
  await expect(page.getByRole('tab', { name: 'Alle' })).toBeFocused();
  await press('ArrowDown');
  await expect(focused).toContainText('Second Title');
  await press('ArrowDown');
  await expect(focused).toContainText('A Show');

  // OK unfolds the series, folds it and unfolds it again; the focus stays.
  for (const lines of [8, 5, 8]) {
    await press('Enter');
    await expect(line).toHaveCount(lines);
    await expect(focused).toContainText('A Show');
    await expect(focused).toHaveAttribute('aria-expanded', String(lines === 8));
  }
  await press('ArrowDown');
  await press('ArrowDown');
  await expect(focused).toContainText('S01F02 — Episode 2');
  await expect(dot()).toHaveCount(1);
  await press('Enter');
  await expect(page.getByTestId('detail-primary')).toBeFocused();

  // Back lands on the line of the episode, which is read by now, and there is one less.
  await press('Escape');
  await expect(focused).toContainText('S01F02 — Episode 2');
  await expect(dot()).toHaveCount(0);
  await expect(line.filter({ hasText: 'A Show' })).toContainText('2 neu');
  await expect(page.getByRole('tab', { name: 'Ungelesen (4)' })).toBeAttached();

  // Back leads over the filters to the bar.
  await press('Escape');
  await expect(page.getByRole('tab', { name: 'Alle' })).toBeFocused();
  await press('ArrowLeft');
  await expect(focused).toHaveText('Alle als gelesen markieren');
  await press('Enter');
  await expect(page.getByRole('img', { name: 'Ungelesen' })).toHaveCount(0);
  await expect(focused).toHaveAttribute('aria-disabled', 'true');
  expect(seen.filter(({ body }) => body).map(({ body }) => body)).toEqual(['{"through":"cutoff"}']);
  await press('Escape');
  await expect(tab).toBeFocused();
  await press('Enter');
  await expect(entry('Benachrichtigungen')).toBeFocused();
});

const NOON = Date.parse('2026-12-30T12:00:00');
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const film = (id: string, title: string, at: number) =>
  fakeNotification(id, at, { type: 'watchlist.available', series_id: 'm2', series_title: title });

const COUNT = '/notifications/unread-count';
const UNREAD_LIST = '/notifications?status=unread';

/**
 * Takes a step that has the app read the count or a list, and ends when that read is through. The app joins
 * a read still under way when it comes back, and the answer to that one need not hold what came since.
 */
async function reading(page: Page, read: string, step: () => Promise<void>) {
  const [answer] = await Promise.all([
    page.waitForResponse((response) => response.url().includes(read)),
    step(),
  ]);
  await answer.finished();
}

/** Signs in at noon and opens the page, with the focus on the first line and nothing left to read. */
async function openPage(page: Page, options: FakeOptions) {
  await page.clock.install({ time: NOON });
  const { origin, seen } = await startFakeSilo({ series: true, episodeCount: 3, ...options }, page);
  await page.goto(`${distIndexUrl}?server=${origin}`);
  await expect(page.getByLabel('Serveradresse')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeFocused({
    timeout: 10_000,
  });
  await page.getByRole('button', { name: 'Entdecken', exact: true }).focus();
  await page.keyboard.press('Enter');
  // With its number: the bar's own read of the count is through.
  await page.getByRole('menuitem', { name: /^Benachrichtigungen, \d+ ungelesen$/ }).focus();
  await reading(page, COUNT, () => page.keyboard.press('Enter'));
  await expect(page.getByTestId('notifications-list')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  return { seen, line: page.getByTestId('notification').getByRole('button') };
}

/** The app comes back from the background. */
const comeBack = (page: Page) =>
  page.evaluate("document.dispatchEvent(new Event('visibilitychange', { bubbles: true }))");

test('Notifications, unread: what was opened is gone on return, down to the last one, and all marked at once', async ({
  page,
}) => {
  const items = [
    film('n-film', 'Second Title', NOON - MINUTE),
    fakeEpisode(3, NOON - DAY),
    fakeEpisode(2, NOON - DAY - MINUTE),
  ];
  const { line } = await openPage(page, { notifications: items });
  const press = (key: string) => page.keyboard.press(key);
  const focused = page.locator(':focus');
  const unread = page.getByRole('tab', { name: 'Ungelesen', exact: true });
  /** Opens the title of the focused line and comes back: the list is read after the mark and on return. */
  const visit = async () => {
    await reading(page, UNREAD_LIST, () => press('Enter'));
    await expect(page.getByTestId('detail-primary')).toBeFocused();
    await reading(page, UNREAD_LIST, () => press('Escape'));
    await expect(page.getByTestId('notifications')).toBeVisible();
  };

  await press('ArrowUp');
  await press('ArrowRight');
  await press('Enter');
  await expect(page.getByRole('tab', { name: 'Ungelesen (3)' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(line).toHaveCount(2);
  await press('ArrowDown');
  await expect(focused).toContainText('Second Title');
  await visit();
  await expect(focused).toContainText('A Show');
  await expect(line).toHaveCount(1);

  // Of two episodes one is left, and with that a line that opens it.
  await press('Enter');
  await press('ArrowDown');
  await expect(focused).toContainText('S01F03');
  await visit();
  await expect(line).toHaveCount(1);
  await expect(focused).toContainText('A ShowS01F02 — Episode 2');
  await expect(focused).not.toHaveAttribute('aria-expanded');
  await visit();
  await expect(page.getByTestId('notifications-empty')).toHaveText('Alles gelesen');
  await expect(unread).toBeFocused();
  await press('ArrowDown');
  await expect(unread).toBeFocused();

  // A line that is read without leaving the page hands the focus on as well.
  items.unshift(
    ...['Eins', 'Zwei'].map((title) =>
      fakeNotification(`n-${title}`, NOON, { type: 'issue.reply', reason_flags: { title } }),
    ),
  );
  await comeBack(page);
  await expect(line).toHaveCount(2);
  await press('ArrowDown');
  await expect(focused).toContainText('Eins');
  await press('Enter');
  await expect(focused).toContainText('Zwei');
  await expect(line).toHaveCount(1);

  await press('ArrowUp');
  await press('ArrowLeft');
  await press('ArrowLeft');
  const markAll = page.getByRole('button', { name: 'Alle als gelesen markieren' });
  await expect(markAll).toBeFocused();
  await press('Enter');
  await expect(page.getByTestId('notifications-empty')).toBeVisible();
  await expect(markAll).toBeFocused();
  await press('ArrowDown');
  await expect(unread).toBeFocused();
});

test('Notifications while the page is open: a line keeps the focus when others come and over midnight, and another tab starts it anew', async ({
  page,
}) => {
  const items = [
    fakeEpisode(1, NOON - 3 * MINUTE),
    film('n-film', 'Second Title', NOON - DAY),
    fakeEpisode(9, NOON - 3 * DAY, { id: 'n-old', read_at: '2026-12-28T12:00:00Z' }),
  ];
  const { line, seen } = await openPage(page, { notifications: items });
  const press = (key: string) => page.keyboard.press(key);
  const focused = page.locator(':focus');
  const groups = page.getByTestId('line-group');
  await expect(focused).toContainText('S01F01 — Episode 1');

  // Two come while the app is in the background; one joins the series that has the focus.
  items.unshift(film('n-new', 'Neuer Film', NOON), fakeEpisode(2, NOON - MINUTE));
  const counts = () => seen.filter(({ path }) => path.endsWith('/unread-count')).length;
  const before = counts();
  await comeBack(page);
  await expect(line.first()).toContainText('Neuer Film');
  await expect.poll(counts).toBe(before + 1);
  await expect(focused).toContainText('S01F01 – S01F02');
  await expect(focused).toBeInViewport({ ratio: 1 });
  await press('Enter');
  await press('ArrowDown');
  await press('ArrowDown');
  await expect(focused).toContainText('S01F01 — Episode 1');

  // At midnight they are yesterday's, as they stood. A day later they join the week's, folded.
  await page.clock.fastForward(12 * 60 * MINUTE + MINUTE);
  await expect(groups).toHaveText(['Gestern', 'Letzte 7 Tage']);
  await expect(focused).toContainText('S01F01 — Episode 1');
  await page.clock.fastForward(DAY);
  await expect(groups).toHaveText(['Letzte 7 Tage']);
  await expect(line).toHaveCount(3);
  await expect(focused).toHaveCount(1);
  await expect(page.getByTestId('notifications-list').locator(':focus')).toBeInViewport({
    ratio: 1,
  });

  // Unfolded and in "Unread", the page is left for another one and opened again.
  await line.filter({ hasText: 'A Show' }).focus();
  await press('Enter');
  await expect(line).toHaveCount(6);
  await press('Escape');
  await press('ArrowRight');
  await press('Enter');
  await openFromBar(page, 'Entdecken', 'Kalender');
  await page.getByRole('button', { name: 'Entdecken', exact: true }).focus();
  await press('Enter');
  await page.getByRole('menuitem', { name: /^Benachrichtigungen/ }).focus();
  await press('Enter');
  await expect(page.getByRole('tab', { name: 'Alle' })).toHaveAttribute('aria-selected', 'true');
  await expect(line).toHaveCount(3);
  await press('ArrowDown');
  await press('ArrowDown');
  await expect(focused).toContainText('Neuer Film');
});

test('Notifications, long series: unfolding, every step and folding slide the list, and no line in view is empty', async ({
  page,
}) => {
  const series = (id: string, at: number) =>
    Array.from({ length: 14 }, (_, index) =>
      fakeEpisode(14 - index, at - index * MINUTE, { id: `${id}-${index}`, series_id: id }),
    );
  const { line } = await openPage(page, {
    notifications: [
      ...series('top', NOON),
      ...Array.from({ length: 6 }, (_, i) => film(`n-film${i}`, `Film ${i}`, NOON - DAY - i)),
      ...series('end', NOON - 2 * DAY),
    ],
  });
  // Unfolding the last series moves it from the window's foot to its middle.
  await watchLines(page, 600);
  const press = async (key: string, index: number) => {
    await page.keyboard.press(key);
    await expect(line.and(page.locator(':focus'))).toHaveCount(1);
    await expect
      .poll(() =>
        page.evaluate(
          `[...document.querySelectorAll('.line-item')].findIndex((item) => item.contains(document.activeElement))`,
        ),
      )
      .toBe(index);
    await expect
      .poll(() =>
        page.getByTestId('notifications-list').evaluate((list) => list.getAnimations().length),
      )
      .toBe(0);
    await expect(page.locator(':focus')).toBeInViewport({ ratio: 1 });
  };
  const jumps = () => page.evaluate('window.jumps');

  // The last one, at the list's end.
  for (let index = 1; index <= 7; index += 1) await press('ArrowDown', index);
  await press('Enter', 7);
  await expect(page.locator(':focus')).toHaveAttribute('aria-expanded', 'true');
  for (let index = 8; index <= 21; index += 1) await press('ArrowDown', index);
  for (let index = 20; index >= 7; index -= 1) await press('ArrowUp', index);
  await press('Enter', 7);
  await expect(page.locator(':focus')).toHaveAttribute('aria-expanded', 'false');
  for (let index = 6; index >= 0; index -= 1) await press('ArrowUp', index);
  expect(await jumps()).toEqual([]);

  // The first one, under the page's heading.
  await press('Enter', 0);
  for (let index = 1; index <= 14; index += 1) await press('ArrowDown', index);
  await page.keyboard.press('Escape');
  await expect(line.first()).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate('[...window.empty]')).toEqual([]);
});
