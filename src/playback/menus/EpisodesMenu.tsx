import { useState } from 'react';
import { CircleCheck } from 'lucide-react';
import {
  episodeCaptionTitle,
  episodeWatched,
  orderSeasons,
  seasonLabel,
} from '../../features/detail/info';
import { useSeasonEpisodes, useSeasons } from '../../features/detail/queries';
import { useT } from '../../i18n';
import { Artwork, protectsEpisodeStill, useMediaUrl } from '../../ui/media';
import { useSpoilers } from '../upnext/nextSource';
import { MenuControl, MenuPopover, MenuRow } from './MenuPopover';

const seasonKey = (season: number) => `player-menu-season-${season}`;
const episodeKey = (contentId: string) => `player-menu-episode-${contentId}`;

/** As many placeholder rows as the popover shows at once. */
const SKELETON_ROWS = 8;

/** Rows of the episode rows' shape while a season's episodes load; nothing to focus. */
function EpisodeSkeletons({ count = SKELETON_ROWS }: { count?: number }) {
  const t = useT();
  return (
    <div role="status" aria-label={t('player.loading')}>
      {Array.from({ length: Math.min(count, SKELETON_ROWS) }, (_, index) => (
        <div
          key={index}
          className="menu-item menu-item-split player-menu-row player-menu-chapter player-episode-skeleton"
        >
          <span className="player-episode-thumb skeleton-block" />
          <span className="skeleton-line skeleton-line-title" />
        </div>
      ))}
    </div>
  );
}

/**
 * The series' episodes, which only the TV has in its player: the seasons as buttons in the first
 * row, below them one row per episode of the chosen season (still, number and title, watched).
 * It opens on the season and the episode that play; OK on a season shows its episodes, OK on an
 * episode plays it. The reads are the detail page's, so an unwatched still is covered as there.
 */
export function EpisodesMenu({
  seriesId,
  playing,
  onChoose,
  onCurrent,
  remember,
  recall,
  onSide,
}: {
  seriesId: string;
  /** The numbers of the episode that plays, by which Previous and Next find their place too. */
  playing: { season: number; episode: number };
  /** Another episode: it plays in this one's place. */
  onChoose(episode: { contentId: string; title: string }): void;
  /** The episode that plays already: the menu closes. */
  onCurrent(): void;
  remember(key: string): void;
  recall(): string | null;
  onSide(direction: 'left' | 'right'): void;
}) {
  const t = useT();
  const url = useMediaUrl();
  const spoilers = useSpoilers();
  const [chosen, setChosen] = useState(playing.season);
  const seasons = useSeasons(seriesId, true).data;
  const playingSeason = useSeasonEpisodes(seriesId, playing.season).data;
  const episodes = useSeasonEpisodes(seriesId, chosen).data;

  // The popover takes the focus once, when it mounts, so it waits for the row it opens on.
  if (!seasons || !playingSeason) {
    return (
      <div className="player-menu" data-testid="player-menu-episodes">
        <p className="player-menu-heading">{t('episodeList.title')}</p>
        <EpisodeSkeletons />
      </div>
    );
  }

  const ordered = orderSeasons(seasons);
  const [firstSeason, ...otherSeasons] = ordered.map((season) => seasonKey(season.season_number));
  const isCurrent = (episode: { season_number: number; episode_number: number }) =>
    episode.season_number === playing.season && episode.episode_number === playing.episode;
  const current = playingSeason.find(isCurrent);
  return (
    <MenuPopover
      label={t('episodeList.title')}
      testId="episodes"
      rows={[
        ...(firstSeason ? [[firstSeason, ...otherSeasons] as const] : []),
        ...(episodes ?? []).map((episode) => episodeKey(episode.content_id)),
      ]}
      fallback={current ? episodeKey(current.content_id) : seasonKey(playing.season)}
      remember={remember}
      recall={recall}
      onSide={onSide}
    >
      <p className="player-menu-heading">{t('episodeList.title')}</p>
      <div className="player-seasons" role="group" aria-label={t('detail.seasons')}>
        {ordered.map((season) => (
          <MenuControl
            key={season.season_number}
            focusKey={seasonKey(season.season_number)}
            className="player-season"
            aria-pressed={season.season_number === chosen}
            onClick={() => setChosen(season.season_number)}
          >
            {seasonLabel(season, t)}
          </MenuControl>
        ))}
      </div>
      {episodes ? (
        <div role="menu" aria-label={t('episodeList.title')}>
          {episodes.map((episode) => (
            <MenuRow
              key={episode.content_id}
              focusKey={episodeKey(episode.content_id)}
              className="player-menu-chapter player-menu-episode"
              role="menuitem"
              aria-current={isCurrent(episode) ? 'true' : undefined}
              data-current={isCurrent(episode)}
              onClick={() =>
                isCurrent(episode)
                  ? onCurrent()
                  : onChoose({ contentId: episode.content_id, title: episode.title })
              }
            >
              <span className="player-episode-thumb">
                {/* No title for the tile of a missing still: the row says it beside it. */}
                <Artwork
                  src={url(episode.still_url)}
                  thumbhash={episode.still_thumbhash}
                  title=""
                  protect={protectsEpisodeStill(episode, spoilers)}
                />
              </span>
              <span className="player-menu-row-name">{episodeCaptionTitle(episode, t)}</span>
              {episodeWatched(episode) ? (
                <span className="player-episode-check" role="img" aria-label={t('detail.watched')}>
                  <CircleCheck size={28} aria-hidden="true" />
                </span>
              ) : null}
            </MenuRow>
          ))}
        </div>
      ) : (
        <EpisodeSkeletons
          count={ordered.find((season) => season.season_number === chosen)?.episode_count}
        />
      )}
    </MenuPopover>
  );
}
