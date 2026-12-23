import { expect, it } from 'vitest';
import { coverView, jungFighter, seiiki } from './canon-craft';
import { craft, fighters } from './capitals';
import { isArmed } from './fleet-arsenal';
import { jungFighterGeometry, jungFrame } from './jung-fighter';
import { seiikiFloor, seiikiFrame, seiikiGeometry, seiikiLines, seiikiPlan } from './seiiki';
import { rms, slice } from './station-slice';

const { unit, origin, waterline } = jungFrame;
const x = (s: number) => (origin - s) * unit;

it('keeps the Jung fighter body on the measured stations', () => {
  const mesh = jungFighterGeometry(true);
  const off: number[][] = [[], [], []];
  // Skip the muzzle, where a pixel of line work decides the reading.
  jungFighter.stations.slice(1).forEach((station, i) => {
    const [half, crown, keel] = slice(mesh, x((i + 1) * 25 + 0.7));
    [half / unit, crown / unit + waterline, keel / unit + waterline].forEach((v, k) => off[k].push(v - station[k]));
  });
  // Thousandths, so 10 is one percent of the length.
  const [half, crown, keel] = off.map(rms);
  expect(half).toBeLessThan(10);
  expect(crown).toBeLessThan(10);
  expect(keel).toBeLessThan(10);
  mesh.dispose();
});

it('gives the Jung fighter the drawn wings, canards and fins', () => {
  const mesh = jungFighterGeometry();
  const { wing, kink, canard, fin } = jungFighter;
  for (const a of Object.values(mesh.attributes)) expect(a.array.every(Number.isFinite)).toBe(true);
  mesh.computeBoundingBox();
  const { min, max } = mesh.boundingBox!;
  // Muzzle to fin tips is the whole measured length.
  expect((max.x - min.x) / unit).toBeCloseTo(1000, 0);
  expect(max.y + min.y).toBeCloseTo(0, 3);
  expect(max.y / unit).toBeCloseTo(wing[3][1], 0);
  expect(max.z / unit + waterline).toBeCloseTo(fin[3][2], 0);
  // The canards are the widest thing ahead of the cockpit.
  expect(slice(mesh, x(220))[0] / unit).toBeCloseTo(canard[2][1], 0);
  const p = mesh.attributes.position;
  const points = Array.from({ length: p.count }, (_, i) => [p.getY(i) / unit, p.getZ(i) / unit + waterline]);
  // Only the wing reaches out to the break. It droops there from its root,
  // then rises to the tip.
  const low = Math.max(...points.filter(([y]) => Math.abs(y - kink[0]) < 5).map(([, z]) => z));
  expect(Number.isFinite(low)).toBe(true);
  expect(low).toBeLessThan(wing[0][2] - 10);
  expect(low).toBeLessThan(wing[2][2] - 10);
  // The fins lean outboard: their tips stand clear of their roots.
  const tips = points.filter(([y, z]) => y > 0 && z > 200).map(([y]) => y);
  expect(tips.length).toBeGreaterThan(0);
  expect(Math.min(...tips)).toBeGreaterThan(fin[0][1] + 10);
  expect(mesh.index!.count / 3).toBeLessThan(16000);
  mesh.dispose();
});

it('sizes the Jung fighter for one pilot', () => {
  const { metres, scale, stations, canopy } = jungFighter;
  expect(scale).toBe('inferred');
  expect(stations).toHaveLength(38);
  const width = (2 * canopy.half * metres) / 1000,
    length = ((canopy.aft - canopy.fore) * metres) / 1000;
  expect(width).toBeGreaterThan(0.9);
  expect(width).toBeLessThan(1.2);
  expect(length).toBeGreaterThan(2.5);
  expect(length).toBeLessThan(3.5);
  expect(fighters.find((c) => c.hull === 'jung')!.span).toBe(metres);
});

it('sizes the Seiiki from the floor area the author gives', () => {
  const { metres, scale, squareFeet } = seiiki;
  expect(scale).toBe('inferred');
  // Main deck and suite, within a twentieth of his figure.
  expect(Math.abs((seiikiFloor() * 10.7639) / squareFeet - 1)).toBeLessThan(0.05);
  // His cargo bay is a two-car garage, and the suite above it stands in the hull.
  const { cabin, door } = seiikiPlan,
    { crown, keel } = seiikiLines;
  const bay = (cabin.bay * metres) / 1000;
  expect(bay).toBeGreaterThan(5.5);
  expect(bay).toBeLessThan(7.5);
  const depth = ((crown(cabin.aft - cabin.bay / 2) + keel(cabin.aft - cabin.bay / 2)) * metres) / 1000;
  expect(depth).toBeGreaterThan(5.2);
  const doorway = ((door.high - door.low) * crown(door.fore) * metres) / 1000;
  expect(doorway).toBeGreaterThan(2);
  expect(doorway).toBeLessThan(2.8);
  const entry = craft.find((c) => c.hull === 'seiiki')!;
  expect(entry.span).toBe(metres);
  expect(isArmed(entry.hull)).toBe(false);
  expect(fighters).not.toContain(entry);
});

it('keeps the Seiiki to the proportions read from her cover', () => {
  const view = coverView(seiiki);
  // Seen from off the port bow and from above.
  expect(view.azimuth).toBeGreaterThan(0.35);
  expect(view.azimuth).toBeLessThan(0.6);
  expect(view.elevation).toBeGreaterThan(0.25);
  expect(view.elevation).toBeLessThan(0.45);
  const { deck, door, hatch, dorsal } = seiikiPlan,
    { crown, edge } = seiikiLines;
  const length = deck[1] - deck[0],
    along = (s: number) => (s - deck[0]) / length;
  // One painting with perspective: breadth and heights hold to a fifth.
  const near = (ours: number, read: number) => expect(Math.abs(ours / read - 1)).toBeLessThan(0.2);
  near((2 * edge(deck[1] - 20)) / length, view.beam);
  near(crown(deck[1] - 20) / length, view.side);
  near(((door.high - door.low) * crown(door.fore)) / length, view.door);
  // Where things stand along the deck holds to a twentieth of its length.
  expect(along((door.fore + door.aft) / 2)).toBeCloseTo(view.doorway, 1);
  expect(Math.abs(along(hatch.s) - view.hatch[0])).toBeLessThan(0.05);
  expect(Math.abs((edge(hatch.s) - hatch.y) / (2 * edge(hatch.s)) - view.hatch[1])).toBeLessThan(0.05);
  dorsal.forEach((s, i) => expect(Math.abs(along(s) - view.dorsal[i])).toBeLessThan(0.05));
});

it('builds the Seiiki with her roof pod and a drum on each wing', () => {
  const mesh = seiikiGeometry();
  const { unit, origin } = seiikiFrame,
    { hull, deck, dorsal, pod } = seiikiPlan,
    { chine, crown } = seiikiLines;
  for (const a of Object.values(mesh.attributes)) expect(a.array.every(Number.isFinite)).toBe(true);
  mesh.computeBoundingBox();
  const { min, max } = mesh.boundingBox!;
  // Nose to the ends of the drums is the whole length.
  expect(max.x - min.x).toBeCloseTo(seiiki.metres, 1);
  expect(max.y + min.y).toBeCloseTo(0, 3);
  const at = (s: number) => (origin - s) * unit;
  const [half, top, keel] = slice(mesh, at((dorsal[0] + dorsal[1]) / 2));
  // The pod stands well clear of the roof. Abeam of it there is only hull,
  // under the few centimetres of its livery.
  expect(top / unit).toBeGreaterThan(crown(450) + 55);
  expect(Math.abs(half / unit - chine((dorsal[0] + dorsal[1]) / 2))).toBeLessThan(4);
  expect(keel).toBeLessThan(0);
  // The drums ride abaft the deck, outboard of the hull and below the chine.
  expect(pod.s).toBeGreaterThan(deck[1]);
  expect(max.y / unit).toBeGreaterThan(pod.y + pod.radius * 0.5);
  expect(max.y / unit).toBeGreaterThan(chine(hull) * 1.8);
  const [reach, , low] = slice(mesh, at(pod.s));
  expect(reach / unit).toBeGreaterThan(pod.y);
  expect(low / unit).toBeLessThan(pod.z - pod.radius * 0.8);
  expect(mesh.index!.count / 3).toBeLessThan(6000);
  mesh.dispose();
});
