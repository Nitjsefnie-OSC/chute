import { useState } from 'react';
import { useKeyFocusWithin } from '../nav';
import type { ViewsMemory } from './viewsMemory';

/**
 * The view a page shows, and whether it stands at its heading: that shows while the focus is in it and
 * leaves with the first step into the view. `viewFocusWithin` is for the group of the view.
 */
export function useViews<V extends string>(memory: ViewsMemory<V>) {
  const [view, setView] = useState(memory.view);
  const [atHead, setAtHead] = useState(memory.atHead);
  const standAtHead = (head: boolean) => {
    memory.standAtHead(head);
    setAtHead(head);
  };
  return {
    view,
    show: (next: V) => {
      memory.show(next);
      setView(next);
    },
    atHead,
    toHead: () => standAtHead(true),
    viewFocusWithin: useKeyFocusWithin((within) => {
      if (within) standAtHead(false);
    }),
  };
}
