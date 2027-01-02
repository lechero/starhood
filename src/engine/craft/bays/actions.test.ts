import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../../lib/astro/kepler';
import { craftBays } from '../../../lib/fitting/components/craft-bays';
import { craftModules } from '../../fitting/parts/craft-bays';
import { shipOrbit } from '../../ship-transit';
import { actionOf, arrives, lights, moveAt, roundAt, shine } from './actions';
import { bayFrame, roomOf } from './frame';
import { bayPose } from './poses';
import { bedBays, bedMetres } from './test-bed';
import { BAY_SECONDS, CEASE, FIRE } from './timeline';

const actions = craftBays.map((part) => [part.id, part, actionOf(part.id, part.size as 'XS' | 'S')] as const);

describe.each(actions)('what %s does', (id, part, action) => {
  const bay = bedBays.find((b) => b.size === part.size)!,
    room = roomOf(bay);

  it('is over before the clock of the bay is, and lets nothing go after the module turns back', () => {
    expect(action.seconds).toBeGreaterThan(1.5);
    expect(FIRE + action.seconds).toBeLessThanOrEqual(BAY_SECONDS);
    expect(FIRE + action.last).toBeLessThanOrEqual(CEASE);
    expect(action.still).toBeGreaterThan(0);
    expect(action.still).toBeLessThan(action.seconds);
  });

  it('keeps every round clear of the skin and of the open doors', () => {
    for (const r of action.rounds.filter((r) => r.body === 'own'))
      for (let t = r.start; t < arrives(r); t += 0.01) {
        const [x, y, z] = roundAt(r, t);
        expect(z, `${id} at ${t}`).toBeGreaterThan(0.12);
        // The leaves stand along the whole length of the bay, and reach as high as half of its width.
        if (Math.abs(x) < room.l / 2 && z < room.w / 2 + 0.1)
          expect(Math.abs(y), `${id} at ${t}`).toBeLessThan(room.w / 2 - 0.1);
      }
  });

  it('brings every round to where it is going, without a jump', () => {
    for (const r of action.rounds) {
      const end = roundAt(r, arrives(r));
      expect(Math.hypot(...end.map((v, i) => v - r.to[i]))).toBeLessThan(0.15 * Math.max(1, Math.hypot(...r.push)));
      expect(roundAt(r, r.start)).toEqual(r.from);
      let last = roundAt(r, r.start);
      for (let t = r.start; t <= arrives(r); t += 0.004) {
        const here = roundAt(r, t),
          // No faster than the whole way in a twentieth of its flight.
          most = Math.hypot(...r.to.map((v, i) => v - r.from[i])) * (r.body === 'none' ? 0.25 : 0.05);
        expect(Math.hypot(...here.map((v, i) => v - last[i]))).toBeLessThan(most + 0.05);
        last = here;
      }
    }
  });

  it('has no hard flash, and none that fills the picture', () => {
    const camera = new PerspectiveCamera(38, 1.6, 0.1, 1e5),
      [x, y, z, azimuth, polar, distance] = bayPose(bay, 20, true);
    shipOrbit(azimuth, polar, camera.quaternion);
    camera.position
      .set(0, 0, distance)
      .applyQuaternion(camera.quaternion)
      .add(new Vector3(x, y, z));
    const frame = bayFrame(bay, 20),
      grain = room.grain * 20;
    for (const glow of action.glows) {
      expect(glow.rise).toBeGreaterThanOrEqual(0.05);
      if (glow.kind !== 'glow') continue;
      const off = new Vector3(...glow.at).applyMatrix4(frame).distanceTo(camera.position),
        high = 2 * off * Math.tan((19 * Math.PI) / 180);
      // The bright middle of a light is a third of its size.
      expect((glow.size * grain) / 3 / high, `${id} at ${glow.start}`).toBeLessThan(0.3);
    }
  });

  it('shows its targets and its bay in one picture', () => {
    for (const aspect of [1.6, 0.56]) {
      const camera = new PerspectiveCamera(38, aspect, 0.1, 1e5),
        [x, y, z, azimuth, polar, distance] = bayPose(bay, 20, true);
      shipOrbit(azimuth, polar, camera.quaternion);
      camera.position
        .set(0, 0, distance * Math.max(1, 1.24 / aspect))
        .applyQuaternion(camera.quaternion)
        .add(new Vector3(x, y, z));
      camera.updateMatrixWorld();
      const frame = bayFrame(bay, 20);
      const seen = (at: Vec3) => new Vector3(...at).applyMatrix4(frame).project(camera);
      for (const at of [[0, 0, 0], [room.l / 2, 0, 0], ...action.targets.map((t) => t.at)] as Vec3[]) {
        const p = seen(at);
        expect(Math.abs(p.x), `${id} ${at} at ${aspect}`).toBeLessThan(0.97);
        expect(Math.abs(p.y), `${id} ${at} at ${aspect}`).toBeLessThan(0.97);
      }
    }
  });
});

describe('the eight actions', () => {
  it('each do something else', () => {
    const kind = Object.fromEntries(
      actions.map(([id, , a]) => [
        id,
        [
          a.rounds.filter((r) => r.body === 'own').length,
          a.rounds.filter((r) => r.body === 'hostile').length,
          a.beams.length,
          a.sweeps.length,
          a.rounds.some((r) => r.body === 'own' && r.cold > 0) ? 'cold' : '',
        ].join(),
      ]),
    );
    expect(kind).toEqual({
      'bay-rack': '2,0,0,0,cold',
      'bay-swarm': '24,0,0,0,',
      'bay-railpod': '0,0,0,0,',
      'bay-decoy': '0,3,0,0,',
      'bay-recon': '0,0,0,1,',
      'bay-rotary': '6,0,0,0,cold',
      'bay-torpedo': '1,0,0,0,cold',
      'bay-lance': '0,0,1,0,',
    });
  });

  it('empty every seat that a module has, and no seat twice', () => {
    for (const [id, part, action] of actions) {
      const seats = craftModules[id].load?.seats(part.length).length ?? 0,
        used = action.rounds.flatMap((r) => (r.seat === undefined ? [] : [r.seat]));
      expect(new Set(used).size, id).toBe(used.length);
      expect(used.length, id).toBe(seats);
    }
  });

  it('let go of as many rounds as the catalog says', () => {
    for (const [id, part, action] of actions)
      if (part.effect.kind === 'launcher')
        expect(action.rounds.filter((r) => r.body === 'own').length, id).toBe(part.effect.holds);
  });

  it('light a cold round only when it is well clear of the doors', () => {
    for (const [id, , action] of actions)
      for (const r of action.rounds.filter((r) => r.cold)) expect(roundAt(r, lights(r))[2], id).toBeGreaterThan(1.4);
  });

  it('bring the moving pieces back to where they started', () => {
    for (const [id] of actions) {
      const turned = moveAt(id, 4.5);
      expect(Math.abs(Math.sin(turned / 2)), id).toBeLessThan(0.001);
      expect(Math.abs(moveAt(id, -1)), id).toBe(0);
    }
  });

  it('fire every lane of a wide bay, each from its own place', () => {
    const two = actionOf('bay-rack', 'XS', [-0.6, 0.6]);
    expect(two.rounds.map((r) => Math.sign(r.from[1]))).toEqual([-1, -1, 1, 1]);
    expect(two.rounds.map((r) => r.lane)).toEqual([0, 0, 1, 1]);
    // Two torpedoes side by side go for one ship, and she goes up once.
    const pair = actionOf('bay-torpedo', 'S', [-1.2, 1.2]);
    expect(pair.rounds.filter((r) => r.body === 'own')).toHaveLength(2);
    expect(pair.targets).toHaveLength(1);
    expect(pair.glows.filter((g) => g.kind === 'glow' && g.size > 40)).toHaveLength(1);
  });

  it('let a light rise and fall', () => {
    const light = { start: 1, rise: 0.1, hold: 0.2, fall: 0.5 };
    expect([0.9, 1.05, 1.2, 1.7, 1.9].map((t) => +shine(light, t).toFixed(2))).toEqual([0, 0.5, 1, 0.09, 0]);
  });

  it('are measured for bays of the right size', () => {
    expect(roomOf(bedBays[0]).grain * bedMetres).toBeCloseTo(1);
  });
});
