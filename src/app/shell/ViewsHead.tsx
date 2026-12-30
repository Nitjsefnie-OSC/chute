import type { ReactNode } from 'react';
import { FocusGroup } from '../nav';
import { useContentAway } from './ShellBar';

/** The heading of a page of views: its name over a sentence, and at the right end its buttons and switch. */
export function ViewsHead({
  title,
  lead,
  focusKey,
  first,
  children,
}: {
  title: string;
  lead: string;
  focusKey: string;
  /** What the focus lands on when it comes to the heading; else its first element. */
  first?: string;
  children: ReactNode;
}) {
  return (
    <header className="for-you-head" data-away={useContentAway()}>
      <div className="for-you-intro">
        <div className="for-you-title">
          <h1>{title}</h1>
          <FocusGroup
            focusKey={focusKey}
            enterable
            saveLastFocusedChild={false}
            preferredChildFocusKey={first}
            className="list-page-tools"
          >
            {children}
          </FocusGroup>
        </div>
        <p>{lead}</p>
      </div>
    </header>
  );
}
