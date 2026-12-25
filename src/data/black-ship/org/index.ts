import type { SideText } from '../text';
import { astor } from './astor';
import { blackShips } from './black-ships';
import { cayston } from './cayston';
import { draymor } from './draymor';
import { drazzanSide } from './drazzan';
import { others } from './others';
import { pirates } from './pirates';
import { principality } from './principality';
import { woodShaft } from './wood-shaft';
import { ykantiSide } from './ykanti';

export const sides: readonly SideText[] = [
  astor,
  draymor,
  cayston,
  blackShips,
  principality,
  woodShaft,
  drazzanSide,
  ykantiSide,
  pirates,
  others,
];
