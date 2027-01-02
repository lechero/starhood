import type { NavyId, NavySheet } from '../navy';

export type SpaceNavyId =
  | 'yorktown-ii'
  | 'tarawa-ii'
  | 'decatur-ii'
  | 'barracuda-ii'
  | 'yellowjacket-ii'
  | 'mudskipper';

export interface SpaceNavySheet extends Omit<NavySheet, 'id'> {
  id: SpaceNavyId;
  /** The ship of the sea that she is drawn from. She is as long, and lies beside her for scale. */
  before?: NavyId;
  /** The room she may take, in metres from her own axis: her whole beam, and how far up and down. Berths count on it. */
  room: { beam: number; up: number; down: number };
  /** Until she is, no page, no harbor and no list shows her. */
  ready: boolean;
}
