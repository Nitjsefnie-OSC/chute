import type { ComponentProps, MouseEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { usePointerInUse } from '../app/nav';

// The arrows that turn a line by a page, for the pointer, which scrolls nothing by moving. They are
// there while it is in use. Like the play disc on a card they are only the pointer's: the navigation
// and assistive technology do not know them.

interface ArrowsProps {
  atStart: boolean;
  atEnd: boolean;
  onTurn: (forward: boolean) => void;
}

// Without it the browser takes the focus off the element that has it.
const keepFocus = (e: MouseEvent) => e.preventDefault();

function Arrow({
  forward,
  onTurn,
  ...rest
}: { forward: boolean } & Pick<ArrowsProps, 'onTurn'> & ComponentProps<'span'>) {
  return (
    <span {...rest} data-testid={forward ? 'page-on' : 'page-back'} onClick={() => onTurn(forward)}>
      {forward ? <ChevronRight /> : <ChevronLeft />}
    </span>
  );
}

/** The pair beside a line. One that leads nowhere stays in its place, dimmed. */
export function PageArrows({ atStart, atEnd, onTurn }: ArrowsProps) {
  // Read here, so that the pointer's coming and going draws the arrows again and not what they turn.
  if (!usePointerInUse()) return null;
  const look = 'player-menu-control page-arrow';
  return (
    <span className="page-arrows" aria-hidden="true" onMouseDown={keepFocus}>
      <Arrow className={look} forward={false} data-dimmed={atStart} onTurn={onTurn} />
      <Arrow className={look} forward data-dimmed={atEnd} onTurn={onTurn} />
    </span>
  );
}

/**
 * One arrow at each end of a row of cards, over the cards that are cut there, only where the row goes
 * on. It stands before the strip; `middle` is how far below the strip's top the pictures' middle lies.
 */
export function RowArrows({ atStart, atEnd, onTurn, middle }: ArrowsProps & { middle: number }) {
  if (!usePointerInUse()) return null;
  return (
    <div className="row-arrows" style={{ top: middle }} aria-hidden="true" onMouseDown={keepFocus}>
      {atStart ? null : (
        <Arrow className="row-arrow row-arrow-back" forward={false} onTurn={onTurn} />
      )}
      {atEnd ? null : <Arrow className="row-arrow row-arrow-on" forward onTurn={onTurn} />}
    </div>
  );
}
