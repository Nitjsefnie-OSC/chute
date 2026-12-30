// How the notifications stand under each other, as pure functions.
import type { MessageKey } from '../../i18n';
import type { Notification } from './queries';

const DAY_MS = 86_400_000;

/** A calendar day as a number. In UTC, where every day has 24 hours. */
const dayNumber = (at: Date) => Date.UTC(at.getFullYear(), at.getMonth(), at.getDate()) / DAY_MS;

/** How many calendar days of this TV a moment lies back; Infinity when it cannot be read. */
export function daysAgo(iso: string, now: number): number {
  const days = dayNumber(new Date(now)) - dayNumber(new Date(iso));
  return Number.isNaN(days) ? Infinity : days;
}

/** The groups in their order, each with the most days its notifications lie back. */
const GROUPS: readonly { heading: MessageKey; most: number }[] = [
  { heading: 'notifications.group.today', most: 0 },
  { heading: 'notifications.group.yesterday', most: 1 },
  { heading: 'notifications.group.week', most: 6 },
  { heading: 'notifications.group.older', most: Infinity },
];

export interface InboxRow {
  id: string;
  /** The heading of the group that the row begins. */
  heading?: MessageKey;
  /** One notification, or the episodes of a series that came within the group, newest first. */
  items: readonly [Notification, ...Notification[]];
  /** The row has several episodes, and they stand under it. */
  open: boolean;
  /** The row is one of those. */
  inner: boolean;
}

/** The rows of the page: by day, the episodes of a series as one, in the server's order otherwise. */
export function inboxRows(
  notifications: readonly Notification[],
  now: number,
  unfolded: ReadonlySet<string>,
): InboxRow[] {
  const today = dayNumber(new Date(now));
  const groups = GROUPS.map(() => new Map<string, [Notification, ...Notification[]]>());
  for (const item of notifications) {
    const days = daysAgo(item.created_at, now);
    const index = GROUPS.findIndex(({ most }) => days <= most);
    // The same for one episode as for several, and for a day when it becomes yesterday, so that the row
    // keeps the focus and what it shows.
    const { most, heading } = GROUPS[index]!;
    const group = most < 2 ? today - most : heading;
    const id =
      item.type === 'episode.available' && item.series_id ? `${group}:${item.series_id}` : item.id;
    const items = groups[index]!.get(id);
    if (items) items.push(item);
    else groups[index]!.set(id, [item]);
  }
  return groups.flatMap((group, index) => {
    const rows = [...group].flatMap(([id, items]): InboxRow[] => {
      const open = items.length > 1 && unfolded.has(id);
      const row = { id, items, open, inner: false };
      if (!open) return [row];
      return [
        row,
        ...items.map((item) => ({ id: item.id, items: [item] as const, open: false, inner: true })),
      ];
    });
    if (rows[0]) rows[0].heading = GROUPS[index]!.heading;
    return rows;
  });
}
