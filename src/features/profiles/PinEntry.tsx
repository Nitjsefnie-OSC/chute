import { useCallback, useEffect, useRef, useState } from 'react';
import { SiloApiError } from '../../api/problem';
import { Button } from '../../app/ui';
import { useT } from '../../i18n';
import { formatWait } from '../auth/format';
import { useVerifyPin, type Profile } from './queries';
import { PIN_LENGTH } from './pinPolicy';

const PAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'delete', '0'] as const;

// A left-pointing tag with a cross; the key's name comes from aria-label, so it shows no text.
const BackspaceIcon = () => (
  <svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true" className="pad-icon">
    <path
      d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7 6-7zM12 9.5l5 5M17 9.5l-5 5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

function digitFromKey(e: KeyboardEvent): string | null {
  if (/^[0-9]$/.test(e.key)) return e.key;
  // webOS number keys: 48-57 on the row, 96-105 on a keypad.
  if (e.keyCode >= 48 && e.keyCode <= 57) return String(e.keyCode - 48);
  if (e.keyCode >= 96 && e.keyCode <= 105) return String(e.keyCode - 96);
  return null;
}

/** PIN entry with the remote's number keys and an on-screen digit pad. */
export function PinEntry({
  profile,
  onVerified,
}: {
  profile: Profile;
  onVerified: (profileToken: string | undefined) => void;
}) {
  const t = useT();
  const { mutate: verify } = useVerifyPin();
  const [pin, setPin] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const busy = useRef(false);

  const addDigit = useCallback((digit: string) => {
    if (busy.current) return;
    setMessage(null);
    setPin((current) => (current.length < PIN_LENGTH ? current + digit : current));
  }, []);

  useEffect(() => {
    if (pin.length !== PIN_LENGTH || busy.current) return;
    busy.current = true;
    verify(
      { id: profile.id, pin },
      {
        onSuccess: (result) => {
          setPin('');
          if (result.valid) {
            onVerified(result.profile_token);
            return;
          }
          setMessage(t('pin.wrong'));
        },
        onError: (error) => {
          setPin('');
          if (error instanceof SiloApiError && error.status === 429) {
            setMessage(
              error.retryAfter === undefined
                ? t('pin.lockedGeneric')
                : t('pin.locked', { time: formatWait(error.retryAfter) }),
            );
          } else {
            setMessage(t('pin.error'));
          }
        },
        onSettled: () => {
          busy.current = false;
        },
      },
    );
  }, [onVerified, pin, profile.id, t, verify]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const digit = digitFromKey(e);
      if (digit !== null) addDigit(digit);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [addDigit]);

  return (
    <div data-testid="pin-entry">
      <p>{t('pin.prompt', { name: profile.name })}</p>
      <p
        className="pin-dots"
        aria-label={t('pin.entered', { count: pin.length })}
        data-testid="pin-dots"
      >
        {Array.from({ length: PIN_LENGTH }, (_, index) => (
          <span
            key={index}
            className={index < pin.length ? 'filled' : undefined}
            aria-hidden="true"
          />
        ))}
      </p>
      {message ? (
        <p role="alert" className="error" data-testid="pin-message">
          {message}
        </p>
      ) : null}
      <div className="pad" aria-busy={pin.length === PIN_LENGTH}>
        {PAD.map((key) => {
          if (key === 'delete') {
            return (
              <Button
                key={key}
                focusKey={`pin-${key}`}
                className="pad-key"
                aria-label={t('pin.delete')}
                // Held, it clears the entry digit by digit.
                repeatOk
                onClick={() => {
                  if (!busy.current) setPin((p) => p.slice(0, -1));
                }}
              >
                <BackspaceIcon />
              </Button>
            );
          }
          return (
            <Button
              key={key}
              focusKey={`pin-${key}`}
              className="pad-key"
              autoFocus={key === '1'}
              onClick={() => addDigit(key)}
            >
              {key}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
