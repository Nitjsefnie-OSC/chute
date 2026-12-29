import { useEffect, useState } from 'react';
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
  first,
  onPick,
  onClose,
}: {
  group: GroupId;
  /** The left edge of the group's tab, in CSS pixels. */
  left: number;
  entries: readonly GroupEntry[];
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
      {entries.map((entry) => (
        <Focusable
          key={entryKey(entry)}
          focusKey={entryKey(entry)}
          role="menuitem"
          className="menu-item menu-item-icon"
          onClick={() => onPick(entry)}
        >
          <entry.icon size={32} aria-hidden="true" />
          {t(entry.label)}
        </Focusable>
      ))}
    </BarMenu>
  );
}
