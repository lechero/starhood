import { expect, it } from 'vitest';
import { apronX, launchTubes, lift } from './airframes';
import { aftSection, drawn, fitted, fixtures, outline, placed, spec, stationX, units } from './canon';
import { cells, defenses, domes, tubes, turrets } from './fittings';
import { metresPerUnit, section, stations } from './profile';
import { driveOffsets, halfBeam } from './shell';

// Hull minus drawing at every traced station the table reaches, in metres:
// half beam, crown and keel, with the RMS of each column.
function deviation(table = stations) {
  const rows = outline.stations.flatMap(([fromBow, ...line]) => {
    const x = stationX(fromBow);
    if (x < table[0][0]) return [];
    const { w, top, bottom } = section(x, table);
    return [[w, top, bottom].map((v, i) => (v - units(line[i])) * metresPerUnit)];
  });
  return { rows, rms: [0, 1, 2].map((i) => Math.hypot(...rows.map((r) => r[i])) / Math.sqrt(rows.length)) };
}

it('reads drawn metres into the keel frame at the published fixture targets', () => {
  expect(stationX(0)).toBe(118);
  expect(stationX(drawn.length)).toBeCloseTo(-118, 9);
  const [dome] = fixtures.domes,
    rail = fixtures.miniRails[7];
  expect(placed(dome).x).toBeCloseTo(-48.73, 1);
  expect(placed(dome).y).toBeCloseTo(10.27, 1);
  expect(placed(fixtures.apron)).toEqual({ x: expect.closeTo(33.04, 1), y: 0 });
  expect(placed(rail).x).toBeCloseTo(-114.5, 1);
  expect(placed(rail).y).toBeCloseTo(2.55, 1);
  expect(fixtures.miniRails).toHaveLength(spec.miniRailGuns / 2);
});

it('preserves the published tube directions and original quad launcher', () => {
  expect(tubes.filter((t) => t.aft)).toHaveLength(spec.torpedoTubesAft);
  expect(tubes.filter((t) => !t.aft)).toHaveLength(spec.torpedoTubesForward);
  expect(cells.filter((c) => c.bank === 0)).toHaveLength(4 * spec.quadMissileLaunchers);
});

it('keeps the fitted stations on the traced mould line at the spec length and beam', () => {
  const { rows, rms } = deviation(fitted.stations);
  expect(rows).toHaveLength(outline.stations.length);
  expect(rms[0]).toBeLessThan(1.5);
  expect(rms[1]).toBeLessThan(1);
  expect(rms[2]).toBeLessThan(1);
  expect(Math.max(...rows.flat().map(Math.abs))).toBeLessThan(7);
  const table = fitted.stations;
  expect((table.at(-1)![0] - table[0][0]) * metresPerUnit).toBeCloseTo(spec.length, 6);
  expect(2 * Math.max(...table.map((s) => s[1])) * metresPerUnit).toBeCloseTo(spec.beam, 0);
});

// Before the rebuild the hull was 19 m RMS off in half beam, 27 m in crown
// and 15 m in keel.
it('follows the drawn mould line within 3 m RMS in half beam, crown and keel', () => {
  for (const off of deviation().rms) expect(off).toBeLessThan(3);
});

// Before the rebuild the section was up to 62 m too wide a side near the
// crown and 42 m too narrow near the keel.
it('rounds the aft body like the drawn section, within 8 m at every height', () => {
  const x = stationX(aftSection.fromBow);
  for (const [height, width] of aftSection.widths)
    expect(Math.abs(halfBeam(x, units(height)) - units(width)) * metresPerUnit, height + ' m').toBeLessThan(8);
});

// Before the rebuild all twenty were off, the domes by 90 and 108 m, and
// there were two fighter elevators a side where the drawing has one.
it('puts every fixture the drawing locates within 3 m of its place', () => {
  type Point = { x: number; y: number };
  const starboard = (list: Point[]) => list.filter((p) => p.y > 0).sort((a, b) => b.x - a.x);
  const centre = (list: Point[]) => ({
    x: list.reduce((sum, p) => sum + p.x, 0) / list.length,
    y: list.reduce((sum, p) => sum + p.y, 0) / list.length,
  });
  // Bow first on the starboard side, as the drawing lists them.
  const pairs: [string, Point[], Parameters<typeof placed>[0][]][] = [
    ['dome', starboard(domes), fixtures.domes],
    ['quad rail', starboard(turrets), fixtures.quadRails],
    ['mini rail', starboard(defenses), fixtures.miniRails],
    ['apron', [{ x: apronX, y: 0 }], [fixtures.apron]],
    ['recovery lift', [lift], [fixtures.elevators]],
    ['missile doors', [centre(cells.filter((cell) => cell.bank === 0))], [fixtures.missileDoors]],
    ['launch tubes', [centre(launchTubes)], [fixtures.launchTubes]],
  ];
  const off = pairs.flatMap(([name, built, drawing]) => [
    ...(built.length === drawing.length ? [] : [`${name}: ${built.length} a side, ${drawing.length} drawn`]),
    ...built.flatMap((p, i) => {
      const target = placed(drawing[Math.min(i, drawing.length - 1)]);
      const miss = Math.hypot(p.x - target.x, p.y - target.y) * metresPerUnit;
      return miss > 3 ? [`${name} ${i + 1}: ${miss.toFixed(0)} m`] : [];
    }),
  ]);
  // The drives are located across the stern only.
  const ports = driveOffsets.filter((y) => y > 0);
  for (const [i, port] of fixtures.thrustPorts.entries()) {
    const miss = Math.abs(ports[i] - placed(port).y) * metresPerUnit;
    if (miss > 3) off.push(`thrust port ${i + 1}: ${miss.toFixed(0)} m`);
  }
  expect(off).toEqual([]);
});
