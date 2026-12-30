import { useLanguage, useT } from '../../i18n';
import { formatCalendarDate } from '../../i18n/dates';
import { useProfileSetting } from './profileSettings';
import tmdbLogo from './tmdb.svg';

/** TMDB prescribes these words, so they are no translation key and stay English everywhere. */
const TMDB_NOTICE =
  'This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.';

/** What Chute is and whose pictures it shows. */
export function AboutRow() {
  const t = useT();
  const lang = useLanguage();
  const dateFormat = useProfileSetting('ui.date_format').value;
  const nightly = /\+nightly\.(\d{4})(\d\d)(\d\d)\.(\w+)$/.exec(__APP_BUILD__);
  return (
    <>
      <p className="settings-about-version">
        Chute {__APP_VERSION__}
        {nightly ? (
          <span className="settings-hint settings-about-nightly">
            {t('settings.about.nightly', {
              date: formatCalendarDate(
                { year: Number(nightly[1]), month: Number(nightly[2]), day: Number(nightly[3]) },
                'medium',
                lang,
                dateFormat,
              ),
              commit: nightly[4]!,
            })}
          </span>
        ) : null}
      </p>
      <img className="settings-about-tmdb" src={tmdbLogo} alt="TMDB" />
      <p className="settings-hint settings-about-text">{t('settings.about.tmdb')}</p>
      <p className="settings-hint settings-about-text" lang="en">
        {TMDB_NOTICE}
      </p>
    </>
  );
}
