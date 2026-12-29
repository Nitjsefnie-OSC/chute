import { useState } from 'react';
import { FocusGroup, FocusTrackerContext } from '../../app/nav';
import { useContentBack } from '../../app/shell/ShellBack';
import { useBarHidden, useBarHold } from '../../app/shell/ShellBar';
import type { StartIntent } from '../../playback/resume';
import { useT } from '../../i18n';
import type { CatalogItem } from '../../ui/media';
import type { DetailTarget } from '../detail/detailMemory';
import { BROWSE_KEY, SORT_PILL_KEY, type BrowseOverlay } from '../library/BrowseFrame';
import { createToolsSlot } from '../library/toolsSlot';
import { ToolsOutlet } from '../library/ViewsFrame';
import { LIST_LABELS } from './lists';
import type { ListsMemory } from './listsMemory';
import { ListView } from './ListView';

/**
 * The content of the tab "Your Stuff": one of the viewer's own lists, the one the bar's menu has put
 * into `memory`, under its name and its tools.
 *
 * Whatever enters the page from the bar, or loses its place in the list, lands on the card that had
 * the focus last (the grid keeps it), else on the retry button, else on Sort. So the page tells the
 * shell no element to come back to. Back is the shell's: from anywhere here to the tab.
 */
export function ListsScreen({
  memory,
  onPlay,
  onOpenDetail,
}: {
  memory: ListsMemory;
  onPlay: (item: CatalogItem, intent?: StartIntent) => void;
  onOpenDetail: (target: DetailTarget) => void;
}) {
  const t = useT();
  const list = memory.view;
  const [overlay, setOverlay] = useState<BrowseOverlay>(null);
  const [toolsSlot] = useState(createToolsSlot);
  const barHidden = useBarHidden();
  const barHold = useBarHold(1);
  useContentBack(() => {
    if (!overlay) return false;
    setOverlay(null);
    return true;
  });
  return (
    <FocusTrackerContext.Provider value={null}>
      <FocusGroup
        focusKey="lists"
        enterable
        saveLastFocusedChild={false}
        preferredChildFocusKey={BROWSE_KEY}
        className="library"
        data-testid="lists-screen"
      >
        <div className="library-head" data-away={barHidden} {...barHold}>
          <FocusGroup
            focusKey="lists-head"
            enterable
            saveLastFocusedChild={false}
            preferredChildFocusKey={SORT_PILL_KEY}
            className="library-head-row"
            data-testid="library-head-row"
          >
            <h1 className="lists-title">{t(LIST_LABELS[list])}</h1>
            <ToolsOutlet slot={toolsSlot} />
          </FocusGroup>
        </div>
        <div className="library-body">
          <ListView
            key={list}
            list={list}
            memory={memory}
            toolsSlot={toolsSlot}
            overlay={overlay}
            onOverlay={setOverlay}
            onPlay={onPlay}
            onOpenDetail={onOpenDetail}
          />
        </div>
      </FocusGroup>
    </FocusTrackerContext.Provider>
  );
}
