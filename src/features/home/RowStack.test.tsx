import { renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { FocusIndexMemory } from '../../ui/media';
import { useStackPlace } from './RowStack';

it('finds the row again when the page is opened anew after one above it has gone', () => {
  const rows = ['a', 'b', 'c', 'd'].map((id) => ({ id, title: id }));
  const memory = new FocusIndexMemory();
  memory.set('last-row', 2);
  const place = (shown: typeof rows) =>
    renderHook((now) => now[useStackPlace(now, memory).activeRow]?.id, { initialProps: shown });

  // Left while the rows are still being read, the page keeps the place.
  place([]).unmount();
  const page = place(rows);
  expect(page.result.current).toBe('c');
  page.rerender(rows.slice(1));
  expect(page.result.current).toBe('c');
  page.unmount();
  expect(place(rows.slice(1)).result.current).toBe('c');
});
