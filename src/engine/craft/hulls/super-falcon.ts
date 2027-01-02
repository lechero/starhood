import { falconGeometry } from '../../aurora/falcon';
import type { HullOptions } from '../types';

// A stand-in until her own hull is built: see plans/super-falcon.ts.
export const superFalconGeometry = ({ detail = 1 }: HullOptions = {}) => falconGeometry(detail);
