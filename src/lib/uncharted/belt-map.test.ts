import { describe, expect, it } from 'vitest';
import { orbitPosition } from '../astro/kepler';
import { livingSol } from '../world/system';
import { beltMap, beltMapOf, craters, driftAt, groundAt, jdOf, occator, pinsOf, pinState, worldAt, worlds, MAP_HEIGHT, MAP_WIDTH } from './belt-map';
import { listing, sites } from './claims';
import { markup } from './drawing';
import { newGame } from './game';
import { DAY, type Game } from './types';

const game: Game = { ...newGame(7, 2_461_400.5), at: 12 * DAY };
const part = (g: Game, id: string) => beltMapOf(g).parts.find((p) => p.id === 'pin-' + id)!;

describe('where the table map puts things', () => {
  it('puts each ground site in the crater it is named after', () => {
    const ground = sites.filter((s) => s.ring === 'ground');
    expect(ground.map((s) => s.id).sort()).toEqual(Object.keys(craters).sort());
    for (const s of ground) {
      const crater = craters[s.id];
      expect(s.name.startsWith(crater.name), s.id).toBe(true);
      expect(Math.abs(s.at[0] - crater.lat), s.id).toBeLessThan(0.2);
      expect(Math.abs(s.at[1] - crater.lon), s.id).toBeLessThan(0.2);
    }
  });

  it('maps Ceres as the game maps a world: 0° east at the left edge, north up', () => {
    const box = { x: 0, y: 0, w: 2048, h: 1024 };
    expect(groundAt(90, 0, box)).toEqual([0, 0]);
    expect(groundAt(0, 180, box)).toEqual([1024, 512]);
    expect(groundAt(-90, 359.9, box)[1]).toBe(1024);
    expect(groundAt(0, -90, box)[0]).toBe(1536);
    // Occator's bright floor is two thirds of the way across the published mosaic, a little above the middle.
    const [x, y] = groundAt(occator.lat, occator.lon, box);
    expect(x / 2048).toBeCloseTo(0.665, 2);
    expect(y / 1024).toBeCloseTo(0.39, 2);
    // East is to the right and north is up, for every site.
    const [kx, ky] = groundAt(-10.8, 123.9);
    const [dx, dy] = groundAt(24.3, 138.2);
    expect(dx).toBeGreaterThan(kx);
    expect(dy).toBeLessThan(ky);
  });

  it('puts a drift rock at its bearing, clockwise from the top, and its distance', () => {
    const ring = { x: 100, y: 100, k: 10 };
    expect(driftAt(0, 5, ring).map(Math.round)).toEqual([100, 50]);
    expect(driftAt(90, 5, ring).map(Math.round)).toEqual([150, 100]);
    expect(driftAt(180, 5, ring).map(Math.round)).toEqual([100, 150]);
    expect(driftAt(270, 2, ring).map(Math.round)).toEqual([80, 100]);
    for (const s of sites.filter((x) => x.ring === 'drift')) {
      const [x, y] = driftAt(s.at[0], s.at[1], ring);
      expect(Math.hypot(x - 100, y - 100)).toBeCloseTo(s.at[1] * 10, 6);
    }
  });

  it('puts the worlds where the orbit code has them on the game’s day', () => {
    const jd = jdOf(game);
    expect(jd).toBe(2_461_412.5);
    for (const w of worlds) {
      const [x, y] = orbitPosition(livingSol.bodies.find((b) => b.id === w)!.orbit!, jd);
      expect(worldAt(w, jd)).toEqual([x, y]);
      const far = Math.hypot(...worldAt(w, jd));
      expect(far, w).toBeGreaterThan(2);
      expect(far, w).toBeLessThan(3.5);
    }
    // A hundred days on, every world has moved.
    for (const w of worlds) expect(worldAt(w, jd + 100)).not.toEqual(worldAt(w, jd));
    expect(markup(beltMapOf({ ...game, at: 112 * DAY }))).not.toBe(markup(beltMapOf(game)));
  });
});

describe('the pins of the table map', () => {
  it('has a pin for every site, with a name and one line, that a finger can pick', () => {
    const drawing = beltMapOf(game);
    expect([drawing.w, drawing.h]).toEqual([MAP_WIDTH, MAP_HEIGHT]);
    const pins = drawing.parts.filter((p) => p.k === 'bm-pin');
    expect(pins).toHaveLength(sites.length);
    expect(pins).toHaveLength(16);
    for (const p of pins) {
      expect(p.pick).toBeTruthy();
      expect(p.name!.length).toBeGreaterThan(5);
      expect(p.line!.length).toBeGreaterThan(10);
      const hit = p.marks.find((m) => m.is === 'circle' && m.k === 'hit');
      // 26 units is 41 px across where the map is narrowest: its box never lets it under 960 px.
      expect(hit && hit.is === 'circle' && hit.r).toBe(26);
      for (const m of p.marks) if (m.is === 'circle') expect(m.x > 0 && m.x < MAP_WIDTH && m.y > 0 && m.y < MAP_HEIGHT, p.id).toBe(true);
    }
    // The sheets lie under the pins.
    const kinds = drawing.parts.map((p) => p.k);
    expect(kinds.lastIndexOf('bm-sheet')).toBeLessThan(kinds.indexOf('bm-pin'));
    expect(markup(drawing)).toContain('/worlds/ceres.webp');
  });

  it('draws a site on offer hollow, one held filled and one worked out crossed', () => {
    const [first, second] = listing(game);
    const held: Game = {
      ...game,
      deeds: [
        { site: first.id, day: 3, price: first.price, taken: 12, state: 'held' },
        { site: 'kerwan-shelf', day: 1, price: 2_200, taken: 104, state: 'empty' },
      ],
    };
    const offered = listing(held).filter((s) => !held.deeds.some((d) => d.site === s.id));
    expect(offered.length).toBeGreaterThanOrEqual(2);
    expect(pinState(game, first)).toBe('offer');
    expect(pinState(game, second)).toBe('offer');
    expect(pinState(held, first)).toBe('held');
    expect(pinState(held, sites.find((s) => s.id === 'kerwan-shelf')!)).toBe('empty');
    expect(pinsOf(game).filter((p) => p.state === 'offer').map((p) => p.id).sort()).toEqual(listing(game).map((s) => s.id).sort());

    const classes = (id: string) => part(held, id).marks.map((m) => m.k);
    expect(part(held, first.id).state).toBe('held');
    expect(classes(first.id)).toContain('pin held');
    expect(part(held, first.id).line).toContain('12 pods taken out');
    expect(part(held, 'kerwan-shelf').state).toBe('empty');
    expect(classes('kerwan-shelf').filter((k) => k === 'cross')).toHaveLength(2);
    expect(part(held, offered[0].id).state).toBe('offer');
    expect(classes(offered[0].id)).toContain('pin');
    expect(part(held, offered[0].id).line).toContain('On offer for');
    const quiet = sites.find((s) => pinState(held, s) === 'quiet')!;
    expect(classes(quiet.id)).toContain('dot');
    expect(part(held, quiet.id).name).toContain('not on offer today');
  });

  it('is drawn from the pins and the day alone', () => {
    const pins = pinsOf(game);
    expect(markup(beltMap(JSON.parse(JSON.stringify(pins)), Math.floor(jdOf(game)), '13 Jan'))).toBe(markup(beltMap(pins, Math.floor(jdOf(game)), '13 Jan')));
    expect(JSON.stringify(pinsOf({ ...game, at: game.at + 60, purse: 5 }))).toBe(JSON.stringify(pins));
  });
});
