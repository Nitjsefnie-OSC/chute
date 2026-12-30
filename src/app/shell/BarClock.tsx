import { useProfileSetting } from '../../features/settings/profileSettings';
import { useLanguage } from '../../i18n';
import { formatWallClock } from '../../i18n/clock';
import { useMinute } from '../useMinute';

/**
 * The time of day in the top bar, in the profile's time format. A component of its own, so that the
 * turn of the minute draws nothing else again. It is no control and no live region: assistive
 * technology finds the time but does not announce it every minute.
 */
export function BarClock() {
  const lang = useLanguage();
  const format = useProfileSetting('ui.time_format').value;
  const now = useMinute();
  return (
    <time
      className="topbar-clock"
      data-testid="topbar-clock"
      dateTime={formatWallClock(now, '24h', lang)}
    >
      {formatWallClock(now, format, lang)}
    </time>
  );
}
