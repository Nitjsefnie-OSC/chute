import { useT, type MessageKey } from '../../i18n';
import { ChoiceDialog } from '../detail/ChoiceDialog';
import type { EndAction } from './standing';

const TEXTS: Record<EndAction, Record<'title' | 'keep' | 'confirm', MessageKey>> = {
  withdraw: {
    title: 'requests.withdraw.title',
    keep: 'requests.withdraw.keep',
    confirm: 'requests.withdraw.confirm',
  },
  remove: {
    title: 'requests.remove.title',
    keep: 'requests.remove.keep',
    confirm: 'requests.remove',
  },
};

/** The question before a request is taken back or removed; it opens on the answer that changes nothing. */
export function EndRequestDialog({
  action,
  title,
  onConfirm,
  onClose,
}: {
  action: EndAction;
  /** The movie or series the request is for. */
  title: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const texts = TEXTS[action];
  return (
    <ChoiceDialog
      testId={`request-${action}-dialog`}
      label={t(texts.title)}
      title={t(texts.title)}
      description={title}
      choices={[
        { key: `request-${action}-keep`, label: t(texts.keep), onSelect: onClose },
        {
          key: `request-${action}-confirm`,
          label: t(texts.confirm),
          onSelect: () => {
            onClose();
            onConfirm();
          },
        },
      ]}
      onClose={onClose}
    />
  );
}
