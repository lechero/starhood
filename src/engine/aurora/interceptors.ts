import { corinariGeometry } from './corinari';
import { falconGeometry } from './falcon';
import { takaranGeometry } from './takaran';

// The three allied types. The two singles stand on the catapult shoes of the
// Eagle, the Corinari on legs of her own. The much broader Falcon never does.
// A parked row asks for a coarser build: see surfaces.ts.
export function interceptorGeometry(id: 'corinari' | 'takaran' | 'falcon', detail = 1) {
  return id === 'corinari'
    ? corinariGeometry(detail)
    : id === 'takaran'
      ? takaranGeometry(detail)
      : falconGeometry(detail);
}
