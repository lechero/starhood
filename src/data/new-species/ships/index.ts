import type { NewSpeciesHull } from '../../../engine/new-species-fleet';
import type { ShipText } from '../text';
import { omniUnionShips } from './omni-union';
import { otherShips } from './others';
import { republicShips } from './republic';
import { unitedSystemsShips } from './united-systems';

export const shipTexts: Partial<Record<NewSpeciesHull, ShipText>> = {
  ...unitedSystemsShips,
  ...republicShips,
  ...omniUnionShips,
  ...otherShips,
};
