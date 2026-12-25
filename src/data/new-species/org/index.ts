import type { FactionText } from '../text';
import { dorin } from './dorin';
import { gontInsurrection } from './gont-insurrection';
import { omniUnion } from './omni-union';
import { republic } from './republic';
import { unitedSystems } from './united-systems';

export const factions: readonly FactionText[] = [unitedSystems, republic, omniUnion, gontInsurrection, dorin];
