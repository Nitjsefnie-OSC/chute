import { Fragment, useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { FocusGroup, focusFromPointer, stackArrows, type FocusGroupProps } from '../../app/nav';
import {
  rowFocusKey,
  type CardShape,
  type FocusIndexMemory,
  type RowPlace,
  type RowReach,
  useMeasures,
  useRowWindow,
} from '../../ui/media';

/** What the stack needs of a row; the page that draws the row adds what its cards need. */
interface AnyRow {
  id: string;
  title: string;
}

/** A row of cards. */
export interface StackRow extends AnyRow {
  shape: CardShape;
}

/**
 * Where a page of rows stands: the row it scrolls to, and `stack` for its `RowStack`. `memory` holds
 * the last row and each row's card; it outlives the screen. The row is known by its id, because rows can
 * arrive in several steps (On Now after the library) and change places without a new focus. Until one
 * was visited the page stands at its top; in place of a row that is not there stands the one at its
 * index, or the last one.
 */
export function useStackPlace<R extends AnyRow>(rows: readonly R[], memory: FocusIndexMemory) {
  const [place, setPlace] = useState(memory.lastRow);
  const at = rows.findIndex(({ id }) => id === place?.id);
  if (place && at >= 0 && at !== place.index) setPlace({ ...place, index: at });
  const activeRow = at >= 0 ? at : Math.min(place?.index ?? 0, Math.max(0, rows.length - 1));

  // Before the effects of the cards, which can take the focus as they appear.
  const latest = useRef(rows);
  useLayoutEffect(() => {
    latest.current = rows;
  });
  const onRowFocused = useCallback(
    (index: number) => {
      const row = latest.current[index];
      if (!row) return;
      memory.setLastRow(row.id, index);
      // The page scrolls to the focused row; a hovered card keeps the page where it is.
      if (!focusFromPointer()) setPlace(memory.lastRow);
    },
    [memory],
  );
  return { activeRow, stack: { rows, memory, activeRow, onRowFocused } };
}

/** The same for rows of cards, with how far down the row starts. */
export function useRowStack<R extends StackRow>(rows: readonly R[], memory: FocusIndexMemory) {
  const { rowsHeight } = useMeasures();
  const place = useStackPlace(rows, memory);
  return {
    ...place,
    offset: rowsHeight(rows.slice(0, place.activeRow).map((row) => row.shape)),
  };
}

interface RowStackProps<R extends AnyRow> extends Pick<
  FocusGroupProps,
  'focusKey' | 'className' | 'style' | 'onFocusWithin'
> {
  stack: ReturnType<typeof useStackPlace<R>>['stack'];
  /** The first rows that keep their cards wherever the focus is. */
  keepFirst?: number;
  /** The rows kept around the focus, when they are not as high as rows of cards. */
  reach?: RowReach;
  /** Draws a row; catalogue rows come from `useCatalogRows`. */
  renderRow: (row: R, place: RowPlace) => ReactNode;
}

/**
 * Rows under each other, for a page that scrolls to the focused one with a transform (Home,
 * For You, Requests). Up and Down go from row to row by index, and only the rows around the focus
 * have their cards mounted; the others are an empty strip of the same height.
 */
export function RowStack<R extends AnyRow>({
  stack: { rows, memory, activeRow, onRowFocused },
  keepFirst = 0,
  reach,
  renderRow,
  ...group
}: RowStackProps<R>) {
  const mountedRows = useRowWindow(activeRow, rows.length, reach);

  return (
    <FocusGroup
      {...group}
      // The last row can go while it has the focus: what is above takes it then, not an empty box.
      enterable={rows.length > 0}
      saveLastFocusedChild
      preferredChildFocusKey={rows[activeRow] ? rowFocusKey(rows[activeRow].id) : undefined}
      onArrow={stackArrows(rows.map((row) => rowFocusKey(row.id)))}
    >
      {rows.map((row, index) => (
        <Fragment key={row.id}>
          {renderRow(row, {
            rowId: row.id,
            title: row.title,
            memory,
            mounted: mountedRows.has(index) || index < keepFirst,
            prefetchRow: index === mountedRows.above || index === mountedRows.below,
            rowIndex: index,
            onRowFocused,
          })}
        </Fragment>
      ))}
    </FocusGroup>
  );
}
