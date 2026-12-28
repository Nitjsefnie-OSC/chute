import { useState } from 'react';
import { useSilo } from '../../app/SiloContext';
import { useT } from '../../i18n';
import { formatClock } from '../format';
import { resolveSheetUrl, type Chapter } from '../osd/previewMath';
import { frameAt } from '../osd/PreviewCard';
import type { TrickplayImages } from '../osd/useTrickplay';
import { MenuPopover, MenuRow } from './MenuPopover';

export const chapterKey = (index: number) => `player-menu-chapter-${index}`;

const THUMB = { width: 128, height: 77 };

/** The scrub-preview frame for `seconds`, wide enough to fill the box as a chapter's picture does. */
function chapterFrame(seconds: number, images: TrickplayImages) {
  const { thumbnail_width: w, thumbnail_height: h } = images.manifest;
  return frameAt(seconds, images, Math.max(THUMB.width, (THUMB.height * w) / h));
}

/**
 * The chapter's picture, which the server renders and names by an opaque URL: loaded as given,
 * like the scrub sheets. A chapter without one, or whose picture fails, shows the scrub-preview
 * frame of its start. The chapter's number lies under the frame, because a background that fails to
 * load reports nothing: without a frame, or without its sheet, the number is what shows.
 */
function ChapterThumb({
  url,
  start,
  number,
  images,
}: {
  url: string | null;
  start: number;
  number: number;
  images: TrickplayImages | undefined;
}) {
  // Only a failure is state: a picture that loads needs no re-render.
  const [failed, setFailed] = useState(false);
  if (url === null || failed) {
    const frame = images ? chapterFrame(start, images) : null;
    return (
      <span
        className="player-chapter-thumb player-chapter-number"
        data-testid="chapter-thumb"
        style={THUMB}
        // The row's name says the chapter already.
        aria-hidden="true"
      >
        {number}
        {frame ? (
          <span className="player-chapter-frame" data-testid="chapter-frame" style={frame.style} />
        ) : null}
      </span>
    );
  }
  return (
    <span className="player-chapter-thumb" data-testid="chapter-thumb" style={THUMB}>
      <img src={url} alt="" decoding="async" onError={() => setFailed(true)} />
    </span>
  );
}

/**
 * One row per chapter of the playing file, as Silo's web player lists them: its picture, title and
 * start. The chapter that plays says so and has the lighter background; OK seeks to a chapter's start.
 */
export function ChaptersMenu({
  chapters,
  current,
  images,
  onChoose,
  remember,
  recall,
  onSide,
}: {
  chapters: readonly Chapter[];
  /** Index of the chapter that plays, or -1. */
  current: number;
  /** The title's scrub-preview sheets, once they are known. */
  images: TrickplayImages | undefined;
  /** Seeks to the chapter's start (source seconds) and closes the menu. */
  onChoose(start: number): void;
  remember(key: string): void;
  recall(): string | null;
  onSide(direction: 'left' | 'right'): void;
}) {
  const t = useT();
  const { baseUrl } = useSilo();
  return (
    <MenuPopover
      label={t('player.menu.chapters')}
      testId="chapters"
      rows={chapters.map((_, index) => chapterKey(index))}
      fallback={chapterKey(Math.max(0, current))}
      remember={remember}
      recall={recall}
      onSide={onSide}
    >
      <p className="player-menu-heading">{t('player.menu.chapters')}</p>
      <div role="menu" aria-label={t('player.menu.chapters')} data-testid="menu-chapters">
        {chapters.map((chapter, index) => (
          <MenuRow
            key={index}
            focusKey={chapterKey(index)}
            className="player-menu-chapter"
            role="menuitem"
            aria-current={index === current ? 'true' : undefined}
            data-current={index === current}
            onClick={() => onChoose(chapter.start)}
          >
            <ChapterThumb
              key={chapter.thumbnailUrl}
              url={chapter.thumbnailUrl ? resolveSheetUrl(chapter.thumbnailUrl, baseUrl) : null}
              start={chapter.start}
              number={index + 1}
              images={images}
            />
            <span className="player-chapter-text">
              <span className="player-menu-row-name">
                {chapter.title.trim() || t('player.menu.chapterN', { n: index + 1 })}
              </span>
              <span className="player-menu-meta">
                {formatClock(chapter.start)}
                {index === current ? ` · ${t('player.menu.chapterPlaying')}` : null}
              </span>
            </span>
          </MenuRow>
        ))}
      </div>
    </MenuPopover>
  );
}
