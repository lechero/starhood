import { eagleGeometry } from '../../aurora/eagles';
import type { HullOptions } from '../types';

// A stand-in until her own hull is built: see plans/super-eagle.ts.
export const superEagleGeometry = ({ detail = 1 }: HullOptions = {}) => eagleGeometry(false, detail);
