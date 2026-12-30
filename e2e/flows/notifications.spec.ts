import { expect, test } from '@playwright/test';
import { startFakeSilo, stopFakeServers } from '../fakeSilo.ts';
import { distIndexUrl } from '../paths.ts';

test.afterAll(stopFakeServers);

test('Notifications: the number in the menu, a series unfolded, an episode and back onto its line, and all read', async ({
  page,
}) => {
  const { origin, seen } = await startFakeSilo({
    notifications: true,
    series: true,
    episodeCount: 3,
  });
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
