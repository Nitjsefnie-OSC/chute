import { expect, test } from '@playwright/test';
import { startFakeSilo, stopFakeServers } from '../fakeSilo.ts';
import { armVideo, playRewatchFromHome } from './support.ts';

test.afterAll(stopFakeServers);

test('player: the episode list opens on the playing episode, switches the season, plays another episode in its place, and Back leaves to where the first one was started, keyboard only', async ({
  page,
}) => {
  const { origin, seen } = await startFakeSilo({ rewatch: true, posters: true, episodeCount: 9 });
  await playRewatchFromHome(page, origin);
  await expect(page.getByTestId('player-detail')).toContainText('EPISODE 1.1');
  await armVideo(page);
  await expect(page.getByTestId('player-cue')).toHaveCount(0);

  const button = page.getByRole('button', { name: 'Folgen', exact: true });
  const list = page.getByRole('dialog', { name: 'Folgen' });
  const row = (title: string) => list.getByRole('menuitem', { name: title });
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowDown');
  // Right of Pause are forward, Next episode and the first menu button.
  await expect(page.getByRole('button', { name: 'Pause' })).toBeFocused();
  for (let i = 0; i < 3; i += 1) await page.keyboard.press('ArrowRight');
  await expect(button).toBeFocused();

  // It opens on the season and the episode that play.
  const open = async () => {
    await page.keyboard.press('Enter');
    await expect(row('Episode 1.1')).toBeFocused();
    // The list takes keys from the task after the one that drew it, sooner than a hand can press.
    await page.evaluate('new Promise((resolve) => setTimeout(resolve))');
  };
  await open();
  await expect(list.locator('[aria-current="true"]')).toHaveText(/Episode 1\.1/);
  await expect(list.locator('[aria-pressed="true"]')).toHaveText('Staffel 1');
  await expect(list.getByRole('menuitem')).toHaveCount(9);

  // Back closes the list, and so does OK on the episode that plays, which plays on.
  const starts = () =>
    seen.filter((e) => e.method === 'POST' && e.path === '/api/v2/playback/start').length;
  for (const close of ['Escape', 'Enter']) {
    await page.keyboard.press(close);
    await expect(list).toHaveCount(0);
    await expect(button).toBeFocused();
    await open();
  }
  expect(starts()).toBe(1);

  // The seasons stand above the episodes; the focus alone changes nothing, OK shows the season's.
  await page.keyboard.press('ArrowUp');
  await expect(list.getByRole('button', { name: 'Staffel 1' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(list.getByRole('button', { name: 'Staffel 2' })).toBeFocused();
  await expect(row('Episode 1.2')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(row('Episode 2.1')).toBeVisible();
  await expect(row('Episode 1.2')).toHaveCount(0);
  await expect(list.locator('[aria-current]')).toHaveCount(0);
  await expect(list.getByRole('button', { name: 'Staffel 2' })).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(row('Episode 1.2')).toBeVisible();

  // Another episode plays in this one's place, as Next plays it.
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(row('Episode 1.2')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(starts).toBe(2);
  await expect
    .poll(
      () => seen.some((e) => e.method === 'DELETE' && e.path === '/api/v2/playback/e2e-session'),
      { timeout: 15_000 },
    )
    .toBe(true);
  await expect(page.getByTestId('player-detail')).toContainText('EPISODE 1.2');
  await expect(list).toHaveCount(0);

  // Back leaves the player for the card it was started from.
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('player')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /A Show/ })).toBeFocused();
});
