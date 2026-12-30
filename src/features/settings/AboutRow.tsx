import { useT } from '../../i18n';
import tmdbLogo from './tmdb.svg';

/** TMDB prescribes these words, so they are no translation key and stay English everywhere. */
const TMDB_NOTICE =
  'This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.';

/** What Chute is and whose pictures it shows. */
export function AboutRow() {
  const t = useT();
  return (
    <>
      <p className="settings-about-version">Chute {__APP_VERSION__}</p>
      <img className="settings-about-tmdb" src={tmdbLogo} alt="TMDB" />
      <p className="settings-hint settings-about-text">{t('settings.about.tmdb')}</p>
      <p className="settings-hint settings-about-text" lang="en">
        {TMDB_NOTICE}
      </p>
    </>
  );
}
