import { Film, Tv } from 'lucide-react';
import { memo, useCallback, useMemo, useState } from 'react';
import { useFocusHeir } from '../../app/nav';
import { useRefreshNotice } from '../../app/notice';
import { LoadError } from '../../app/shell/LoadError';
import { useSilo } from '../../app/SiloContext';
import { Button } from '../../app/ui';
import { useLanguage, useT } from '../../i18n';
import { tmdbPicture, type FocusIndexMemory, type RowPlace } from '../../ui/media';
import {
  Line,
  LineItem,
  LineList,
  LineListSkeleton,
  linePosterWidth,
  LinePoster,
  type ListLine,
} from '../home/LineList';
import { useProfileSetting } from '../settings/profileSettings';
import { kindAndYear, openTitle, type RequestCardHandlers } from './cards';
import { EndRequestDialog } from './EndRequestDialog';
import {
  askedSeasons,
  downloadInfo,
  groupRequests,
  historyText,
  seasonsThere,
} from './requestFacts';
import {
  useMyRequests,
  useRemovalOffered,
  useRemoveRequest,
  useWithdrawRequest,
  type MyRequest,
} from './queries';
import { endAction, requestStanding, type EndAction } from './standing';

interface ListRow extends ListLine {
  /** How many the group holds that the row begins. */
  count?: number;
  request: MyRequest;
}

/** What a row can ask of the list; the same as long as the page's handlers are. */
interface RowHandlers {
  onOpen: (request: MyRequest) => void;
  onEnd: (action: EndAction, request: MyRequest) => void;
}

/** The account's own requests under each other, by what happens next. */
export function MyRequests({
  barred,
  atHead,
  memory,
  onDiscover,
  onOpenDetail,
  onOpenRequest,
}: RequestCardHandlers & {
  /** The profile can request nothing: there is no Discover, and no page to request a title from. */
  barred: boolean;
  /** The heading over the list has the focus: the page shows its top. */
  atHead: boolean;
  /** The row that had the focus when the list was last shown. */
  memory: FocusIndexMemory;
  onDiscover: () => void;
}) {
  const t = useT();
  const read = useMyRequests({ shown: true });
  const { data, isPending, refetch, dataUpdatedAt, errorUpdatedAt } = read;
  useRefreshNotice(read, t('requests.yours.refreshFailed'));

  const [ending, setEnding] = useState<{ action: EndAction; request: MyRequest } | null>(null);
  const withdraw = useWithdrawRequest();
  const remove = useRemoveRequest();
  const busy = withdraw.isPending || remove.isPending;
  const onOpen = useCallback(
    (request: MyRequest) => openTitle(request, { onOpenDetail, onOpenRequest }),
    [onOpenDetail, onOpenRequest],
  );
  const onEnd = useCallback(
    (action: EndAction, request: MyRequest) => {
      if (!busy) setEnding({ action, request });
    },
    [busy],
  );

  if (isPending) return <LineListSkeleton testId="my-requests-loading" />;
  if (!data) {
    return (
      <LoadError page="requests" text={t('requests.yours.error')} onRetry={() => void refetch()} />
    );
  }
  return (
    <>
      {data.length === 0 ? (
        <div className="home-message" data-testid="my-requests-empty">
          <p className="note">{t('requests.yours.empty')}</p>
          {barred ? null : (
            <Button focusKey="requests-to-discover" onClick={onDiscover}>
              {t('requests.yours.discover')}
            </Button>
          )}
        </div>
      ) : (
        <RequestList
          requests={data}
          // The last answer, or the last time there was none: an estimate ends either way.
          now={Math.max(dataUpdatedAt, errorUpdatedAt)}
          barred={barred}
          atHead={atHead}
          memory={memory}
          onOpen={onOpen}
          onEnd={onEnd}
        />
      )}
      {ending ? (
        <EndRequestDialog
          action={ending.action}
          title={ending.request.title}
          onConfirm={() =>
            (ending.action === 'withdraw' ? withdraw : remove).mutate(ending.request.id)
          }
          onClose={() => setEnding(null)}
        />
      ) : null}
    </>
  );
}

function RequestList({
  requests,
  now,
  barred,
  atHead,
  memory,
  ...handlers
}: RowHandlers & {
  requests: readonly MyRequest[];
  now: number;
  barred: boolean;
  atHead: boolean;
  memory: FocusIndexMemory;
}) {
  const t = useT();
  const accountId = useSilo().session.get()?.user?.id;
  const removes = useRemovalOffered();
  const rows = useMemo(
    () =>
      groupRequests(requests).flatMap(({ title, requests: group }) =>
        group.map((request, index): ListRow => ({
          id: request.id,
          title: index === 0 ? t(title) : '',
          count: group.length,
          request,
        })),
      ),
    [requests, t],
  );
  return (
    <LineList
      lines={rows}
      memory={memory}
      atHead={atHead}
      focusKey="requests-mine"
      testId="my-requests"
      renderLine={(row, { mounted, rowIndex, onRowFocused }) => (
        <RequestLine
          {...handlers}
          row={row}
          opens={!barred || !!row.request.library_content_id}
          action={endAction(row.request, accountId, removes)}
          now={now}
          mounted={mounted}
          rowIndex={rowIndex}
          onRowFocused={onRowFocused}
        />
      )}
    />
  );
}

type RequestLineProps = RowHandlers &
  Pick<RowPlace, 'mounted' | 'rowIndex' | 'onRowFocused'> & {
    row: ListRow;
    /** Whether there is a page to open. The row takes the focus either way. */
    opens: boolean;
    /** What the button at the row's end does; without one there is no button. */
    action: EndAction | null;
    now: number;
  };

/** Memoised, as its props stay the same while the focus is in another row. */
const RequestLine = memo(function RequestLine({
  row: { title, count, request },
  opens,
  action,
  now,
  mounted,
  rowIndex,
  onRowFocused,
  onOpen,
  onEnd,
}: RequestLineProps) {
  const { id } = request;
  const rowFocused = () => onRowFocused(rowIndex);
  return (
    <LineItem title={title} count={count} mounted={mounted}>
      <Line
        id={id}
        focusKey={`request-open:${id}`}
        testId="my-request"
        onFocused={rowFocused}
        aria-disabled={!opens}
        onClick={opens ? () => onOpen(request) : undefined}
        end={
          action ? (
            <EndButton
              focusKey={`request-end:${id}`}
              action={action}
              onFocused={rowFocused}
              onClick={() => onEnd(action, request)}
            />
          ) : null
        }
      >
        <LinePoster
          src={tmdbPicture(request.poster_path, 'poster', linePosterWidth())}
          icon={request.media_type === 'series' ? Tv : Film}
        />
        <RequestText request={request} now={now} />
      </Line>
    </LineItem>
  );
});

function RequestText({ request, now }: { request: MyRequest; now: number }) {
  const t = useT();
  const lang = useLanguage();
  const format = useProfileSetting('ui.date_format').value;
  const { word, icon: Icon } = requestStanding(request.state);
  const { outcome_reason: reason } = request;
  const download = request.download ? downloadInfo(request.download, now, t) : null;
  const facts = [kindAndYear(request, t), askedSeasons(request, t)].filter(Boolean).join(' · ');
  const there = seasonsThere(request, t);
  return (
    <span className="line-text">
      <span className="line-head">
        <span className="line-title">{request.title}</span>
        <span className="request-state">
          <Icon size={22} aria-hidden="true" />
          {t(word)}
        </span>
      </span>
      <span className="request-facts">{facts}</span>
      {there ? <span>{there}</span> : null}
      <span>{historyText(request, now, { t, lang, format })}</span>
      {reason ? <span>{t('requests.reason', { reason })}</span> : null}
      {download ? (
        <span className="request-download">
          {download.percent === null ? null : (
            <span className="request-bar">
              <span style={{ width: `${download.percent}%` }} />
            </span>
          )}
          {download.text}
        </span>
      ) : null}
    </span>
  );
}

/** It leaves with what it does, and the focus goes to the row it stood in, else to a neighbour. */
function EndButton({
  focusKey,
  action,
  onFocused,
  onClick,
}: {
  focusKey: string;
  action: EndAction;
  onFocused: () => void;
  onClick: () => void;
}) {
  const t = useT();
  const noteFocus = useFocusHeir(focusKey);
  return (
    <Button
      focusKey={focusKey}
      onFocused={() => {
        noteFocus();
        onFocused();
      }}
      onClick={onClick}
    >
      {t(action === 'withdraw' ? 'requests.withdraw.confirm' : 'requests.remove')}
    </Button>
  );
}
