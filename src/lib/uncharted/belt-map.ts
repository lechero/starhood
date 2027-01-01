import { orbitPosition } from '../astro/kepler';
import { livingSol } from '../world/system';
import { knownRange, listing, priceOf, sites, type Site } from './claims';
import { whereOf } from './deed-paper';
import { circle, line, path, rect, text, type Drawing, type Mark, type Part } from './drawing';
import { goodsNames } from './goods';
import { cr, DAY, type Game } from './types';
import { dateAt } from './readings';

// The table map of the claims office, 1200 by 450: one drawing in three parts.
// Ceres from pole to pole with her six ground sites, the five drift rocks on a
// ring round her at their bearing and distance, and the belt from above with
// Ceres, Vesta, Pallas and Psyche where they are on the game's day and the
// five deep sites beside their worlds. A site on offer is a hollow pin, one
// you hold a filled pin, one worked out a crossed pin.

export const MAP_WIDTH = 1200;
export const MAP_HEIGHT = 450;
export type PinState = 'offer' | 'held' | 'empty' | 'quiet';
/** One site as the map shows it: its state and its line of text. */
export interface PinFact {
  id: string;
  state: PinState;
  line: string;
}

/**
 * The centres of the six craters the ground sites are named after, as the
 * IAU Gazetteer of Planetary Nomenclature gives them: latitude north, and
 * longitude east from 0 to 360. The sites lie in them, to a tenth of a degree.
 */
export const craters: Record<string, { name: string; lat: number; lon: number; km: number }> = {
  'kerwan-shelf': { name: 'Kerwan', lat: -10.77, lon: 123.99, km: 280 },
  'haulani-rim': { name: 'Haulani', lat: 5.8, lon: 10.77, km: 34 },
  'dantu-flats': { name: 'Dantu', lat: 24.3, lon: 138.23, km: 126 },
  'yalode-deep': { name: 'Yalode', lat: -42.58, lon: 292.48, km: 260 },
  'urvara-terrace': { name: 'Urvara', lat: -45.66, lon: 249.24, km: 170 },
  'juling-shade': { name: 'Juling', lat: -35.9, lon: 168.48, km: 20 },
};
/** Occator, where the Exchange stands: the mark that says "you are here". */
export const occator = { lat: 19.82, lon: 239.33 };

// The map of Ceres is drawn as the game maps a world (docs/planet-atlas.md):
// an equirectangular picture, 0° east at its left edge, 360° at its right, north up.
const ground = { x: 20, y: 64, w: 500, h: 250 };
/** Where a latitude and an east longitude fall on the map of Ceres. */
export const groundAt = (lat: number, lon: number, box = ground): [number, number] => [
  box.x + ((((lon % 360) + 360) % 360) / 360) * box.w,
  box.y + ((90 - lat) / 180) * box.h,
];
// The drift: Ceres in the middle, a bearing clockwise from the top, 17 pixels a thousand km.
const drift = { x: 715, y: 190, k: 17 };
/** Where a rock at a bearing (degrees clockwise from the top) and a distance (thousands of km) falls round Ceres. */
export const driftAt = (bearing: number, far: number, ring = drift): [number, number] => {
  const a = (bearing * Math.PI) / 180;
  return [ring.x + Math.sin(a) * far * ring.k, ring.y - Math.cos(a) * far * ring.k];
};
// The belt from above: the Sun in the middle, 36 pixels an astronomical unit, north of the ecliptic toward the eye.
const belt = { x: 1045, y: 190, k: 36 };
export const worlds = ['ceres', 'vesta', 'pallas', 'psyche'] as const;
export type World = (typeof worlds)[number];
const worldNames: Record<World, string> = { ceres: 'Ceres', vesta: 'Vesta', pallas: 'Pallas', psyche: 'Psyche' };
const orbitOf = (world: World) => livingSol.bodies.find((b) => b.id === world)!.orbit!;
/** Where a world is on a Julian date, in astronomical units from the Sun in the plane of the ecliptic: the orbit code the Orbit chart uses. */
export function worldAt(world: World, jd: number): [number, number] {
  const [x, y] = orbitPosition(orbitOf(world), jd);
  return [x, y];
}
const beltAt = ([x, y]: [number, number]): [number, number] => [belt.x + x * belt.k, belt.y - y * belt.k];
/** The Julian date of the game's clock, once the deck has told it one. */
export const jdOf = (game: Pick<Game, 'at' | 'epoch'>) => (game.epoch ?? 2_451_545) + game.at / DAY;

/** How a site stands with this captain. */
export function pinState(game: Game, s: Site, offered = listing(game)): PinState {
  const deed = game.deeds.find((d) => d.site === s.id);
  if (deed) return deed.state === 'empty' ? 'empty' : 'held';
  return offered.some((o) => o.id === s.id) ? 'offer' : 'quiet';
}
/** Every site as the map shows it today. */
export function pinsOf(game: Game): PinFact[] {
  const offered = listing(game);
  return sites.map((s) => {
    const state = pinState(game, s, offered);
    const [low, high] = knownRange(game, s);
    const paper = whereOf(s) + '. ' + goodsNames[s.ore] + ', grade ' + s.grade + ', ' + low + ' to ' + high + ' pods.';
    const deed = game.deeds.find((d) => d.site === s.id);
    const line =
      state === 'offer' ? 'On offer for ' + cr(priceOf(game, s)) + '. ' + paper
      : state === 'held' ? 'Yours: ' + deed!.taken + ' pods taken out. ' + paper
      : state === 'empty' ? 'Yours, and worked out. ' + whereOf(s) + '.'
      : 'Not in the cabinet today. ' + whereOf(s) + '.';
    return { id: s.id, state, line };
  });
}

// Where a name stands when it cannot stand where the others do.
const sides: Record<string, 'left' | 'right' | 'above'> = { 'urvara-terrace': 'above', 'juling-shade': 'left', 'piazzis-crumb': 'right' };
const stateWords: Record<PinState, string> = { offer: 'on offer', held: 'yours', empty: 'worked out', quiet: 'not on offer today' };
/** The marks of a pin: a wide place for a finger, then the pin itself. */
function pin(x: number, y: number, state: PinState): Mark[] {
  const hit = circle(x, y, 26, 'hit');
  if (state === 'quiet') return [hit, circle(x, y, 3.5, 'dot')];
  if (state === 'held') return [hit, circle(x, y, 8.5, 'pin held')];
  if (state === 'offer') return [hit, circle(x, y, 8, 'pin')];
  return [hit, circle(x, y, 8, 'pin spent'), line(x - 5, y - 5, x + 5, y + 5, 'cross'), line(x - 5, y + 5, x + 5, y - 5, 'cross')];
}

/** The table map on a Julian date. `today` is that date, as the page writes it. */
export function beltMap(pins: PinFact[], jd: number, today?: string): Drawing {
  const fact = (id: string) => pins.find((p) => p.id === id) ?? { id, state: 'quiet' as PinState, line: '' };
  const parts: Part[] = [];
  const put = (s: Site, x: number, y: number, label: Mark[]) => {
    const f = fact(s.id);
    parts.push({ id: 'pin-' + s.id, k: 'bm-pin', state: f.state, name: s.name + ', ' + stateWords[f.state], line: f.line, pick: s.id, marks: [...pin(x, y, f.state), ...label] });
  };

  // Ceres, pole to pole.
  const [ox, oy] = groundAt(occator.lat, occator.lon);
  const meridians = [0, 90, 180, 270, 360];
  parts.push({
    id: 'bm-ground',
    k: 'bm-sheet',
    marks: [
      text(ground.x, 44, 'CERES · THE GROUND', 'title'),
      { is: 'image', x: ground.x, y: ground.y, w: ground.w, h: ground.h, href: '/worlds/ceres.webp', k: 'world' },
      rect(ground.x, ground.y, ground.w, ground.h, 'edge'),
      ...[90, 180, 270].map((lon) => line(groundAt(0, lon)[0], ground.y, groundAt(0, lon)[0], ground.y + ground.h, 'grid')),
      ...[45, 0, -45].map((lat) => line(ground.x, groundAt(lat, 0)[1], ground.x + ground.w, groundAt(lat, 0)[1], 'grid')),
      ...meridians.map((lon) => text(ground.x + (lon / 360) * ground.w, ground.y + ground.h + 18, lon + '° E', 'note', lon === 0 ? undefined : lon === 360 ? 'end' : 'middle')),
      rect(ox - 5, oy - 5, 10, 10, 'here'),
      text(ox + 11, oy + 5, 'Occator Exchange', 'place'),
    ],
  });
  for (const s of sites.filter((x) => x.ring === 'ground')) {
    const [x, y] = groundAt(s.at[0], s.at[1]);
    // The name stands to the right of its pin, unless a neighbour's name stands there.
    const side = sides[s.id];
    put(s, x, y, [side === 'above' ? text(x, y - 15, s.name, 'name', 'middle') : text(x + (side === 'left' ? -13 : 13), y + 5, s.name, 'name', side === 'left' ? 'end' : undefined)]);
  }

  // The drift: rocks that go round Ceres.
  parts.push({
    id: 'bm-drift',
    k: 'bm-sheet',
    marks: [
      text(drift.x - 175, 44, 'CERES · THE DRIFT', 'title'),
      ...[2, 4, 6, 8].map((far) => circle(drift.x, drift.y, far * drift.k, 'grid')),
      ...[2, 4, 6].map((far) => text(drift.x - 6, drift.y - far * drift.k + 15, String(far), 'note', 'end')),
      text(drift.x - 6, drift.y - 8 * drift.k + 15, '8 thousand km', 'note', 'end'),
      line(drift.x, drift.y - 8 * drift.k - 6, drift.x, drift.y + 8 * drift.k + 6, 'grid'),
      line(drift.x - 8 * drift.k - 6, drift.y, drift.x + 8 * drift.k + 6, drift.y, 'grid'),
      text(drift.x + 5, drift.y - 8 * drift.k - 4, '0°', 'note'),
      text(drift.x + 8 * drift.k + 9, drift.y - 5, '90°', 'note'),
      circle(drift.x, drift.y, 8, 'body'),
      text(drift.x + 12, drift.y + 18, 'Ceres', 'place'),
    ],
  });
  for (const s of sites.filter((x) => x.ring === 'drift')) {
    const [x, y] = driftAt(s.at[0], s.at[1]);
    put(s, x, y, [sides[s.id] === 'right' ? text(x + 13, y + 5, s.name, 'name') : text(x, y + 26, s.name, 'name', 'middle')]);
  }

  // The belt from above, on this day.
  const at = Object.fromEntries(worlds.map((w) => [w, beltAt(worldAt(w, jd))])) as Record<World, [number, number]>;
  const orbit = (w: World) => {
    const o = orbitOf(w);
    const period = 365.256 * o.a ** 1.5;
    const points = Array.from({ length: 73 }, (_, i) => beltAt(worldAt(w, jd + (i / 72) * period)));
    return path(points.map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join('') + 'Z', 'orbit');
  };
  const deep = sites.filter((x) => x.ring === 'deep');
  parts.push({
    id: 'bm-belt',
    k: 'bm-sheet',
    marks: [
      text(belt.x - 150, 44, 'THE BELT FROM ABOVE' + (today === undefined ? '' : ' · ' + today.toUpperCase()), 'title'),
      ...worlds.map(orbit),
      circle(belt.x, belt.y, 5, 'sun'),
      text(belt.x + 9, belt.y + 5, 'Sun', 'note'),
      ...worlds.flatMap((w) => {
        const [x, y] = at[w];
        const far = Math.hypot(x - belt.x, y - belt.y) || 1;
        // The name stands sunward of its world: the pins stand outward.
        return [circle(x, y, 5, 'body'), text(x - ((x - belt.x) / far) * 26, y - ((y - belt.y) / far) * 20 + 5, worldNames[w], 'place', 'middle')];
      }),
      // The deep sites are numbered on the map and named under it.
      ...deep.map((s, i) => text(belt.x - 150, 362 + i * 19, i + 1 + '  ' + s.name + ' · ' + worldNames[s.near as World], 'name')),
    ],
  });
  deep.forEach((s, i) => {
    // The cabinet holds nothing out on the long belt: every site in it lies by a world.
    const [wx, wy] = at[s.near as World];
    const far = Math.hypot(wx - belt.x, wy - belt.y) || 1;
    const [ux, uy] = [(wx - belt.x) / far, (wy - belt.y) / far];
    const beside = deep.filter((d) => d.near === s.near);
    const turn = (beside.indexOf(s) - (beside.length - 1) / 2) * 30;
    const [x, y] = [wx + ux * 22 - uy * turn, wy + uy * 22 + ux * turn];
    put(s, x, y, [text(x + ux * 16, y + uy * 16 + 5, String(i + 1), 'name', 'middle')]);
  });

  // What the pins mean.
  parts.push({
    id: 'bm-key',
    k: 'bm-sheet',
    marks: [
      circle(30, 366, 8, 'pin'),
      text(46, 371, 'On offer', 'note'),
      circle(140, 366, 8.5, 'pin held'),
      text(156, 371, 'Yours', 'note'),
      circle(228, 366, 8, 'pin spent'),
      line(223, 361, 233, 371, 'cross'),
      line(223, 371, 233, 361, 'cross'),
      text(244, 371, 'Worked out', 'note'),
      circle(352, 366, 3.5, 'dot'),
      text(364, 371, 'Not in the cabinet today', 'note'),
      text(22, 404, 'Pick a pin to read its paper. Bearings run clockwise from the top.', 'note'),
    ],
  });
  // The sheets lie under the pins.
  const sheets = parts.filter((p) => p.k === 'bm-sheet');
  return {
    k: 'pp-map',
    w: MAP_WIDTH,
    h: MAP_HEIGHT,
    name: 'Table map of the claims: Ceres with her ground sites, the drift round her, and the belt from above.',
    parts: [...sheets, ...parts.filter((p) => p.k !== 'bm-sheet')],
  };
}

/** The table map for a game, as it stands on its own clock. */
export const beltMapOf = (game: Game) => beltMap(pinsOf(game), jdOf(game), dateAt(game));
