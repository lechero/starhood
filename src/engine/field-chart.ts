import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { craftAlong, FIELD_MARK, haulAlong, type FieldPicture, type FieldPlace } from '../lib/flight/chart-field';
import { subtract } from '../lib/flight/propagator';
import type { DeckStatus } from './ship-ports';

// The loose rock round a world, on the orbital chart: a band for each region,
// a stone for each rock that was found, a square for a rig, a house for a base
// and the craft that is out there now. Only a game that asks for it has one.

type Point = { x: number; y: number };
type Ring = ReturnType<DeckStatus['orbitFor']>;
type Hit = Point & { id: string; w: number; h: number };

/** A place round a world by its bearing among the stars and its distance, on the plane the berths circle in. */
export function fieldAt(ring: Pick<Ring, 'slots' | 'radius' | 'period'>, elapsed: number, place: FieldPlace): Vec3 {
  // The berths turn with the ring, and they are the axes here: take their turn off.
  const t = place.angle + place.turn * elapsed - (TAU * (elapsed % ring.period)) / ring.period;
  const far = place.km / ring.radius;
  return ring.slots[0].map((x, i) => far * (x * Math.cos(t) + ring.slots[2][i] * Math.sin(t))) as Vec3;
}

export const heldInk = '#ffd27a';
export const craftInk = '#70ffcb';
export const haulInk = '#ffb35c';

/** How far out the furthest work is, in km, be it a craft or a rig going up: a view that waits for it is opened that wide. */
export const furthestWork = (field: FieldPicture | undefined) =>
  Math.max(0, ...(field?.craft ?? []).filter((craft) => !craft.haul).map((craft) => craft.km), ...(field?.rocks ?? []).filter((rock) => rock.works).map((rock) => rock.km));

export function drawField(
  ctx: CanvasRenderingContext2D,
  field: FieldPicture,
  frame: {
    ring: Ring;
    elapsed: number;
    /** Where the ship is from the world: craft fly out from her. */
    ship: Vec3;
    project: (v: Vec3) => Point;
    onChart: (p: Point, gap: number) => boolean;
    label: (p: Point, text: string, color: string, gap: number, key: string, tag?: { text: string; color: string }) => boolean;
    /** Keep names off a mark this wide. */
    reserve: (p: Point, w: number) => void;
    small: boolean;
  },
): Hit[] {
  const { ring, elapsed, project, onChart } = frame;
  const hits: Hit[] = [];
  /** A place, or one so far along from it and so far out. */
  const at = (place: FieldPlace, along = 0, out = 0) => project(fieldAt(ring, elapsed, { ...place, angle: place.angle + along, km: place.km + out }));
  const names: (() => void)[] = [];
  const name = (p: Point, text: string, color: string, gap: number, id: string, tag?: string) => {
    // What is held is named before what was only seen, and both before the regions.
    return () => {
      frame.label(p, text, color, gap, id, tag ? { text: tag, color } : undefined);
    };
  };
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const region of field.regions) {
    const steps = Math.max(8, Math.ceil(region.span / 0.06));
    const deep = region.km * 0.055;
    const edge = (out: number) => Array.from({ length: steps + 1 }, (_, i) => at(region, region.span * (i / steps - 0.5), out));
    const outer = edge(deep);
    const inner = edge(-deep);
    if (![...outer, ...inner].some((p) => onChart(p, 0))) continue;
    ctx.beginPath();
    for (const p of [...outer, ...inner.toReversed()]) ctx.lineTo(p.x, p.y);
    ctx.closePath();
    ctx.fillStyle = region.color + '1f';
    ctx.fill();
    ctx.setLineDash([3, 5]);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = region.color + 'b8';
    ctx.stroke();
    ctx.setLineDash([]);
    // Grit, the same every frame: a region is seen to be loose rock before its name is read.
    ctx.fillStyle = region.color + '8c';
    for (let i = 0; i < 26; i++) {
      const across = ((i * 0.618) % 1) - 0.5;
      const out = ((i * 0.414) % 1) - 0.5;
      const p = at(region, region.span * across, 1.7 * deep * out);
      const r = 0.7 + ((i * 7) % 5) * 0.22;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, TAU);
      ctx.fill();
    }
    // A finger finds the band anywhere along it.
    for (let i = 0; i <= 4; i++) {
      const p = at(region, region.span * (i / 4 - 0.5) * 0.86);
      hits.push({ id: FIELD_MARK + region.id, ...p, w: 30, h: 30 });
    }
    const middle = at(region);
    if (onChart(middle, 0)) names.push(name(middle, region.name, region.color, 13, FIELD_MARK + region.id, frame.small ? undefined : region.tag));
  }
  const first: (() => void)[] = [];
  for (const rock of field.rocks) {
    const p = at(rock);
    if (!onChart(p, 8)) continue;
    const held = rock.state === 'held' || rock.state === 'rig' || rock.state === 'base';
    ctx.lineWidth = 1.4;
    ctx.fillStyle = '#06111e';
    ctx.strokeStyle = rock.color;
    if (rock.state === 'base') house(ctx, p);
    else if (rock.state === 'rig') square(ctx, p);
    else stone(ctx, p, held ? 5 : 3.6);
    if (rock.state !== 'seen') ctx.fillStyle = rock.color + (rock.state === 'plain' ? '55' : 'e0');
    ctx.fill();
    ctx.stroke();
    if (held) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 11, 0, TAU);
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    hits.push({ id: FIELD_MARK + rock.id, ...p, w: held ? 28 : 22, h: held ? 28 : 22 });
    frame.reserve(p, held ? 24 : 12);
    if (held) first.push(name(p, rock.name, rock.color, 14, FIELD_MARK + rock.id));
    else if (rock.state === 'cored' && !frame.small) names.unshift(name(p, rock.name, rock.color, 8, FIELD_MARK + rock.id));
  }
  for (const craft of field.craft) {
    const along = craft.haul ? haulAlong(craft, elapsed) : craftAlong(craft, elapsed);
    if (!along) continue;
    const { share: gone, home } = along;
    const ink = craft.haul ? haulInk : craftInk;
    const target = fieldAt(ring, elapsed, craft);
    const way = subtract(target, frame.ship);
    const on = (share: number) => project(frame.ship.map((x, i) => x + way[i] * share) as Vec3);
    const [from, to, p] = [on(0), on(1), on(gone)];
    ctx.setLineDash([2, 5]);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = ink + '99';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.setLineDash([]);
    if (!onChart(p, 6)) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(to.y - from.y, to.x - from.x) + (home ? Math.PI : 0));
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-5, -4);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-5, 4);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.restore();
    // Her own craft are always named, a tug where there is room for it.
    if (!craft.haul) first.push(name(p, craft.name, ink, 9, FIELD_MARK + 'craft/' + craft.name));
    else if (!frame.small) names.unshift(name(p, craft.name, ink, 9, FIELD_MARK + craft.haul));
  }
  ctx.restore();
  for (const say of [...first, ...names]) say();
  return hits;
}

function stone(ctx: CanvasRenderingContext2D, p: Point, r: number) {
  ctx.beginPath();
  for (const [x, y] of [[-0.9, -0.5], [0.1, -1], [1, -0.3], [0.8, 0.7], [-0.2, 1], [-1, 0.4]]) ctx.lineTo(p.x + x * r, p.y + y * r);
  ctx.closePath();
}
function square(ctx: CanvasRenderingContext2D, p: Point) {
  ctx.beginPath();
  ctx.rect(p.x - 4, p.y - 4, 8, 8);
}
function house(ctx: CanvasRenderingContext2D, p: Point) {
  ctx.beginPath();
  for (const [x, y] of [[-5, 0], [0, -5.5], [5, 0], [5, 5], [-5, 5]]) ctx.lineTo(p.x + x, p.y + y);
  ctx.closePath();
}
