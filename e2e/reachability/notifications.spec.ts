import { expect, type Page } from '@playwright/test';
import { fakeEpisode, fakeNotification } from '../fake/notifications.ts';
import { activate, LARGE_TEXT, RICH, screenTest, setUpAudits, tab } from './harness.ts';

setUpAudits();

// With the entry's number, so that its text is checked too.
const openMenu = async (page: Page) => {
  await activate(page, tab(page, 'Entdecken'));
  await expect(page.getByRole('menuitem', { name: /^Benachrichtigungen, / })).toBeVisible();
};
/** With the series unfolded, and the focus above the list, where a walk down passes every line. */
const openNotifications = async (page: Page) => {
  await openMenu(page);
  await activate(page, page.getByRole('menuitem', { name: /^Benachrichtigungen/ }));
  await activate(page, page.getByTestId('notification').getByRole('button').first());
  await expect(page.locator(':focus')).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
};

/** Long words in every place of a line. */
const longInbox = () => {
  const at = Date.now() - 30 * 24 * 3_600_000;
  const title = 'Die ungewöhnlich lange Geschichte der Donaudampfschifffahrtsgesellschaft';
  const sentence =
    'Diese Serie hat sehr viele Staffeln, und auf dem Server ist gerade kein Platz mehr für sie. Frag im Frühjahr noch einmal, dann kommt eine neue Festplatte dazu.';
  return [
    ...[3, 2, 1].map((number) =>
      fakeEpisode(number, at, { series_title: title, episode_title: sentence }),
    ),
    fakeNotification('n-declined', at, {
      type: 'request.declined',
      reason_flags: { title, reason: sentence, poster_path: '/poster-203.jpg' },
    }),
    fakeNotification('n-issue', at, {
      type: 'issue.dismissed',
      reason_flags: { title, season_number: 12, episode_number: 104, note: sentence },
    }),
    fakeNotification('n-webhook', at, { type: 'webhook.auto_disabled' }),
  ];
};

for (const [size, server] of [
  ['', RICH],
  [' in large text', LARGE_TEXT],
] as const) {
  const options = { ...server, notifications: longInbox() };
  screenTest(`notifications${size}`, options, openNotifications);
  screenTest(
    `menu with unread notifications${size}`,
    options,
    openMenu,
    '[data-testid="group-menu"]',
  );
}
