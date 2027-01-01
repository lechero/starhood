import type { Course } from '../lib/flight/navigation';

// Where to look from on a voyage: back at the world she leaves, then on to the
// world she is bound for. Either stands beside her on the view and grows into
// a horizon behind her as she comes near it.

type Vec3 = readonly [number, number, number];
const { PI, abs, acos, asin, atan2, cos, hypot, max, min, sin } = Math;
const unit = (v: number) => max(0, min(1, v));
const wrap = (a: number) => atan2(sin(a), cos(a));

export interface Eye { azimuth: number; polar: number }
/** The part of the view that is hers, in pixels, and the focal length of the lens. */
export interface EyeRoom { width: number; height: number; focal: number }

/** The bearing that shows a direction `off` radians from the middle of the view, `angle` round from its right hand. */
export function eyeFor(way: Vec3, off: number, angle: number): Eye {
  const x = sin(off) * cos(angle), y = sin(off) * sin(angle), z = -cos(off);
  const tall = hypot(y, z);
  const polar = max(0.04, min(PI - 0.04, atan2(y, z) - acos(max(-1, min(1, way[2] / (hypot(...way) * tall))))));
  return { azimuth: wrap(atan2(way[1], way[0]) - atan2(y * cos(polar) - z * sin(polar), x)), polar };
}

/** How far off the middle of the view a globe stands, and which way: whole beside her from afar, a horizon at her back
 * from close by. A near one may also stand `low`, from 0 to 1: level with her instead of above. */
export function globeAt(radius: number, { width, height, focal }: EyeRoom, side: 1 | -1, low = 0) {
  const wide = unit((width / height - 0.7) / 0.9);
  const x = width * (0.17 + 0.05 * wide), y = height * (0.27 - 0.02 * wide);
  const angle = atan2(y, x) * (1 - low);
  // Up close the near edge of the globe passes this far from her.
  const edge = Math.atan((0.11 * min(width, height)) / focal);
  const off = max(Math.atan((x * y) / hypot(y * cos(angle), x * sin(angle)) / focal), radius + edge);
  return { off: min(1.45, off), angle: side > 0 ? angle : PI - angle };
}

/** How much daylight the part of a globe has that would be in view, from -1 to 1. */
function daylight(way: Vec3, sun: Vec3, eye: Eye, off: number) {
  // Down the middle of the view, less what of it points at the globe: the way from the globe to its edge beside her.
  const look: Vec3 = [-sin(eye.azimuth) * sin(eye.polar), cos(eye.azimuth) * sin(eye.polar), -cos(eye.polar)];
  const share = cos(off);
  const edge = look.map((v, i) => (v - way[i] * share) / max(1e-6, sin(off)));
  const face = edge.map((v, i) => v - way[i]);
  return (face[0] * sun[0] + face[1] * sun[1] + face[2] * sun[2]) / hypot(...face);
}

/** Which world a voyage looks at: the one behind until half the way to the turn, then the one ahead. */
export const voyageWorld = (c: Course, elapsed: number) => elapsed < (c.departure + c.flip) / 2 ? c.origin : c.target;

/** The other side of the view has to be this much brighter before the eye changes over. */
const KEEP = 0.35;
/** The keys on a phone stand on the right. */
const LEFT = 0.12;
/** How far down to her side a horizon may stand. */
const LOWEST = 0.8;

/** The bearing for a globe `way` off, seen by the light of the Sun. `at` is where she is, from the Sun, and `side` where the globe stood until now. */
export function globeEye(way: Vec3, radiusKm: number, at: Vec3, room: EyeRoom, side?: 1 | -1): Eye & { side: 1 | -1 } {
  const far = hypot(...way);
  const to: Vec3 = [way[0] / far, way[1] / far, way[2] / far];
  const seen = asin(min(1, radiusKm / far));
  const sun = at.map((v) => -v / max(1e-9, hypot(...at))) as unknown as Vec3;
  let best: (Eye & { side: 1 | -1 }) | undefined, most = -Infinity;
  for (const hand of [-1, 1] as const)
    // A whole globe keeps its place. Only a horizon is moved about for the light.
    for (let low = 0; low <= LOWEST * unit(seen / 0.2 - 0.5) + 1e-9; low += 0.05) {
      const { off, angle } = globeAt(seen, room, hand, low);
      const eye = eyeFor(to, off, angle);
      const light = daylight(to, sun, eye, off) - 0.3 * low + (hand < 0 ? LEFT : 0) + (hand === side ? KEEP : 0);
      if (light > most) {
        most = light;
        best = { ...eye, side: hand };
      }
    }
  return best!;
}

interface Box { left: number; top: number; right: number; bottom: number }
/** How far to move her across the view, in pixels, so that a card laid over it does not hide her: up from one below
 * her on a tall view, and over from one beside her on a wide one. */
export function clearOf(card: Box | undefined, view: Box): { x: number; y: number } {
  if (!card || card.right <= card.left) return { x: 0, y: 0 };
  const width = view.right - view.left, height = view.bottom - view.top;
  const x = view.left + width / 2, y = view.top + height / 2;
  if (width > height * 1.2) {
    // She is about this long from her middle to either end.
    const half = height * 0.36;
    if (card.top > y + half / 2 || card.bottom < y || card.right < x - half || card.left > x + half) return { x: 0, y: 0 };
    // To the middle of what is left: to the right of a card on the left, and the other way about.
    if (card.left + card.right > 2 * x) return { x: min(0, max(width * -0.2, (view.left + card.left) / 2 - x)), y: 0 };
    return { x: max(0, min(width * 0.2, (card.right + view.right) / 2 - x)), y: 0 };
  }
  return { x: 0, y: min(0, max(height * -0.2, card.top - y - width * 0.19)) };
}

/** How far an eye has got used to the dark over a globe `way` off, from 0 by day to 1 above its night. */
export function nightEye(way: Vec3, at: Vec3) {
  const day = (way[0] * at[0] + way[1] * at[1] + way[2] * at[2]) / max(1e-9, hypot(...way) * hypot(...at));
  const dark = unit((0.2 - day) / 0.7);
  return dark * dark * (3 - 2 * dark);
}

/** An eye that swings over to a new bearing without a jerk, by the shorter way round. */
export class EyeSwing {
  private turn = 0;
  private tilt = 0;
  moving = false;

  step(from: Eye, to: Eye, dt: number, at = 1.9): Eye {
    // Critically damped, and exact for a step of any length.
    const decay = Math.exp(-at * dt);
    const ease = (gap: number, speed: number) => {
      const drift = speed + at * gap;
      return [(gap + drift * dt) * decay, (speed - at * drift * dt) * decay] as const;
    };
    const [turn, turning] = ease(wrap(from.azimuth - to.azimuth), this.turn);
    const [tilt, tilting] = ease(from.polar - to.polar, this.tilt);
    this.turn = turning;
    this.tilt = tilting;
    this.moving = abs(turn) + abs(tilt) + abs(turning) + abs(tilting) > 1e-4;
    return { azimuth: wrap(to.azimuth + turn), polar: to.polar + tilt };
  }
  stop() {
    this.turn = this.tilt = 0;
    this.moving = false;
  }
}
