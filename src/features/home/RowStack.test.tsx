import { renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { FocusIndexMemory } from '../../ui/media';
import { useStackPlace } from './RowStack';

it('finds the row again when the page is opened anew after one above it has gone', () => {
  const rows = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, title: id }));
  const memory = new FocusIndexMemory();
  memory.setLastRow('c', 2);
  const place = (shown: typeof rows) =>
    renderHook((now) => now[useStackPlace(now, memory).activeRow]?.id, { initialProps: shown });

  // Left while the rows are still being read, the page keeps the place.
  place([]).unmount();
  const page = place(rows);
  expect(page.result.current).toBe('c');
  page.rerender(rows.slice(1));
  expect(page.result.current).toBe('c');
  // When it goes itself, the next one takes its place.
  page.rerender(rows.slice(1).filter(({ id }) => id !== 'c'));
  expect(page.result.current).toBe('d');
  page.unmount();
  expect(place(rows.slice(1)).result.current).toBe('c');
});

it('comes back to its row when the rows above it arrive after the others', () => {
  const rows = ['live', 'a', 'b', 'c'].map((id) => ({ id, title: id }));
  const memory = new FocusIndexMemory();
  memory.setLastRow('b', 2);
  const page = renderHook((now) => now[useStackPlace(now, memory).activeRow]?.id, {
    initialProps: rows.slice(1),
  });
  expect(page.result.current).toBe('b');
  page.rerender(rows);
  expect(page.result.current).toBe('b');
});
