import { Mesh, Texture, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { rockForm } from '~/lib/uncharted/rock-form';
import { regions, rockOf, rocksIn } from '~/lib/uncharted/rocks';
import { makeScouts, scoutRounds, SCOUTS } from './scouts';
import { TOWER } from './rock-works';

const rocks = (Object.keys(regions) as (keyof typeof regions)[]).flatMap((region) => rocksIn({ seed: 7 }, region)).map((id) => rockOf(id)!);

describe('the scout drones', () => {
  it('keep off the ground, the tower of a rig and each other, round every rock', () => {
    expect(rocks.length).toBeGreaterThan(10);
    for (const rock of rocks) {
      const form = rockForm(rock), at = scoutRounds(form);
      for (let t = 0; t < 52; t += 0.5) {
        const all = Array.from({ length: SCOUTS }, (_, i) => at(i, t));
        all.forEach((p, i) => {
          const height = p.length() - Math.hypot(...form.at(p.x, p.y, p.z));
          expect(height, rock.id).toBeGreaterThan(4);
          // Near enough to see what she scans.
          expect(height, rock.id).toBeLessThan((rock.pair ? 0.72 : 0.6) * p.length());
          if (p.z > form.top && p.z < form.top + TOWER + 8) expect(Math.hypot(p.x, p.y), rock.id).toBeGreaterThan(14);
          for (const q of all.slice(i + 1)) expect(p.distanceTo(q), rock.id).toBeGreaterThan(6);
        });
      }
    }
  });
  it('come out from the ship, and scan once they are there', () => {
    const form = rockForm(rocks[0]), from = new Vector3(0, -1, 0), scouts = makeScouts(form, new Texture()), at = scoutRounds(form);
    expect(scouts.root.children).toHaveLength(SCOUTS);
    scouts.fly(0, from, false);
    expect(scouts.first.distanceTo(at(0, 0))).toBeCloseTo(260, 3);
    expect(scouts.scan.scouting.value).toBe(0);
    const fans = () => scouts.root.children.map((s) => s.children.find((o) => o instanceof Mesh && o.geometry.attributes.color.count === 14)!.visible);
    expect(fans()).toEqual([false, false, false]);
    scouts.fly(20, from, false);
    expect(scouts.first.distanceTo(at(0, 20))).toBeCloseTo(0, 5);
    expect(scouts.scan.scouting.value).toBe(1);
    expect(fans()).toEqual([true, true, true]);
    // Belly to the rock, and the scan line runs across the way she goes.
    scouts.scan.scoutAt.value.forEach((p, i) => expect(Math.abs(p.dot(scouts.scan.scoutWay.value[i]))).toBeLessThan(1e-3 * p.length()));
    scouts.dispose();
  });
  it('hold still, already at work, for whoever wants no movement', () => {
    const form = rockForm(rocks[0]), scouts = makeScouts(form, new Texture()), from = new Vector3(0, -1, 0);
    scouts.fly(0, from, true);
    const at = scouts.first.clone();
    scouts.fly(30, from, true);
    expect(scouts.first).toEqual(at);
    expect(scouts.scan.scouting.value).toBe(1);
  });
});
