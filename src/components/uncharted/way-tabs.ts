import type { WayStation } from '~/lib/uncharted/anchorages';
import type { IconName } from './icons';

export type WayTab = 'ships' | 'works' | 'lab' | 'trade' | 'supplies';
/** What each page is for, in full. */
export const wayTabNames: Record<WayTab, string> = {
  ships: 'Used ships', works: 'Hull works', lab: 'Laboratory', trade: 'What they buy and sell', supplies: 'Fuel, stores and services',
};
/** The pages of a way station, what it is known for first. */
export function wayTabs(stop: WayStation): { id: WayTab; label: string; icon: IconName }[] {
  return [
    ...(stop.dealer ? [{ id: 'ships' as const, label: 'Ships', icon: 'hull' as const }] : []),
    ...(stop.works ? [{ id: 'works' as const, label: 'Works', icon: 'bench' as const }] : []),
    ...(stop.lab && !stop.sells ? [{ id: 'lab' as const, label: 'Lab', icon: 'lab' as const }] : []),
    ...(stop.sells || stop.buys ? [{ id: 'trade' as const, label: 'Trade', icon: 'exchange' as const }] : []),
    ...(stop.lab && stop.sells ? [{ id: 'lab' as const, label: 'Lab', icon: 'lab' as const }] : []),
    { id: 'supplies', label: 'Supplies', icon: 'fuel' },
  ];
}
