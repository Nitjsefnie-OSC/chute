import { ViewsMemory } from '../../app/shell/viewsMemory';

/** The views of the Requests page. */
export const REQUEST_VIEWS = ['discover', 'yours'] as const;
export type RequestView = (typeof REQUEST_VIEWS)[number];

export class RequestsMemory extends ViewsMemory<RequestView> {
  constructor() {
    super('discover');
  }
}
