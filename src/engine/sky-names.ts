// What a free look writes into the sky: the Sun, the worlds and the port she is
// bound for, each with how far off it is. Most worlds are only a point of light
// from where she is, and without a name they are one star among the others.
import type { Vec3 } from '../lib/astro/kepler';
import { norm } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';

export interface SkyPlace {
  key: string;
  name: string;
  color: string;
  /** In km from the Sun. */
  position: Vec3;
  radiusKm: number;
  /** The scene never draws it smaller than this, in pixels. */
  least?: number;
}

export interface SkyName {
  key: string;
  name: string;
  range: string;
  color: string;
  /** Its mark, in pixels from the upper left. */
  x: number;
  y: number;
  /** How large its disc is, in pixels. */
  disc: number;
  /** Where the writing begins. */
  left: number;
  width: number;
}

/** The angle between two directions. */
const between = (a: Vec3, b: Vec3) => 2 * Math.asin(Math.min(1, norm(subtract(a, b)) / 2));
const LINE = 18;
const GAP = 8;
/** A world this large needs no name, as a share of the shorter side of the view. */
const FILLS = 0.35;

interface Sight {
  /** Where she is, in km from the Sun. */
  eye: Vec3;
  /** Where a direction is on the view, unless it lies behind. */
  aim: (way: Vec3) => { x: number; y: number } | undefined;
  /** Pixels to a radian in the middle of the view. */
  focal: number;
  w: number;
  h: number;
  measure: (text: string) => number;
  range: (km: number) => string;
}

/** The names there is room for. What comes first in the list is written first, then what looks largest. */
export function skyNames(places: readonly SkyPlace[], sight: Sight): SkyName[] {
  const { w, h } = sight;
  const seen = places.map((place, i) => {
    const off = subtract(place.position, sight.eye);
    const km = norm(off);
    return {
      place,
      km,
      way: off.map((v) => v / km) as Vec3,
      half: Math.asin(Math.min(1, place.radiusKm / km)),
      first: !place.radiusKm || !i,
    };
  });
  const hidden = (one: (typeof seen)[number]) =>
    seen.some((other) => other.km < one.km && between(other.way, one.way) < other.half);
  const names: SkyName[] = [];
  for (const one of seen.toSorted((a, b) => Number(b.first) - Number(a.first) || b.half - a.half)) {
    const { place, km, way, half } = one;
    const at = km > 0 && sight.aim(way);
    if (!at || at.x < 0 || at.x > w || at.y < 0 || at.y > h || hidden(one)) continue;
    const disc = Math.max(place.least ?? 0, Math.tan(half) * sight.focal);
    if (disc > FILLS * Math.min(w, h)) continue;
    const range = sight.range(km);
    const width = sight.measure(place.name + ' ' + range);
    const left = [at.x + disc + GAP, at.x - disc - GAP - width].find(
      (x) =>
        x >= GAP &&
        x + width <= w - GAP &&
        !names.some(
          (other) =>
            Math.abs(other.y - at.y) < LINE && x < other.left + other.width + GAP && other.left < x + width + GAP,
        ),
    );
    if (left !== undefined)
      names.push({ key: place.key, name: place.name, range, color: place.color, ...at, disc, left, width });
  }
  return names;
}

const NAME_FONT = '600 12px ui-monospace,monospace';

export function drawSkyNames(
  ctx: CanvasRenderingContext2D,
  places: readonly SkyPlace[],
  sight: Omit<Sight, 'measure'>,
) {
  ctx.save();
  ctx.translate(-sight.w / 2, -sight.h / 2);
  ctx.font = NAME_FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#090a0ecc';
  for (const { name, range, color, x, y, disc, left } of skyNames(places, {
    ...sight,
    measure: (text) => ctx.measureText(text).width,
  })) {
    // The scene has the disc. What is too small for one gets a point of light.
    if (disc < 1.6) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.strokeText(name + ' ' + range, left, y);
    ctx.fillStyle = color;
    ctx.fillText(name, left, y);
    ctx.fillStyle = '#b9b7b1';
    ctx.fillText(range, left + ctx.measureText(name + ' ').width, y);
  }
  ctx.restore();
}
