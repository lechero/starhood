import { spec } from './corvette.data';
import { build } from './lowelana';
import { crews } from './republic-kit';

// The Republic corvette, 100 m: the hull Lowelana was before her refit. Her
// crew is Duii, so her band is violet and a heavy brow shades her bridge.
export const geometry = () => build({ metres: 100, mounts: spec.mounts, crew: crews.duii, brow: 0.6 });
