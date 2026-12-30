import { memo, useCallback, useMemo, useState } from 'react';
import {
  FocusGroup,
  getCurrentFocusKey,
  isInside,
  setFocus,
  stackArrows,
  useKeyFocusWithin,
} from '../../app/nav';
import { useRefreshNotice } from '../../app/notice';
import { LoadError } from '../../app/shell/LoadError';
import { useContentBack } from '../../app/shell/ShellBack';
import { useBarAway, useContentAway } from '../../app/shell/ShellBar';
import { useT } from '../../i18n';
import { useSectionTitle } from '../../i18n/sectionTitle';
import { Row, RowSkeleton, type FocusIndexMemory, type RowPlace } from '../../ui/media';
import { RowStack, useRowStack } from '../home/RowStack';
import { PillRow } from '../library/PillRow';
import { useRequestCards, type RequestCardHandlers } from './cards';
import { MyRequests } from './MyRequests';
import { useMyRequests, useRequestRows, type RequestTitle } from './queries';
import { REQUEST_VIEWS, type RequestsMemory, type RequestView } from './requestsMemory';

/** A row of the page. Memoised like `CatalogRow`. */
const RequestRow = memo(function RequestRow({
  titles,
  cards,
  rowIndex,
  onRowFocused,
  ...row
}: RowPlace & {
  titles: readonly RequestTitle[];
  cards: ReturnType<typeof useRequestCards>;
}) {
  const rowFocused = useCallback(() => onRowFocused(rowIndex), [onRowFocused, rowIndex]);
  return <Row {...row} {...cards} items={titles} onRowFocused={rowFocused} />;
});

const VIEWS_KEY = 'requests-views';
const VIEW_KEY_PREFIX = 'requests-view:';
const BODY_KEY = 'requests-body';
/** The rows under the page's heading, which show while the switch has the focus. */
const FIRST_ROWS = 2;

export interface RequestsScreenProps extends RequestCardHandlers {
  memory: RequestsMemory;
}

/**
 * The Requests page: what the library may not have, to ask for, and what the account has asked for. The
 * switch stands in the heading, which shows with the first row and leaves with the top bar, like on For You,
 * whose styles the page shares. Back leads from a view to the switch, which has the page show its top;
 * the place in the view is kept, and Down leads back to it.
 */
export function RequestsScreen({ memory, ...handlers }: RequestsScreenProps) {
  const [view, setView] = useState(memory.view);
  const [atHead, setAtHead] = useState(memory.atHead);
  const show = (next: RequestView) => {
    memory.show(next);
    setView(next);
  };
  const standAtHead = (head: boolean) => {
    memory.standAtHead(head);
    setAtHead(head);
  };
  const focusWithin = useKeyFocusWithin((within) => {
    if (within) standAtHead(false);
  });
  useContentBack(() => {
    if (!isInside(getCurrentFocusKey(), BODY_KEY)) return false;
    void setFocus(VIEWS_KEY);
    return true;
  });
  const place = { ...handlers, atHead, memory: memory.places[view] };
  return (
    <FocusGroup
      focusKey="requests"
      enterable
      saveLastFocusedChild
      preferredChildFocusKey={VIEWS_KEY}
      onArrow={stackArrows([VIEWS_KEY, BODY_KEY])}
      className="for-you requests"
      data-testid="requests"
    >
      <RequestsHead view={view} onView={show} onFocused={() => standAtHead(true)} />
      <FocusGroup
        focusKey={BODY_KEY}
        enterable
        saveLastFocusedChild
        // The view can have nothing to focus (it is loading): the switch keeps it.
        onFocusSelf={() => void setFocus(VIEWS_KEY)}
        onFocusWithin={focusWithin}
      >
        {view === 'discover' ? (
          <Discover {...place} />
        ) : (
          <MyRequests
            {...place}
            onDiscover={() => {
              show('discover');
              void setFocus(`${VIEW_KEY_PREFIX}discover`);
            }}
          />
        )}
      </FocusGroup>
    </FocusGroup>
  );
}

function RequestsHead({
  view,
  onView,
  onFocused,
}: {
  view: RequestView;
  onView: (view: RequestView) => void;
  onFocused: () => void;
}) {
  const t = useT();
  const count = useMyRequests(false).data?.length ?? 0;
  const labels: Record<RequestView, string> = {
    discover: t('requests.view.discover'),
    yours: count > 0 ? t('requests.view.yoursCount', { count }) : t('requests.view.yours'),
  };
  return (
    <header className="for-you-head" data-away={useContentAway()}>
      <div className="for-you-intro">
        <div className="for-you-title">
          <h1>{t('shell.tab.requests')}</h1>
          <PillRow
            focusKey={VIEWS_KEY}
            keyPrefix={VIEW_KEY_PREFIX}
            label={t('requests.views')}
            items={REQUEST_VIEWS.map((id) => ({ id, label: labels[id] }))}
            selected={view}
            onPick={(id) => onView(id as RequestView)}
            onFocused={onFocused}
            className="lib-switch"
            testId="requests-views"
          />
        </div>
        <p>{t(view === 'discover' ? 'requests.lead' : 'requests.yours.lead')}</p>
      </div>
    </header>
  );
}

/** Rows of movies and series the library may not have. */
function Discover({
  atHead,
  memory,
  ...handlers
}: RequestCardHandlers & {
  /** The switch over the rows has the focus: the page shows its top. */
  atHead: boolean;
  /** Where each row's focus was when the view was last shown. */
  memory: FocusIndexMemory;
}) {
  const t = useT();
  const titleOf = useSectionTitle();
  const read = useRequestRows();
  const { data, isPending, refetch } = read;
  useRefreshNotice(read, t('requests.refreshFailed'));
  const cards = useRequestCards(handlers);
  const rows = useMemo(
    () =>
      (data ?? []).map((row) => ({
        id: row.key,
        title: titleOf(row),
        shape: 'poster' as const,
        titles: row.titles,
      })),
    [data, titleOf],
  );
  const { activeRow, offset, stack } = useRowStack(rows, memory);
  const away = !atHead && activeRow > 0;
  useBarAway(away);

  if (isPending) {
    return (
      <div role="status" aria-label={t('home.grid.loading')} data-testid="requests-loading">
        <RowSkeleton shape="poster" />
        <RowSkeleton shape="poster" />
      </div>
    );
  }
  if (!data) {
    return <LoadError page="requests" text={t('requests.error')} onRetry={() => void refetch()} />;
  }
  if (rows.length === 0) {
    return (
      <div className="home-message">
        <p className="note">{t('requests.empty')}</p>
      </div>
    );
  }
  return (
    <RowStack
      stack={stack}
      focusKey="requests-rows"
      className="for-you-rows"
      keepFirst={FIRST_ROWS}
      // From the second row on the rows also take the place of the heading, which has left.
      style={{
        transform: away
          ? `translateY(calc(${-offset}px - var(--for-you-head)))`
          : 'translateY(0px)',
      }}
      renderRow={({ titles }, place) => <RequestRow {...place} titles={titles} cards={cards} />}
    />
  );
}
