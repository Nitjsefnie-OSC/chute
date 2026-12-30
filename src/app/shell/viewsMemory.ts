import { FocusIndexMemory } from '../../ui/media/scroll';

/**
 * What a page of views under one heading remembers: the view it showed and the place in each. It lives with
 * the shell's memory, because opening a title unmounts the page.
 */
export class ViewsMemory<V extends string> {
  private shown: V;
  private head = true;
  private readonly places = new Map<V, FocusIndexMemory>();

  constructor(first: V) {
    this.shown = first;
  }

  get view(): V {
    return this.shown;
  }

  show(view: V): void {
    this.shown = view;
  }

  /** The focused row, and card, of a view. */
  placeIn(view: V): FocusIndexMemory {
    const place = this.places.get(view) ?? new FocusIndexMemory();
    this.places.set(view, place);
    return place;
  }

  /** Whether the page stood at its head, not at the place in its view. */
  get atHead(): boolean {
    return this.head;
  }

  standAtHead(head: boolean): void {
    this.head = head;
  }
}
