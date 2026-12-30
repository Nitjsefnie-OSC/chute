import { ChevronLeft, ChevronRight } from 'lucide-react';
import { usePointerInUse } from '../app/nav';

/**
 * Two arrows that turn a line by a page, for the pointer, which scrolls nothing by moving. They are
 * there while it is in use. Like the play disc on a card they are only the pointer's: the navigation
 * and assistive technology do not know them. One that leads nowhere stays in its place: dimmed beside
 * a line; unseen in a row of cards, where one click too many would otherwise open the card under it.
 */
export function PageArrows({
  atStart,
  atEnd,
  onTurn,
  middle,
}: {
  atStart: boolean;
  atEnd: boolean;
  onTurn: (forward: boolean) => void;
  /** In a row of cards, before its strip: how far below the strip's top the pictures' middle lies. */
  middle?: number;
}) {
  // Read here, so that the pointer's coming and going draws the pair again and not what it turns.
  if (!usePointerInUse()) return null;
  const inRow = middle !== undefined;
  const look = inRow ? 'row-arrow' : 'player-menu-control page-arrow';
  return (
    <span
      className={inRow ? 'row-arrows' : 'page-arrows'}
      style={{ top: middle }}
      aria-hidden="true"
      // Without it the browser takes the focus off the element that has it.
      onMouseDown={(e) => e.preventDefault()}
    >
      <span
        className={look}
        data-testid="page-back"
        data-dimmed={atStart}
        onClick={atStart ? undefined : () => onTurn(false)}
      >
        <ChevronLeft />
      </span>
      <span
        className={look}
        data-testid="page-on"
        data-dimmed={atEnd}
        onClick={atEnd ? undefined : () => onTurn(true)}
      >
        <ChevronRight />
      </span>
    </span>
  );
}
