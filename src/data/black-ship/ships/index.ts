import type { BlackShipHull } from '../../../engine/black-ship-fleet';
import type { ShipText } from '../text';
import { blackShips } from './black-ships';
import { caystonShips } from './cayston';
import { civilShips, otherShips, woodShaftShips } from './civil';
import { drazzanShips } from './drazzan';
import { navyShips } from './navy';
import { pirateShips } from './pirates';
import { ykantiShips } from './ykanti';

export const shipTexts: Partial<Record<BlackShipHull, ShipText>> = {
  ...blackShips,
  ...navyShips,
  ...caystonShips,
  ...drazzanShips,
  ...ykantiShips,
  ...pirateShips,
  ...civilShips,
  ...woodShaftShips,
  ...otherShips,
};
