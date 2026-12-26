import { expect, type Page } from '@playwright/test';
import type { FakeOptions } from '../fakeSilo.ts';
import { activate, RICH, screenTest, setUpAudits, tab } from './harness.ts';

setUpAudits();

async function openMood(page: Page) {
  await activate(page, tab(page, 'Für dich'));
  await activate(page, tab(page, 'Heute Abend'));
  await expect(page.getByTestId('mood-genres')).toBeVisible();
}

screenTest('watch tonight, question', RICH, openMood);
screenTest('watch tonight, suggestion', RICH, async (page) => {
  await openMood(page);
  await activate(page, tab(page, 'Etwas Neues'));
  await expect(page.getByTestId('suggestion')).toBeVisible();
  // The second one also has the way back to the first.
  await activate(page, tab(page, 'Etwas anderes'));
  await expect(tab(page, 'Vorheriger Vorschlag')).toBeVisible();
});
screenTest('watch tonight, end', RICH, async (page) => {
  await openMood(page);
  await activate(page, tab(page, 'Etwas weiterschauen'));
  await expect(page.getByTestId('suggestion')).toBeVisible();
  await activate(page, tab(page, 'Etwas anderes'));
  await expect(page.getByTestId('suggestion-end')).toBeVisible();
});

const states: [name: string, options: FakeOptions][] = [
  ['empty', { watchTonight: 'empty' }],
  ['error', { failing: ['/api/v2/recommendations/watch-tonight/cards'] }],
];
for (const [state, options] of states) {
  screenTest(`watch tonight, ${state}`, { ...RICH, ...options }, async (page) => {
    await openMood(page);
    // With a genre the empty page has its second button.
    await activate(page, tab(page, 'Krimi'));
    await activate(page, tab(page, 'Etwas Neues'));
    await expect(page.getByTestId(`suggestion-${state}`)).toBeVisible({ timeout: 10_000 });
  });
}
