import { useEffect, useState } from 'react';
import { countText } from '../../features/notifications/wording';
import { useT } from '../../i18n';
import { Focusable, setFocus } from '../nav';
import { BarMenu } from './BarMenu';
import { barTabKey, TAB_LABELS, type GroupEntry, type GroupId } from './tabs';

export const GROUP_MENU_KEY = 'group-menu';
const entryKey = ({ page, list }: GroupEntry) => `group-menu-${list ?? page}`;

/** The menu of a tab that stands for several places. */
export function GroupMenu({
  group,
  left,
  entries,
  unread,
  first,
  onPick,
  onClose,
}: {
  group: GroupId;
  /** The left edge of the group's tab, in CSS pixels. */
  left: number;
  entries: readonly GroupEntry[];
  /** How many notifications the profile has not read. */
  unread: number;
  /** The entry that has the focus when the menu opens. */
  first: GroupEntry | undefined;
  onPick: (entry: GroupEntry) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [firstKey] = useState(() => first && entryKey(first));
  // Not autoFocus: the screen frame already gave the focus to the tab bar, and it keeps that claim.
  useEffect(() => {
    if (firstKey) void setFocus(firstKey);
  }, [firstKey]);
  return (
    <BarMenu
      name={GROUP_MENU_KEY}
      label={t(TAB_LABELS[group])}
      openerKey={barTabKey(group)}
      left={left}
      onClose={onClose}
    >
      {entries.map((entry) => {
        const count = entry.page === 'notifications' && unread > 0 ? countText(unread) : null;
        const label = t(entry.label);
        return (
          <Focusable
            key={entryKey(entry)}
            focusKey={entryKey(entry)}
            role="menuitem"
            className="menu-item menu-item-icon"
            aria-label={count ? t('notifications.menuEntry', { label, count }) : undefined}
            onClick={() => onPick(entry)}
          >
            <entry.icon size={32} aria-hidden="true" />
            {label}
            {count ? <span className="menu-count">{count}</span> : null}
          </Focusable>
        );
      })}
    </BarMenu>
  );
}
