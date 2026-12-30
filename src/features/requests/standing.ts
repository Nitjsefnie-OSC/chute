// Where a title stands: what its card, its page and the list of requests say of its request, and what the
// account can still do about the request.
import {
  Ban,
  CircleCheck,
  CircleX,
  Clock,
  Hourglass,
  Library,
  TriangleAlert,
  Undo2,
  type LucideIcon,
} from 'lucide-react';
import type { components } from '../../api/generated/schema';
import type { MessageKey } from '../../i18n';
import type { RequestTitle } from './queries';

/** The word for it, and the icon beside the word on the title's page. */
export interface Standing {
  word: MessageKey;
  icon: LucideIcon;
}

const AVAILABLE: Standing = { word: 'requests.state.available', icon: Library };
const STATES = new Map<string | undefined, Standing>([
  ['approved', { word: 'requests.state.approved', icon: CircleCheck }],
  ['processing', { word: 'requests.state.processing', icon: Hourglass }],
  ['partially_available', { word: 'requests.partial', icon: Library }],
  ['available', AVAILABLE],
  ['declined', { word: 'requests.state.declined', icon: CircleX }],
  ['cancelled', { word: 'requests.state.cancelled', icon: Undo2 }],
  ['failed', { word: 'requests.state.failed', icon: TriangleAlert }],
]);
const REASONS = new Map<string | undefined, MessageKey>([
  ['quota_exceeded', 'requests.reason.quotaExceeded'],
  ['blocked', 'requests.reason.blocked'],
]);

/** Pending, or a state this version does not know: there is a request, that much is true. */
export const requestStanding = (state: string | undefined): Standing =>
  STATES.get(state) ?? { word: 'requests.requested', icon: Clock };

/**
 * How far the request of a title is, else that the library has it, else why it cannot be requested.
 * Null when there is nothing to say: it can be requested.
 */
export function standing({
  availability,
  request,
}: Pick<RequestTitle, 'availability' | 'request'>): Standing | null {
  if (request.status) return requestStanding(request.state);
  if (availability === 'available') return AVAILABLE;
  if (request.requestable) return null;
  return { word: REASONS.get(request.reason) ?? 'requests.reason.other', icon: Ban };
}

/** Whether an account can take a request back: it is its own, and no download server has been given it. */
export function mayWithdraw(
  request: components['schemas']['MediaRequest'],
  accountId: string | undefined,
): boolean {
  const { requested_by_user_id: requester, outcome, status, targets } = request;
  return (
    requester !== undefined &&
    requester === accountId &&
    outcome === 'active' &&
    (status === 'pending' ||
      (status === 'approved' && targets.every((target) => target.status === 'failed')))
  );
}

export type EndAction = 'withdraw' | 'remove';

/**
 * What an account can do about a request of its own: take it back, or have a failed one removed that
 * brought nothing, where the server can do that (`removes`).
 */
export function endAction(
  request: components['schemas']['MediaRequest'],
  accountId: string | undefined,
  removes: boolean,
): EndAction | null {
  if (mayWithdraw(request, accountId)) return 'withdraw';
  const { state, targets } = request;
  return removes && state === 'failed' && targets.every(({ status }) => status !== 'completed')
    ? 'remove'
    : null;
}
