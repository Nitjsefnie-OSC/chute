import { expect, test } from '@playwright/test';
import { pressPlayKey, startFakeSilo, stopFakeServers } from '../fakeSilo.ts';
import { distIndexUrl } from '../paths.ts';
import { armVideo } from './support.ts';

test.afterAll(stopFakeServers);

test('subtitle search: on a title without subtitles a result is found, downloaded and plays, keyboard only', async ({
  page,
}) => {
  const { origin, seen } = await startFakeSilo({ subtitleSearch: 'results' });
  await page.goto(`${distIndexUrl}?server=${origin}`);
  await expect(page.getByLabel('Serveradresse')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const second = page.getByRole('button', { name: /Second Title/ }).first();
  await second.waitFor({ timeout: 10_000 });
  await second.focus();
  await pressPlayKey(page);
  await expect(page.getByTestId('player')).toBeVisible();
  await armVideo(page);
  await expect(page.getByTestId('player-cue')).toHaveCount(0);

  // The button is there for the search alone.
  const focused = () => page.evaluate('document.activeElement.getAttribute("aria-label")');
  const openMenu = async () => {
    await page.keyboard.press('ArrowUp');
    await expect(page.getByTestId('player-osd')).toHaveAttribute('data-visible', 'true');
    await page.keyboard.press('ArrowDown');
    for (let step = 0; step < 8 && (await focused()) !== 'Untertitel'; step += 1) {
      await page.keyboard.press('ArrowRight');
    }
    await page.keyboard.press('Enter');
  };
  await openMenu();
  await expect(page.getByRole('menuitemradio', { name: 'Aus' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  const entry = page.getByRole('menuitem', { name: 'Untertitel suchen…' });
  await expect(entry).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Sprache: Deutsch' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Suchen', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');

  // The last of the twelve is reached and scrolled into the dialog.
  const results = page.getByTestId('subtitle-result');
  await expect(results).toHaveCount(12);
  for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowDown');
  await expect(results.last()).toBeFocused();
  await expect(results.last()).toBeInViewport({ ratio: 0.95 });
  for (const row of await results.all()) {
    expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(75);
  }

  await page.keyboard.press('Enter');
  await expect(page.getByTestId('subtitle-search')).toHaveCount(0);
  await expect(page.getByTestId('player-menu-subtitles')).toHaveCount(0);

  const bodies = (path: string) =>
    seen
      .filter((e) => e.path.endsWith(path))
      .map((e) => JSON.parse(e.body) as Record<string, unknown>);
  await expect
    .poll(() => bodies('/replan').map((body) => [body.operation, body.selected_tracks]))
    .toEqual([
      ['track_change', {}],
      ['track_change', { subtitle: { id: 'sub-stored-1', index: 0 } }],
    ]);
  expect(bodies('/download')).toMatchObject([{ subtitle_id: 'r12' }]);

  // The stream was loaded anew.
  await armVideo(page);
  await expect(page.getByTestId('player-cue')).toHaveCount(0);
  await openMenu();
  await expect(page.getByRole('menuitemradio', { name: /Deutsch.*Heruntergeladen/ })).toBeChecked();
});
