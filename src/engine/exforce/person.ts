import { HullBuilder } from '../aurora/mesh';
import { strand } from './parts';

// Somebody in a pressure suit, 1.8 m tall, for scale. In metres, with the feet
// at the origin. It is read from a long way off, so it is a few plain limbs.
export function person() {
  const b = new HullBuilder();
  const suit = 0xff8a2a,
    pack = 0xd8dee6,
    visor = 0x10202e;
  const o = { n: 8 };
  for (const s of [-1, 1]) {
    strand(b, [[0.03, s * 0.1, 0.02], [0, s * 0.1, 0.5], [0, s * 0.08, 0.92]], [0.075, 0.075, 0.1], suit, o);
    strand(b, [[0.1, s * 0.1, 0.03], [-0.08, s * 0.1, 0.03]], 0.05, pack, o);
    strand(b, [[0.02, s * 0.2, 1.42], [-0.02, s * 0.28, 1.14], [0.08, s * 0.27, 0.88]], [0.07, 0.055, 0.045], suit, o);
  }
  strand(b, [[0, 0, 0.88], [0, 0, 1.2], [0, 0, 1.48]], [0.15, 0.16, 0.18], suit, o);
  strand(b, [[-0.17, 0, 1.02], [-0.17, 0, 1.46]], 0.12, pack, o);
  strand(b, [[0, 0, 1.52], [0, 0, 1.62], [0, 0, 1.79]], [0.09, 0.13, 0.07], pack, o);
  strand(b, [[0.09, 0, 1.6], [0.09, 0, 1.71]], 0.075, visor, o);
  return b.geometry();
}
