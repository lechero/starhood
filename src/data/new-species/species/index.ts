import type { SpeciesText } from '../text';
import { alumari } from './alumari';
import { dorin } from './dorin';
import { duii } from './duii';
import { gont } from './gont';
import { human } from './human';
import { iselin } from './iselin';
import { junor } from './junor';
import { kinran } from './kinran';
import { knuknu } from './knuknu';
import { maltoVaraka } from './malto-varaka';
import { mdkpnz } from './mdkpnz';
import { oan } from './oan';
import { uluna } from './uluna';
import { urakari } from './urakari';

// In the order of the lists: the United Systems, the Republic, then the others.
export const species: readonly SpeciesText[] = [
  human,
  gont,
  alumari,
  knuknu,
  urakari,
  iselin,
  junor,
  duii,
  maltoVaraka,
  mdkpnz,
  kinran,
  oan,
  uluna,
  dorin,
];
