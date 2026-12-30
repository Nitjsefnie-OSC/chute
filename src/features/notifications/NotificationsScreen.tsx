import { replaceEqualDeep } from '@tanstack/react-query';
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
import { tmdbPicture, useMediaUrl, type FocusIndexMemory, type RowPlace } from '../../ui/media';
import {
  Line,
  LineItem,
  LineList,
  LineListSkeleton,
  linePosterWidth,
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
import {
  agoText,
  countText,
  episodesText,
  iconOf,
  targetOf,
  tmdbPosterPath,
  wordingOf,
} from './wording';

const HEAD_KEY = 'notifications-head';
const FILTERS_KEY = 'notifications-filters';
const BODY_KEY = 'notifications-body';
const ROW_KEY_PREFIX = 'notification:';
const rowKey = (id: string) => `${ROW_KEY_PREFIX}${id}`;

const NOTHING: readonly Notification[] = [];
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
  const now = useMinute().getTime();
  const [unfolded, setUnfolded] = useState(memory.unfolded);
  const rows = useMemo(
    () =>
      inboxRows(data?.items ?? NOTHING, now, unfolded).map((row): NotificationRow => ({
        ...row,
        title: row.heading ? t(row.heading) : '',
      })),
    [data, now, unfolded, t],
  );
  const place = memory.placeIn(filter);
  // Back from a title whose row has left "Unread" meanwhile: the focus goes to the one in its place,
  // or to the filters when it was the last.
  useReturnStandIn(
    useCallback(
      (left) => {
        const known = rows.some(({ id }) => rowKey(id) === left);
        if (!data || known || !left.startsWith(ROW_KEY_PREFIX)) return undefined;
        const row = rows[Math.min(place.lastRow?.index ?? 0, rows.length - 1)];
        return row ? rowKey(row.id) : FILTERS_KEY;
      },
      [data, rows, place],
    ),
  );
  const toggle = useCallback((id: string) => setUnfolded(memory.toggle(id)), [memory]);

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
      className="for-you list-page notifications"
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
            rows={rows}
            now={now}
            pages={read}
            atHead={atHead}
            memory={place}
            onToggle={toggle}
          />
        )}
      </FocusGroup>
    </FocusGroup>
  );
}

function NotificationList({
  rows,
  now,
  pages,
  atHead,
  memory,
  onToggle,
  onOpenDetail,
  onOpenRequest,
}: RequestCardHandlers & {
  rows: readonly NotificationRow[];
  now: number;
  pages: ReturnType<typeof useNotifications>;
  atHead: boolean;
  memory: FocusIndexMemory;
  onToggle: (id: string) => void;
}) {
  const { mutate: markRead } = useMarkRead();
  const mayRequest = useRequestAccess() === 'all';
  const onPick = useCallback(
    ({ id, items }: InboxRow) => {
      const [item] = items;
      if (items.length > 1) return onToggle(id);
      if (isUnread(item)) markRead(item.id);
      const target = targetOf(item, mayRequest);
      if (!target) return;
      if ('detail' in target) onOpenDetail(target.detail);
      else onOpenRequest(target.request);
    },
    [onToggle, markRead, mayRequest, onOpenDetail, onOpenRequest],
  );
  return (
    <LineList
      lines={rows}
      memory={memory}
      atHead={atHead}
      focusKey="notifications-rows"
      testId="notifications-list"
      small={rows.some(({ inner }) => inner)}
      pages={pages}
      renderLine={(row, { mounted, rowIndex, onRowFocused }) => (
        <NotificationLine
          row={row}
          now={now}
          mayRequest={mayRequest}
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

interface LineProps extends Pick<RowPlace, 'mounted' | 'rowIndex' | 'onRowFocused'> {
  row: NotificationRow;
  now: number;
  mayRequest: boolean;
  onPick: (row: InboxRow) => void;
}

/**
 * Whether a line looks and works as before. The rows are made anew when a page comes, a series unfolds or a
 * minute has passed, and most of them say the same. One that is not drawn shows its heading at most.
 */
function sameLine(before: LineProps, after: LineProps): boolean {
  if (!before.mounted && !after.mounted) {
    return before.row.title === after.row.title && before.row.inner === after.row.inner;
  }
  const { row, ...rest } = after;
  return (
    replaceEqualDeep(before.row, row) === before.row &&
    (Object.keys(rest) as (keyof typeof rest)[]).every((key) => before[key] === rest[key])
  );
}

const NotificationLine = memo(function NotificationLine({
  row,
  now,
  mayRequest,
  mounted,
  rowIndex,
  onRowFocused,
  onPick,
}: LineProps) {
  const { id, title, items, open, inner } = row;
  const several = items.length > 1;
  const idle = !several && !isUnread(items[0]) && !targetOf(items[0], mayRequest);
  return (
    <LineItem title={title} mounted={mounted} className={inner ? 'line-item-inner' : undefined}>
      <Line
        id={id}
        focusKey={rowKey(id)}
        testId="notification"
        onFocused={() => onRowFocused(rowIndex)}
        aria-expanded={several ? open : undefined}
        aria-disabled={idle}
        onClick={() => onPick(row)}
      >
        {inner ? null : <NotificationPoster item={items[0]} />}
        <NotificationText row={row} now={now} />
      </Line>
    </LineItem>
  );
}, sameLine);

function NotificationPoster({ item }: { item: Notification }) {
  const url = useMediaUrl();
  return (
    <LinePoster
      src={url(item.poster_url) ?? tmdbPicture(tmdbPosterPath(item), 'poster', linePosterWidth())}
      thumbhash={item.poster_thumbhash}
      icon={iconOf(item)}
    />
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
