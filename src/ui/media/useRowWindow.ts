import { useEffect, useMemo, useState } from 'react';
import { whenNavIdle } from '../../app/nav';

/** No arrow key for this long: the window settles to its resting size. */
export const ROW_IDLE_MS = 450;

/** How many rows are kept above and below the focused one. */
export interface RowReach {
  /** While the focus moves (cards are built as it comes). */
  moving: readonly [above: number, below: number];
  /** At rest: the next presses find them built. */
  resting: readonly [above: number, below: number];
  /** The most rows kept mounted, however fast the focus runs. */
  most: number;
}
const CARD_ROWS: RowReach = { moving: [1, 2], resting: [2, 3], most: 8 };

interface WindowState {
  focused: number;
  rowCount: number;
  rows: ReadonlySet<number>;
}

/** May name rows past the last one; who asks for it cuts them. */
function span(focused: number, [before, after]: RowReach['moving']): number[] {
  const first = Math.max(0, focused - before);
  return Array.from({ length: focused + after - first + 1 }, (_, i) => first + i);
}

/** The farthest rows go first; of two equally far, the one above (the focus mostly runs down). */
function capped(
  rows: Iterable<number>,
  focused: number,
  rowCount: number,
  most: number,
): Set<number> {
  const existing = [...rows].filter((row) => row < rowCount);
  if (existing.length <= most) return new Set(existing);
  const byNearness = existing.sort(
    (a, b) => Math.abs(a - focused) - Math.abs(b - focused) || b - a,
  );
  return new Set(byNearness.slice(0, most));
}

/** The window while the focus moves: what it holds already, and the rows around the focused one. */
function moving(
  held: Iterable<number>,
  focused: number,
  rowCount: number,
  reach: RowReach,
): WindowState {
  const rows = new Set([...held, ...span(focused, reach.moving)]);
  return { focused, rowCount, rows: capped(rows, focused, rowCount, reach.most) };
}

function sameRows(a: ReadonlySet<number>, b: ReadonlySet<number>): boolean {
  return a.size === b.size && [...a].every((row) => b.has(row));
}

export interface RowWindow {
  /** Whether the row at `index` has its cards mounted. */
  has: (index: number) => boolean;
  /** The row directly above the topmost mounted one, and the one directly below the lowest. */
  above: number;
  below: number;
}

/**
 * Which rows of a vertical stack have their cards mounted. `reach` is for rows of another height than
 * those of cards and must be stable; the numbers here are those of cards. While the focus moves, the
 * rows from 1 above to 2 below the focused one come at once and nothing is taken down (a row that is taken
 * down and built in the frames of the page's slide costs more than the memory it saves). When no
 * arrow key has been pressed for ROW_IDLE_MS the window settles to exactly 2 above to 3 below:
 * rows outside go, rows inside are built while the viewer rests. Never more than 8.
 * Rows that arrive late get their window at once too: a screen's first answer can take longer than
 * ROW_IDLE_MS, and the window that settled while there was nothing to show must not hold them back.
 */
export function useRowWindow(focusedRow: number, rowCount: number, reach = CARD_ROWS): RowWindow {
  const [state, setState] = useState(() => moving([], focusedRow, rowCount, reach));

  // Adjusted while rendering, so the new rows are in the same render as the new focus or count.
  let current = state;
  if (state.focused !== focusedRow || state.rowCount !== rowCount) {
    current = moving(state.rows, focusedRow, rowCount, reach);
    setState(current);
  }

  useEffect(
    () =>
      whenNavIdle(ROW_IDLE_MS, () => {
        // Read from the state: this wait can end after new rows were drawn and before it is cancelled.
        setState((now) => {
          const rows = span(now.focused, reach.resting);
          const resting = capped(rows, now.focused, now.rowCount, reach.most);
          return sameRows(now.rows, resting) ? now : { ...now, rows: resting };
        });
      }),
    [focusedRow, rowCount, reach],
  );

  const { rows } = current;
  return useMemo(
    () => ({
      has: (index) => rows.has(index),
      above: Math.min(...rows) - 1,
      below: Math.max(...rows) + 1,
    }),
    [rows],
  );
}
