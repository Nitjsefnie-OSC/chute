import { expect, type Page } from '@playwright/test';
import { activate, byKey, RETRY, RICH, screenTest, setUpAudits, tab } from './harness.ts';

setUpAudits();

const openCalendar = async (page: Page) => {
  await activate(page, tab(page, 'Kalender'));
  await expect(page.getByTestId('calendar')).toBeVisible();
};

screenTest('calendar', RICH, async (page) => {
  await openCalendar(page);
  await activate(page, page.getByRole('tab', { name: 'Alle' }));
  await expect(page.getByTestId('row-title')).toHaveCount(6);
});

screenTest('calendar, empty week', { ...RICH, emptyCalendar: true }, async (page) => {
  await openCalendar(page);
  await expect(page.getByTestId('calendar-empty')).toBeVisible();
});

screenTest('calendar, failed read', { ...RICH, failing: ['/api/v2/calendar'] }, async (page) => {
  await openCalendar(page);
  await expect(page.locator(RETRY())).toBeVisible({ timeout: 10_000 });
});

screenTest(
  'calendar, library list',
  RICH,
  async (page) => {
    await openCalendar(page);
    await activate(page, byKey(page, 'calendar-library'));
    await expect(page.getByTestId('library-list')).toBeVisible();
  },
  '[data-testid="library-list"]',
);
