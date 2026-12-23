import { corinariGeometry } from './corinari';
import { falconGeometry } from './falcon';
import { takaranGeometry } from './takaran';

// The three allied types. The two singles share the catapult shoes and
// exhaust centers of the Eagle. The much broader Falcon never uses them.
// A parked row asks for a coarser build: see surfaces.ts.
export function interceptorGeometry(id: 'corinari' | 'takaran' | 'falcon', detail = 1) {
  return id === 'corinari'
    ? corinariGeometry(detail)
    : id === 'takaran'
      ? takaranGeometry(detail)
      : falconGeometry(detail);
}
