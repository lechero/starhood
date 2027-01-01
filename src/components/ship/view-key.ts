import type { Astray } from '~/engine/ship-view';

export interface ViewState {
  /** The view looks straight down. */
  above: boolean;
  astray?: Astray;
  /** The ship a free view would follow again. */
  following?: string;
  /** The course is up, but only a part of it. */
  coursePart?: boolean;
  /** What the chart turns about. */
  middle: string;
}

export interface ViewKey {
  does: 'top' | 'angled' | 'follow' | 'course' | 'center' | 'voyage' | 'grid';
  /** What a press gives. */
  label: string;
}

/** One key under the zoom rail. It brings back a view that has gone astray, and
 * otherwise goes between top down and perspective. */
export function viewKey(now: ViewState): ViewKey {
  if (now.following) return { does: 'follow', label: 'Resume following ' + now.following };
  if (now.coursePart) return { does: 'course', label: 'Fit course' };
  if (now.astray === 'pinned') return { does: 'grid', label: 'Center ' + now.middle };
  if (now.astray === 'slid') return { does: 'center', label: 'Center ' + now.middle };
  // From above there is nothing to turn back: the next press is perspective, and that is the voyage view.
  if (now.astray === 'turned' && !now.above) return { does: 'voyage', label: 'Back to the voyage view' };
  return now.above ? { does: 'angled', label: 'Switch to perspective' } : { does: 'top', label: 'Switch to top down' };
}
