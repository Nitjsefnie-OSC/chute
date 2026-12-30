import { screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { renderWithSilo } from '../../test/renderFlow';
import { AboutRow } from './AboutRow';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('names the day and the commit under the version in a nightly, and the version alone otherwise', () => {
  const version = () => screen.getByText(`Chute ${__APP_VERSION__}`).textContent;
  const { unmount } = renderWithSilo(<AboutRow />);
  expect(version()).toBe(`Chute ${__APP_VERSION__}`);
  unmount();

  vi.stubGlobal('__APP_BUILD__', '0.15.0+nightly.20261230.07a8a14');
  renderWithSilo(<AboutRow />);
  expect(version()).toBe(`Chute ${__APP_VERSION__}Nightly of Dec 30, 2026 · 07a8a14`);
});
