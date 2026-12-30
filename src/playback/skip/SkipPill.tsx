import { SkipForward } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useT, type MessageKey } from '../../i18n';
import type { SkipPill as Pill } from './useSkipPill';

const TEXT: Record<Pill['kind'], MessageKey> = {
  intro: 'player.skip.intro',
  recap: 'player.skip.recap',
  credits: 'player.skip.credits',
  preview: 'player.skip.preview',
};

const OTHER_TEXT: Record<Exclude<Pill['mode'], 'skip'>, MessageKey> = {
  next: 'player.osd.nextEpisode',
  watch: 'player.skip.watchIntro',
};

interface Props {
  pill: Pill;
  /** The pill holds the focus (the controls decide). */
  focused: boolean;
  /** "Watch intro" is running down its 5 s: the fill animation plays. */
  filling: boolean;
  /** The overlay is open: the pill stands above its controls. */
  raised: boolean;
  /** Where the marker came from, as the small line above the pill; null draws no line. */
  provenance: string | null;
  onActivate(): void;
  onFocus(): void;
}

/**
 * The round-cornered "Skip intro" button at the bottom right of the picture ("Next episode" in the
 * credits at the end), with the marker's provenance in a small label right above it when the
 * profile asks for one.
 */
export function SkipPillButton({
  pill,
  focused,
  filling,
  raised,
  provenance,
  onActivate,
  onFocus,
}: Props) {
  const t = useT();
  const button = useRef<HTMLButtonElement>(null);

  // DOM focus follows the controls' focus, without scrolling anything.
  useEffect(() => {
    const element = button.current;
    if (!element) return;
    if (focused) element.focus({ preventScroll: true });
    else if (document.activeElement === element) element.blur();
  }, [focused]);

  return (
    <div className="player-skip-box" data-raised={raised}>
      {provenance !== null ? (
        <p className="player-skip-provenance" data-testid="player-skip-provenance">
          {provenance}
        </p>
      ) : null}
      <button
        ref={button}
        type="button"
        tabIndex={-1}
        className="player-skip"
        data-focus-key="pill"
        data-focused={focused}
        data-testid="player-skip"
        onMouseMove={onFocus}
        onClick={onActivate}
      >
        {filling ? <span className="player-skip-fill" data-testid="player-skip-fill" /> : null}
        <span className="player-skip-text">
          {t(pill.mode === 'skip' ? TEXT[pill.kind] : OTHER_TEXT[pill.mode])}
        </span>
        <SkipForward className="player-skip-icon" size={36} fill="currentColor" strokeWidth={1.9} />
      </button>
    </div>
  );
}
