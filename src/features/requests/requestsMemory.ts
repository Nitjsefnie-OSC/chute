import { FocusIndexMemory } from '../../ui/media/scroll';

/** The views of the Requests page. */
export const REQUEST_VIEWS = ['discover', 'yours'] as const;
export type RequestView = (typeof REQUEST_VIEWS)[number];

/**
 * What the Requests page remembers while the app runs: the view it showed and the place in each. It lives
 * with the shell's memory, because opening a title unmounts the page.
 */
export class RequestsMemory {
  private shown: RequestView = 'discover';
  private head = true;
  /** The focused row and card of each view. */
  readonly places: Record<RequestView, FocusIndexMemory> = {
    discover: new FocusIndexMemory(),
    yours: new FocusIndexMemory(),
  };

  get view(): RequestView {
    return this.shown;
  }

  show(view: RequestView): void {
    this.shown = view;
  }

  /** Whether the page stood at its head, not at the place in its view. */
  get atHead(): boolean {
    return this.head;
  }

  standAtHead(head: boolean): void {
    this.head = head;
  }
}
