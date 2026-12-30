import { ViewsMemory } from '../../app/shell/viewsMemory';

/** The views of the page: everything, or only what the profile has not read. */
export const NOTIFICATION_FILTERS = ['all', 'unread'] as const;
export type NotificationFilter = (typeof NOTIFICATION_FILTERS)[number];

/** One stay on the page. A title opened from it does not end it; another tab does. */
export class NotificationsMemory extends ViewsMemory<NotificationFilter> {
  private open: ReadonlySet<string> = new Set();

  constructor() {
    super('all');
  }

  /** The rows of several episodes that show them. */
  get unfolded(): ReadonlySet<string> {
    return this.open;
  }

  toggle(id: string): ReadonlySet<string> {
    const next = new Set(this.open);
    if (!next.delete(id)) next.add(id);
    return (this.open = next);
  }
}
