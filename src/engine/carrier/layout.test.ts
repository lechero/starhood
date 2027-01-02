import { describe, expect, it } from 'vitest';
import { craftIds } from '../craft/plans';
import { arrange, clear, floorOf, overlap, plinth, raise, ways, type Box, type Measure } from './layout';
import { measured } from './measure';
import { bandOf, fitsLane, fitsLift, fitsMouth, fitsTube, hall, lift, limit, parts, room, sizing } from './ship';

type Craft = { id: string; m: Measure };
const box = (length: number, span: number, height: number): Measure => ({
  length,
  span,
  height,
  foot: -height / 3,
  middle: 0,
});
const built: Craft[] = craftIds.map((id) => ({ id, m: measured(id) }));

// The ten as the other branches rebuilt them on 2027-01-02.
const planned: Craft[] = [
  box(17, 12.9, 3.6),
  box(18.4, 14.7, 4.3),
  box(21, 13.1, 5.7),
  box(23, 14.3, 6.5),
  box(23, 22.4, 5),
  box(25, 21.2, 6.7),
  box(28, 20.3, 6.8),
  box(55, 52.1, 15.1),
  box(72, 62.9, 19.2),
  box(66, 22.1, 16.7),
].map((m, n) => ({ id: `planned-${n + 1}`, m }));
// The same with the largest gunship that a reader of the forum gives.
const gunship: Craft[] = [...planned, { id: 'gunship', m: box(100, 50, 20) }];
/** The same picture of chance on every run. */
function dice(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const chance = Array.from({ length: 40 }, (_, n): [string, Craft[]] => {
  const roll = dice(n + 1);
  return [
    `a wing of chance, number ${n + 1}`,
    Array.from({ length: 1 + Math.floor(roll() * 12) }, (_, i) => ({
      id: `craft-${i}`,
      m: box(8 + roll() ** 2 * 110, 6 + roll() ** 2 * 58, 2 + roll() * 20),
    })),
  ];
});
const wings: [string, Craft[]][] = [
  ['the ten as they are built', built],
  ['the ten as they are planned', planned],
  ['the ten and a large gunship', gunship],
  ['one craft alone', built.slice(0, 1)],
  ['ten of the largest she takes', built.map(({ id }) => ({ id, m: box(limit.length, limit.span, limit.height) }))],
  ...chance,
];

describe('The gallery', () => {
  it('keeps every stand clear of every other, of the aisle and of the walls', () => {
    for (const [name, craft] of wings) {
      const { stands, aisle, aft } = arrange(craft);
      expect(stands.map((s) => s.id).sort(), name).toEqual(craft.map((c) => c.id).sort());
      stands.forEach((a, i) => {
        const [x0, x1, y0, y1] = floorOf(a);
        expect(x0, name).toBeGreaterThan(aft);
        expect(x1, name).toBeLessThan(parts.gallery.fore);
        expect(Math.max(-y0, y1), name).toBeLessThanOrEqual(hall.width / 2);
        if (a.side) expect(Math.min(Math.abs(y0), Math.abs(y1)), name).toBeGreaterThanOrEqual(aisle / 2 - 1e-6);
        for (const b of stands.slice(i + 1))
          expect(overlap(floorOf(a), floorOf(b)), `${name}: ${a.id} and ${b.id}`).toBe(false);
      });
    }
  });
  it('turns a craft on her stand without touching a neighbor', () => {
    for (const [, craft] of wings) {
      const { stands } = arrange(craft);
      for (const { id, m } of craft) {
        const stand = stands.find((s) => s.id === id)!;
        if (stand.turns) expect(stand.half[0]).toBeGreaterThanOrEqual(Math.hypot(m.length, m.span) / 2);
        else expect(stand.half[0]).toBeGreaterThanOrEqual(m.length / 2);
      }
    }
  });
  it('lets each craft out to the lift past all the others', () => {
    for (const [name, craft] of wings) {
      const { stands } = arrange(craft);
      for (const { id, m } of craft) {
        const own = stands.find((s) => s.id === id)!,
          path = ways(own, m);
        for (const other of stands) {
          if (other === own) continue;
          for (const [way, swept] of Object.entries(path) as [string, Box][])
            expect(overlap(swept, floorOf(other)), `${name}: ${id} ${way}s past ${other.id}`).toBe(false);
        }
        // Room for her wing tips all the way down the aisle.
        expect(m.span / 2 + clear, `${name}: ${id}`).toBeLessThanOrEqual(arrange(craft).aisle / 2 + 1e-6);
      }
    }
  });
  it('keeps the bench beside a stand free of every stand, every way and every wall', () => {
    for (const [name, craft] of wings) {
      const { stands } = arrange(craft);
      for (const { bench } of stands) {
        if (!bench) continue;
        const at: Box = [
          bench.x - bench.length / 2,
          bench.x + bench.length / 2,
          bench.y - bench.width / 2,
          bench.y + bench.width / 2,
        ];
        expect(Math.max(-at[2], at[3]), name).toBeLessThanOrEqual(hall.width / 2);
        for (const other of stands) expect(overlap(at, floorOf(other)), name).toBe(false);
      }
    }
  });
  it('has room for all ten, and a bench beside each of them', () => {
    // With the gunship at the head of the hall, one of the others may have to do without a bench.
    expect(arrange(gunship).length).toBeLessThanOrEqual(parts.gallery.length);
    for (const craft of [built, planned]) {
      const { stands, length } = arrange(craft);
      expect(length).toBeLessThanOrEqual(parts.gallery.length);
      expect(stands.every((s) => s.bench)).toBe(true);
    }
  });
  it('can lift a craft for a look at her belly without touching the roof', () => {
    for (const { m } of [...built, ...gunship]) {
      expect(raise(m)).toBeGreaterThan(5);
      expect(plinth + raise(m) + m.height).toBeLessThan(hall.height);
    }
  });
});

describe('Her doors', () => {
  it('pass every craft through the mouth, down the lift and along the lane', () => {
    for (const { id, m } of [...built, ...gunship, { id: 'limit', m: box(114, limit.span, limit.height) }]) {
      expect(fitsMouth(m), id).toBe(true);
      expect(fitsLift(m), id).toBe(true);
      expect(fitsLane(m), id).toBe(true);
    }
  });
  it('have a lift that lies clear of the gallery and of the throat', () => {
    expect(lift.x + lift.length / 2).toBeLessThan(parts.lift.fore);
    expect(lift.x - lift.length / 2).toBeGreaterThan(parts.lift.aft);
  });
  it('send the fighters through the tubes and the rest through the mouth', () => {
    expect(planned.map(({ m }) => fitsTube(m))).toEqual([...Array(4).fill(true), ...Array(6).fill(false)]);
  });
});

describe('The sum behind her size', () => {
  it('fits in the hull, for the craft as built and as planned', () => {
    for (const craft of [built, planned, gunship]) {
      const need = sizing(craft.map((c) => c.m));
      expect(need.hangar).toBeLessThanOrEqual(room.hangar);
      expect(need.quill).toBeLessThanOrEqual(room.quill);
      expect(need.magazine + need.fuel).toBeLessThanOrEqual(room.keel);
      expect(need.berths).toBeLessThanOrEqual(room.berths);
    }
  });
  it('sorts by size alone', () => {
    expect(bandOf(box(17, 16, 4.5))).toBe('small');
    expect(bandOf(box(39, 38, 12))).toBe('medium');
    expect(bandOf(box(100, 50, 20))).toBe('large');
  });
});
