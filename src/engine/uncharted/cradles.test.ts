import { Group } from 'three';
import { describe, expect, it } from 'vitest';
import { lengthM } from '../aurora/airframes';
import { magpieCradles, magpieMetresPerUnit } from '../classes/magpie';
import { classHull } from '../classes/index';
import { displayDesign, registry } from '../../lib/flight/registry';
import { legSeconds } from '../../lib/flight/ship-freight';
import { craftKinds, magpie, wren } from '../../lib/uncharted/ship';
import { lines } from '../../lib/uncharted/upgrades';
import {
  cradleCount,
  cradleIssue,
  cradleMetres,
  cradlePaths,
  fitsCradle,
  launch,
  longCradleMetres,
  onCradlePath,
  windfallCradles,
  onCradleFlight,
  runOut,
} from './cradles';
import { dressLine, windfallDress } from './windfall-dress';
import { dressLines, type Dress } from './windfall-look';
import { makeWren, wrenCard, wrenLoads, wrenOnPath } from './wren';

const paint = parseInt(registry.Magpie.paint.slice(1), 16);
const units = (m: number) => m / magpieMetresPerUnit;

describe('what a cradle takes', () => {
  it('holds one craft of any kind up to 25 m, and says why a longer one stays out', () => {
    expect(cradleMetres).toBe(25);
    expect(cradleMetres).toBe(magpie.cradleMetres);
    for (const kind of Object.values(craftKinds)) {
      expect(fitsCradle(kind.metres), kind.name).toBe(true);
      expect(cradleIssue(kind.name, kind.metres), kind.name).toBe('');
    }
    expect(cradleIssue('Wren', 25)).toBe('');
    expect(cradleIssue('Petrel', lengthM.petrel)).toBe('A Petrel is 42 m. A cradle takes 25 m.');
    expect(cradleIssue('Eagle', 26)).toBe('An Eagle is 26 m. A cradle takes 25 m.');
    expect(fitsCradle(lengthM.petrel)).toBe(false);
  });

  it('takes a 45 m craft in the long cradle of the last tier', () => {
    expect(lines.cradles.word).toContain(`${longCradleMetres} m`);
    expect(fitsCradle(lengthM.petrel, longCradleMetres)).toBe(true);
    expect(cradleIssue('Petrel', lengthM.petrel, longCradleMetres)).toBe('');
    expect(cradleIssue('Cutter', 150, longCradleMetres)).toBe('A Cutter is 150 m. The long cradle takes 45 m.');
  });

  it('has as many cradles at each tier as the yard sells', () => {
    expect([...cradleCount]).toEqual(lines.cradles.steps);
    expect(windfallCradles).toHaveLength(Math.max(...cradleCount));
    expect(windfallCradles.slice(0, 2)).toEqual(magpieCradles);
    // Port then starboard, and the new pair ahead of the first at the same depth.
    for (const [i, [x, y, z]] of windfallCradles.entries()) {
      expect(Math.sign(y)).toBe(i % 2 ? -1 : 1);
      expect(z).toBe(magpieCradles[0][2]);
      expect(x).toBe(magpieCradles[0][0] + (i < 2 ? 0 : 45));
    }
    // The two to port lie close enough to make one frame of 45 m and more.
    expect(units(longCradleMetres)).toBeLessThan(windfallCradles[2][0] - windfallCradles[0][0] + units(wren.metres));
  });
});

describe('the way out of a cradle and back', () => {
  it('sinks clear, drops 30 m and turns away from the ship', () => {
    expect(cradlePaths).toHaveLength(4);
    for (const [i, path] of cradlePaths.entries()) {
      const [x, y, z] = windfallCradles[i],
        side = Math.sign(y);
      expect(path.berth).toEqual({ at: [x, y, z], heading: 0 });
      expect(path.clear.at).toEqual([x, y, z - units(launch.clear)]);
      expect(path.drop.at[2]).toBeCloseTo(z - units(30), 9);
      expect(path.drop.at.slice(0, 2)).toEqual([x, y]);
      expect(path.drop.heading).toBe(0);
      // Outboard on her own side, bow turned a quarter away from the ship's.
      expect(path.away.at[1] * side).toBeGreaterThan(y * side + units(30));
      expect(path.away.at[2]).toBe(path.drop.at[2]);
      expect(path.away.heading).toBeCloseTo((side * Math.PI) / 2, 9);
    }
  });

  it('places a craft for any progress, and a recovery is a launch read backwards', () => {
    for (let i = 0; i < 4; i++) {
      expect(onCradlePath(i, 'launch', 0)).toEqual(cradlePaths[i].berth);
      expect(onCradlePath(i, 'launch', 1)).toEqual(cradlePaths[i].away);
      expect(onCradlePath(i, 'recovery', 0)).toEqual(cradlePaths[i].away);
      expect(onCradlePath(i, 'recovery', 1)).toEqual(cradlePaths[i].berth);
      expect(onCradlePath(i, 'launch', -3)).toEqual(cradlePaths[i].berth);
      expect(onCradlePath(i, 'launch', 7)).toEqual(cradlePaths[i].away);
      let last = onCradlePath(i, 'launch', 0);
      for (let t = 0.02; t <= 1.0001; t += 0.02) {
        const here = onCradlePath(i, 'launch', t),
          back = onCradlePath(i, 'recovery', 1 - t);
        for (let k = 0; k < 3; k++) expect(back.at[k]).toBeCloseTo(here.at[k], 9);
        expect(back.heading).toBeCloseTo(here.heading, 9);
        // She never climbs back toward the ship on the way out, and never jumps.
        expect(here.at[2]).toBeLessThanOrEqual(last.at[2] + 1e-9);
        expect(Math.hypot(...here.at.map((v, k) => v - last.at[k]))).toBeLessThan(units(4));
        last = here;
      }
    }
    expect(() => onCradlePath(4, 'launch', 0)).toThrow();
  });

  it('shows a whole flight: the path at the cradle, then a run out abeam, and home is the same read backwards', () => {
    for (const [i, path] of cradlePaths.entries()) {
      expect(onCradleFlight(i, 'launch', 0)).toEqual(path.berth);
      expect(onCradleFlight(i, 'recovery', 1)).toEqual(path.berth);
      const far = onCradleFlight(i, 'launch', 1),
        side = Math.sign(path.away.heading);
      // Out on her own side, at the height she dropped to, bow outboard.
      expect((far.at[1] - path.away.at[1]) * side * magpieMetresPerUnit).toBeCloseTo(runOut, 6);
      expect([far.at[0], far.at[2], far.heading]).toEqual([path.away.at[0], path.away.at[2], path.away.heading]);
      expect(onCradleFlight(i, 'recovery', 0)).toEqual(far);
      // She never jumps: no step of a hundredth of the flight is longer than a twentieth of the whole way.
      let last = path.berth.at;
      for (let k = 1; k <= 100; k++) {
        const { at } = onCradleFlight(i, 'launch', k / 100);
        expect(Math.hypot(at[0] - last[0], at[1] - last[1], at[2] - last[2]) * magpieMetresPerUnit).toBeLessThan((runOut + 80) / 20);
        const home = onCradleFlight(i, 'recovery', 1 - k / 100);
        for (const axis of [0, 1, 2]) expect(home.at[axis]).toBeCloseTo(at[axis], 9);
        last = at;
      }
    }
  });

  it('keeps the craft clear of the ship all the way, whatever the yards have added', () => {
    const full = Object.fromEntries(dressLines.map((line) => [line, 4])) as Dress;
    const hull = classHull(displayDesign('Magpie', registry.Magpie.hold), paint, 'display', 8).vertices,
      dress = windfallDress(full, paint)!.attributes.position.array,
      // The widest bells she can hang, and the boxes round the coldest.
      bells = (['hotfoot', 'hush', 'torch', 'bonfire'] as const).map((id) => dressLine('drive', 3, paint, id).attributes.position.array);
    // A Wren with any load, as a box about her middle: half her length, her width and her height.
    const boat = makeWren();
    let [long, wide, high] = [0, 0, 0];
    for (const load of wrenLoads) {
      boat.load(load);
      boat.root.updateMatrixWorld(true);
      boat.root.traverse((part) => {
        const at = (part as { geometry?: { attributes: { position: { count: number; getX(i: number): number; getY(i: number): number; getZ(i: number): number } } } }).geometry?.attributes.position;
        if (!at || !part.visible) return;
        for (let i = 0; i < at.count; i++) {
          long = Math.max(long, Math.abs(at.getX(i)));
          wide = Math.max(wide, Math.abs(at.getY(i)));
          high = Math.max(high, Math.abs(at.getZ(i)));
        }
      });
    }
    boat.dispose();
    expect(long).toBeCloseTo(wren.metres / 2, 1);
    const box = [units(long), units(wide), units(high)].map((v) => v - 0.25);
    for (let cradle = 0; cradle < 4; cradle++)
      for (let t = 0; t <= 1.0001; t += 0.05) {
        const { at, heading } = onCradlePath(cradle, 'launch', t),
          [cos, sin] = [Math.cos(heading), Math.sin(heading)];
        for (const points of [hull, dress, ...bells])
          for (let i = 0; i < points.length; i += 3) {
            const dz = points[i + 2] - at[2];
            if (Math.abs(dz) >= box[2]) continue;
            const dx = points[i] - at[0],
              dy = points[i + 1] - at[1];
            const inside = Math.abs(dx * cos + dy * sin) < box[0] && Math.abs(dy * cos - dx * sin) < box[1];
            if (inside) throw new Error(`Cradle ${cradle} at ${t.toFixed(2)}: the ship is in her way at ${[points[i], points[i + 1], points[i + 2]].map((v) => v.toFixed(1))}`);
          }
      }
  });
});

describe('a Wren on her way', () => {
  it('is put on the path in the ship’s own frame', () => {
    const root = new Group();
    const start = wrenOnPath(root, 0, 'launch', 0);
    expect(start.at).toEqual(magpieCradles[0]);
    expect(root.position.toArray()).toEqual(magpieCradles[0]);
    expect(root.scale.x).toBeCloseTo(1 / magpieMetresPerUnit, 12);
    expect(root.rotation.z).toBe(0);
    wrenOnPath(root, 1, 'launch', 1);
    // 30 m under the starboard cradle, out to starboard, bow to starboard.
    expect(root.position.z).toBeCloseTo(magpieCradles[1][2] - units(30), 9);
    expect(root.position.y).toBeLessThan(magpieCradles[1][1] - units(30));
    expect(root.rotation.z).toBeCloseTo(-Math.PI / 2, 9);
    const half = wrenOnPath(root, 1, 'recovery', 0.5);
    expect(half.at[2]).toBeLessThan(magpieCradles[1][2]);
    expect(root.position.toArray()).toEqual(half.at);
  });

  it('has her card: what she carries, how long a leg takes and what a second one costs', () => {
    expect(wrenCard.name).toBe('Wren');
    expect(wrenCard.metres).toBe(19);
    expect(wrenCard.price).toBe(1_400);
    expect(wrenCard.price).toBe(craftKinds.wren.price);
    expect(wrenCard.legSeconds).toBe(legSeconds);
    expect(wrenCard.runHours).toBe(wren.runHours);
    expect(Object.keys(wrenCard.carries)).toEqual([...wrenLoads]);
    expect(wrenCard.carries.two).toBe('2 pods');
    expect(wrenCard.carries.cabin).toContain('4 passengers');
    expect(fitsCradle(wrenCard.metres)).toBe(true);
  });
});
