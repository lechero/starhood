import { falconGeometry } from '../../aurora/falcon';
import type { HullOptions } from '../types';

// A stand-in until her own hull is built: see plans/reaper.ts.
export const reaperGeometry = ({ detail = 1 }: HullOptions = {}) => falconGeometry(detail);
