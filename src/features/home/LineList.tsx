import type { UseInfiniteQueryResult } from '@tanstack/react-query';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { FocusGroup, useFocusHeir, type FocusableProps } from '../../app/nav';
import { useBarAway } from '../../app/shell/ShellBar';
import { Button } from '../../app/ui';
import { useT } from '../../i18n';
import {
  rowFocusKey,
  slotWidth,
  thumbhashColor,
  type FocusIndexMemory,
  type RowPlace,
  type RowReach,
} from '../../ui/media';
import { RowStack, useStackPlace } from './RowStack';

/** The width to request a line's poster in: --line-poster in src/styles/line-list.css. */
export const linePosterWidth = () => slotWidth(80, 1);
interface Reach {
  /**
   * The lines around the active one, which stands in the window's middle, but at the list's ends, where all
   * the others are on one side of it.
   */
  around: RowReach;
  /** The lines under the page's heading, which show while the heading has the focus. */
  first: number;
}
/** The window shows up to seven lines with a poster. */
const REACH: Reach = { around: { moving: [6, 6], resting: [6, 6], most: 13 }, first: 5 };
/** And up to twelve without one (`LineItem` with `small`). */
const SMALL_REACH: Reach = { around: { moving: [11, 11], resting: [11, 11], most: 23 }, first: 9 };
/** The next page of a list is asked for when the focus is this near to its end. */
const LOAD_AHEAD = 10;

export interface ListLine {
  id: string;
  /** The heading of the group the line begins; empty for every other line. */
  title: string;
}

/** The read of a list that comes page by page. */
type Pages = Pick<
  UseInfiniteQueryResult,
  'hasNextPage' | 'isFetching' | 'dataUpdatedAt' | 'fetchNextPage'
>;

/**
 * Asks for the next page when the focus nears the end. Once for each place and answer: a page that failed
 * is asked for again at the next step, and not before.
 */
function useNextPage(pages: Pages | undefined, activeRow: number, count: number) {
  const { hasNextPage = false, isFetching = false, dataUpdatedAt, fetchNextPage } = pages ?? {};
  const asked = useRef('');
  useEffect(() => {
    if (!hasNextPage || isFetching || activeRow < count - LOAD_AHEAD) return;
    const place = `${activeRow}:${dataUpdatedAt}`;
    if (place === asked.current) return;
    asked.current = place;
    void fetchNextPage?.();
  }, [hasNextPage, isFetching, dataUpdatedAt, fetchNextPage, activeRow, count]);
}

/**
 * Lines of text over the page's width, under each other and in groups. A line is as high as its text needs,
 * so the list measures where the active one stands and slides by a transform.
 */
export function LineList<L extends ListLine>({
  lines,
  memory,
  atHead,
  focusKey,
  testId,
  small = false,
  pages,
  renderLine,
}: {
  lines: readonly L[];
  /** The line that had the focus when the list was last shown. */
  memory: FocusIndexMemory;
  /** The heading over the list has the focus: the page shows its top. */
  atHead: boolean;
  focusKey: string;
  testId: string;
  /** Some of the lines have no poster, so more of them fit in the window. */
  small?: boolean;
  /** Without it the list is whole. */
  pages?: Pages;
  /** Draws a `LineItem`, best in a memoised component: every step draws the list again. */
  renderLine: (line: L, place: RowPlace) => ReactNode;
}) {
  const { activeRow, stack } = useStackPlace(lines, memory);
  const away = !atHead && activeRow > 0;
  useBarAway(away);
  const list = useSlide(lines, activeRow, away);
  useNextPage(pages, activeRow, lines.length);
  const reach = small ? SMALL_REACH : REACH;
  return (
    <div ref={list} className="line-list" data-testid={testId}>
      <RowStack
        stack={stack}
        focusKey={focusKey}
        keepFirst={reach.first}
        reach={reach.around}
        renderRow={renderLine}
      />
    </div>
  );
}

/**
 * Slides the list so that its active row, with the heading over it, stands in the middle of the window, or
 * as near to it as the list's ends allow; the list's own padding keeps them inside the safe area. The list
 * can change above that row, also by a step, because a row that is not drawn has the height of its strip:
 * the slide starts from where the rows in view are, so a row that need not move stays where it is. A slide
 * over more than the window's height (from the page's heading to a place far down, or back) is not
 * animated: it would pass rows that are not drawn.
 */
function useSlide(lines: readonly ListLine[], activeRow: number, away: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const stood = useRef<{ row: HTMLElement; top: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const list = ref.current!;
    const row = list.getElementsByClassName('line-item')[activeRow] as HTMLElement;
    const place = () => {
      const room = window.innerHeight;
      const centred = (room - row.offsetHeight) / 2 - row.offsetTop;
      const top = Math.min(0, Math.max(room - list.offsetHeight, centred));
      const y = away ? Math.round(top - list.offsetTop) : 0;
      const before = stood.current;
      stood.current = { row, top: row.offsetTop, y };
      // The list appears at its place: measuring it has given it a first one that it would slide from.
      const grown = before?.row.isConnected ? before.row.offsetTop - before.top : 0;
      const moves = before !== null && Math.abs(y - before.y + grown) <= room;
      if (moves && grown !== 0) {
        const { m42: drawn } = new DOMMatrix(getComputedStyle(list).transform);
        list.style.transition = 'none';
        list.style.transform = `translateY(${drawn - grown}px)`;
        // Read, so that the slide below starts there.
        list.getBoundingClientRect();
      }
      const transform = `translateY(${y}px)`;
      if (transform === list.style.transform) return;
      list.style.transition = moves ? '' : 'none';
      list.style.transform = transform;
    };
    place();
    // jsdom has none. A row has its own height only once it is mounted.
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(place);
    observer.observe(list);
    return () => observer.disconnect();
  }, [lines, activeRow, away]);
  return ref;
}

/** A place of the list, with the heading of its group when it is the group's first. */
export function LineItem({
  title,
  count,
  mounted,
  className,
  children,
}: Pick<ListLine, 'title'> &
  Pick<RowPlace, 'mounted'> & {
    /** How many the group holds. */
    count?: number;
    className?: string;
    children: ReactNode;
  }) {
  return (
    <div className={className ? `line-item ${className}` : 'line-item'}>
      {title ? (
        <h2 className="line-group" data-testid="line-group">
          {title} {count === undefined ? null : <span>{count}</span>}
        </h2>
      ) : null}
      <div className="line-strip">{mounted ? children : null}</div>
    </div>
  );
}

/** The line itself: a button over its width, and what stands at its `end`. */
export function Line({
  id,
  focusKey,
  testId,
  onFocused,
  end,
  ...button
}: Omit<FocusableProps, 'focusKey' | 'className'> & {
  id: string;
  focusKey: string;
  testId: string;
  onFocused: () => void;
  end?: ReactNode;
}) {
  const noteFocus = useFocusHeir(focusKey);
  return (
    <FocusGroup
      focusKey={rowFocusKey(id)}
      enterable
      saveLastFocusedChild={false}
      preferredChildFocusKey={focusKey}
      className="line"
      data-testid={testId}
    >
      <Button
        {...button}
        focusKey={focusKey}
        className="line-row"
        onFocused={() => {
          noteFocus();
          onFocused();
        }}
      />
      {end}
    </FocusGroup>
  );
}

/** Without a picture an icon stands in, not the title as on a card: that stands beside it. */
export function LinePoster({
  src,
  thumbhash,
  icon: Icon,
}: {
  src: string | null;
  thumbhash?: string;
  icon: LucideIcon;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const picture = src !== failed ? src : null;
  const color = picture && thumbhashColor(thumbhash);
  return (
    <span className="line-poster" style={color ? { backgroundColor: color } : undefined}>
      {picture ? (
        <img
          className="art-img"
          src={picture}
          alt=""
          decoding="async"
          onError={() => setFailed(picture)}
        />
      ) : (
        <Icon size={32} aria-hidden="true" />
      )}
    </span>
  );
}

/** The loading stand-in: a group's heading and the lines that fit under it. */
export function LineListSkeleton({ testId }: { testId: string }) {
  const t = useT();
  return (
    <div
      role="status"
      aria-label={t('home.grid.loading')}
      className="line-list"
      data-testid={testId}
    >
      {Array.from({ length: REACH.first }, (_, index) => (
        <div key={index} className="line-item" aria-hidden="true">
          {index === 0 ? <div className="line-group skeleton-title" /> : null}
          <div className="line">
            <div className="btn line-row skeleton">
              <span className="line-poster skeleton-block" />
              <span className="line-text">
                <span className="skeleton-line skeleton-line-title" />
                <span className="skeleton-line skeleton-line-sub" />
                <span className="skeleton-line skeleton-line-sub" />
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
