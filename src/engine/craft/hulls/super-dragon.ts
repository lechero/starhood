import { falconGeometry } from '../../aurora/falcon';
import type { HullOptions } from '../types';

// A stand-in until her own hull is built: see plans/super-dragon.ts.
export const superDragonGeometry = ({ detail = 1 }: HullOptions = {}) => falconGeometry(detail);
