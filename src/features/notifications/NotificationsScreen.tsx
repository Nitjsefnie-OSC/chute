import { ChevronDown } from 'lucide-react';
import { memo, useCallback, useMemo, useState } from 'react';
import {
  FocusGroup,
  getCurrentFocusKey,
  isInside,
  setFocus,
  stackArrows,
  useReturnStandIn,
} from '../../app/nav';
import { useRefreshNotice } from '../../app/notice';
import { LoadError } from '../../app/shell/LoadError';
import { useContentBack } from '../../app/shell/ShellBack';
import { useViews } from '../../app/shell/useViews';
import { ViewsHead } from '../../app/shell/ViewsHead';
import { Button } from '../../app/ui';
import { useMinute } from '../../app/useMinute';
import { useLanguage, useT } from '../../i18n';
import { useMediaUrl, type RowPlace } from '../../ui/media';
import {
  Line,
  LineItem,
  LineList,
  LineListSkeleton,
  LinePoster,
  type ListLine,
} from '../home/LineList';
import { PillRow } from '../library/PillRow';
import type { RequestCardHandlers } from '../requests/cards';
import { useRequestAccess } from '../requests/queries';
import { useProfileSetting } from '../settings/profileSettings';
import { inboxRows, type InboxRow } from './inbox';
import {
  NOTIFICATION_FILTERS,
  type NotificationFilter,
  type NotificationsMemory,
} from './notificationsMemory';
import {
  useMarkAllRead,
  useMarkRead,
  useNotifications,
  useUnreadCount,
  type Notification,
} from './queries';
import { agoText, countText, episodesText, iconOf, targetOf, wordingOf } from './wording';

const HEAD_KEY = 'notifications-head';
const FILTERS_KEY = 'notifications-filters';
const BODY_KEY = 'notifications-body';
const ROW_KEY_PREFIX = 'notification:';
const rowKey = (id: string) => `${ROW_KEY_PREFIX}${id}`;

const isUnread = (item: Notification) => !item.read_at;

/**
 * The Notifications page: what the server told the profile, by day. Its heading and Back work like those of
 * the Requests page.
 */
export function NotificationsScreen({
  memory,
  ...handlers
}: RequestCardHandlers & { memory: NotificationsMemory }) {
  const t = useT();
  const { view: filter, show, atHead, toHead, viewFocusWithin } = useViews(memory);
  const read = useNotifications(filter);
  const { data, isPending, refetch } = read;
  useRefreshNotice(read, t('notifications.refreshFailed'));
  const count = useUnreadCount();
  const markAll = useMarkAllRead();
  const markShown =
    data?.items.some(isUnread) && !markAll.isPending
      ? () => markAll.mutate(data.cutoff)
      : undefined;
  useContentBack(() => {
    if (!isInside(getCurrentFocusKey(), BODY_KEY)) return false;
    void setFocus(FILTERS_KEY);
    return true;
  });
  const labels: Record<NotificationFilter, string> = {
    all: t('notifications.filter.all'),
    unread:
      count > 0
        ? t('notifications.filter.unreadCount', { count: countText(count) })
        : t('notifications.filter.unread'),
  };
  return (
    <FocusGroup
      focusKey="notifications"
      enterable
      saveLastFocusedChild
      preferredChildFocusKey={HEAD_KEY}
      onArrow={stackArrows([HEAD_KEY, BODY_KEY])}
      className="for-you list-page"
      data-testid="notifications"
    >
      <ViewsHead
        title={t('shell.tab.notifications')}
        lead={t('notifications.lead')}
        focusKey={HEAD_KEY}
        first={FILTERS_KEY}
      >
        <Button
          focusKey="notifications-mark-all"
          aria-disabled={!markShown}
          onFocused={toHead}
          onClick={markShown}
        >
          {t('notifications.markAll')}
        </Button>
        <PillRow
          focusKey={FILTERS_KEY}
          keyPrefix="notifications-filter:"
          label={t('notifications.filters')}
          items={NOTIFICATION_FILTERS.map((id) => ({ id, label: labels[id] }))}
          selected={filter}
          onPick={(id) => show(id as NotificationFilter)}
          onFocused={toHead}
          className="lib-switch"
          testId="notifications-filters"
        />
      </ViewsHead>
      <FocusGroup
        focusKey={BODY_KEY}
        enterable
        saveLastFocusedChild
        // The list can be empty or loading: the heading keeps the focus.
        onFocusSelf={() => void setFocus(HEAD_KEY)}
        onFocusWithin={viewFocusWithin}
      >
        {isPending ? (
          <LineListSkeleton testId="notifications-loading" />
        ) : !data ? (
          <LoadError
            page="notifications"
            text={t('notifications.error')}
            onRetry={() => void refetch()}
          />
        ) : data.items.length === 0 ? (
          <div className="home-message" data-testid="notifications-empty">
            <p className="note">{t(`notifications.empty.${filter}`)}</p>
            {filter === 'all' ? <p className="note">{t('notifications.empty.when')}</p> : null}
          </div>
        ) : (
          <NotificationList
            {...handlers}
            key={filter}
            items={data.items}
            read={read}
            atHead={atHead}
            memory={memory}
          />
        )}
      </FocusGroup>
    </FocusGroup>
  );
}

function NotificationList({
  items,
  read: { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage },
  atHead,
  memory,
  onOpenDetail,
  onOpenRequest,
}: RequestCardHandlers & {
  items: readonly Notification[];
  read: ReturnType<typeof useNotifications>;
  atHead: boolean;
  memory: NotificationsMemory;
}) {
  const t = useT();
  const now = useMinute().getTime();
  const [unfolded, setUnfolded] = useState(memory.unfolded);
  const rows = useMemo(
    () =>
      inboxRows(items, now, unfolded).map((row): NotificationRow => ({
        ...row,
        title: row.heading ? t(row.heading) : '',
      })),
    [items, now, unfolded, t],
  );
  const place = memory.placeIn(memory.view);
  // Back from a title whose row has left "Unread" meanwhile: the focus goes to the one in its place.
  useReturnStandIn(
    useCallback(
      (left) => {
        if (!left.startsWith(ROW_KEY_PREFIX) || rows.some(({ id }) => rowKey(id) === left)) return;
        return rowKey(rows[Math.min(place.lastRow?.index ?? 0, rows.length - 1)]!.id);
      },
      [rows, place],
    ),
  );

  const { mutate: markRead } = useMarkRead();
  const mayRequest = useRequestAccess() === 'all';
  const onPick = useCallback(
    ({ id, items }: InboxRow) => {
      const [item] = items;
      if (items.length > 1) return setUnfolded(memory.toggle(id));
      if (isUnread(item)) markRead(item.id);
      const target = targetOf(item, mayRequest);
      if (!target) return;
      if ('detail' in target) onOpenDetail(target.detail);
      else onOpenRequest(target.request);
    },
    [memory, markRead, mayRequest, onOpenDetail, onOpenRequest],
  );
  const loadMore = useCallback(() => void fetchNextPage(), [fetchNextPage]);
  return (
    <LineList
      lines={rows}
      memory={place}
      atHead={atHead}
      focusKey="notifications-rows"
      testId="notifications-list"
      onNearEnd={hasNextPage && !isFetching && !isFetchNextPageError ? loadMore : undefined}
      renderLine={(row, { mounted, rowIndex, onRowFocused }) => (
        <NotificationLine
          row={row}
          now={now}
          mounted={mounted}
          rowIndex={rowIndex}
          onRowFocused={onRowFocused}
          onPick={onPick}
        />
      )}
    />
  );
}

type NotificationRow = InboxRow & ListLine;

/** Memoised, as its props stay the same while the focus is in another row. */
const NotificationLine = memo(function NotificationLine({
  row,
  now,
  mounted,
  rowIndex,
  onRowFocused,
  onPick,
}: Pick<RowPlace, 'mounted' | 'rowIndex' | 'onRowFocused'> & {
  row: NotificationRow;
  now: number;
  onPick: (row: InboxRow) => void;
}) {
  const { id, title, items, open, inner } = row;
  return (
    <LineItem title={title} mounted={mounted} className={inner ? 'line-item-inner' : undefined}>
      <Line
        id={id}
        focusKey={rowKey(id)}
        testId="notification"
        onFocused={() => onRowFocused(rowIndex)}
        aria-expanded={items.length > 1 ? open : undefined}
        onClick={() => onPick(row)}
      >
        {inner ? null : <NotificationPoster item={items[0]} />}
        <NotificationText row={row} now={now} />
      </Line>
    </LineItem>
  );
});

function NotificationPoster({ item }: { item: Notification }) {
  const url = useMediaUrl();
  return (
    <LinePoster src={url(item.poster_url)} thumbhash={item.poster_thumbhash} icon={iconOf(item)} />
  );
}

function NotificationText({ row: { items, open, inner }, now }: { row: InboxRow; now: number }) {
  const t = useT();
  const lang = useLanguage();
  const format = useProfileSetting('ui.date_format').value;
  const [newest] = items;
  const several = items.length > 1;
  const { title, line } = wordingOf(newest, t);
  const unread = items.filter(isUnread).length;
  return (
    <>
      <span className="line-text notification-text" data-unread={unread > 0}>
        <span className="line-title">{inner ? line : title}</span>
        {inner ? null : <span>{several ? episodesText(items, t) : line}</span>}
      </span>
      <span className="notification-side">
        {several && unread > 0 ? (
          <span className="notification-new">{t('notifications.new', { count: unread })}</span>
        ) : null}
        <span>{agoText(newest.created_at, now, { t, lang, format })}</span>
        <span className="notification-dot">
          {unread > 0 ? <span role="img" aria-label={t('notifications.filter.unread')} /> : null}
        </span>
        <span className="notification-fold" data-open={open}>
          {several ? <ChevronDown size={32} aria-hidden="true" /> : null}
        </span>
      </span>
    </>
  );
}
