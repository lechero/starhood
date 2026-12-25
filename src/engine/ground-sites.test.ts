import { describe, expect, it } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import { spinAxis } from '../lib/astro/frames';
import type { Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';
import { climb, covers, dayOf, groundSites, passes, siteFix, sitesOn } from './ground-sites';
import { park, patrol, trialDay } from './battle-trials';
import { rangeTo, ratedG } from './vessel-battle';

const size = (v: Vec3) => Math.hypot(...v);
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const globe = { id: 'test', radiusKm: 6371, rotationHours: 24 };
const mu = 398_600.4418;

describe('radars on the ground', () => {
  it('goes round with the ground at 0.465 km/s on the equator', () => {
    const site = { id: 'x', name: 'X', world: 'test', at: [0, 0] as [number, number] };
    const now = siteFix(site, globe, J2000);
    expect(size(now.at)).toBeCloseTo(6371, 6);
    expect(size(now.velocity)).toBeCloseTo(0.4633, 3);
    const later = siteFix(site, globe, J2000 + 60 / 86_400);
    later.at.forEach((x, i) => expect(x - now.at[i]).toBeCloseTo(60 * now.velocity[i], 0));
    // A day later it is back.
    siteFix(site, globe, J2000 + 1).at.forEach((x, i) => expect(x).toBeCloseTo(now.at[i], 3));
  });

  it('sees an equatorial contact for as long as a separate calculation says', () => {
    // Both go round the same axis, so the angle between them is enough: she
    // stands 10° above the horizon while it is under this.
    const radius = 13_698;
    const rise = (10 * Math.PI) / 180;
    const half = Math.acos((6371 / radius) * Math.cos(rise)) - rise;
    const rate = Math.sqrt(mu / radius ** 3) - (2 * Math.PI) / 86_400;
    const seconds = (2 * half) / rate;
    const every = (2 * Math.PI) / rate;
    const site = { id: 'x', name: 'X', world: 'test', at: [0, 0] as [number, number] };
    // The equator of a globe with no tilt given lies across its own spin axis.
    const a = siteFix(site, globe, J2000);
    const x = a.at.map((n) => n / size(a.at)) as Vec3;
    const y = a.velocity.map((n) => n / size(a.velocity)) as Vec3;
    const orbit = Math.sqrt(mu / radius ** 3);
    const where = (t: number) => x.map((n, i) => radius * (n * Math.cos(orbit * t + 2) + y[i] * Math.sin(orbit * t + 2))) as Vec3;
    const found = passes(site, globe, (t) => dayOf(J2000, t), where, 0, 4 * 86_400).filter((w) => w.clear);
    const whole = found.slice(1, -1);
    expect(whole.length).toBeGreaterThan(8);
    for (const pass of whole) expect(pass.to - pass.from).toBeCloseTo(seconds, -1);
    for (let i = 1; i < whole.length; i++) expect(whole[i].from - whole[i - 1].from).toBeCloseTo(every, -1);
    // The figures on the board: an hour and a half, every five and a half.
    expect(seconds / 3600).toBeCloseTo(1.6, 1);
    expect(every / 3600).toBeCloseTo(5.43, 1);
  });

  it('keeps every marker on its own coast, whatever the clock rate', () => {
    // Seen from the turning globe, a site must not move at all.
    for (const site of groundSites.filter((s) => s.world === 'earth')) {
      const axis = spinAxis(undefined, 23.9345) as Vec3;
      const x = cross(axis, Math.abs(axis[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]);
      const y = cross(axis, x);
      const place = (jd: number) => {
        const { at, velocity } = siteFix(site, { ...globe, id: 'earth', rotationHours: 23.9345 }, jd);
        return { height: dot(at, axis), speed: size(velocity), angle: Math.atan2(dot(at, y), dot(at, x)) };
      };
      const first = place(trialDay);
      for (const days of [1 / 86_400, 0.3, 7.77, 400]) {
        const next = place(trialDay + days);
        expect(next.height).toBeCloseTo(first.height, 6);
        expect(next.speed).toBeCloseTo(first.speed, 9);
        // It has turned by the hours that have gone, and by nothing else.
        const turned = (2 * Math.PI * days * 24) / 23.9345;
        const off = (next.angle - first.angle - turned) / (2 * Math.PI);
        expect(Math.abs(off - Math.round(off))).toBeLessThan(1e-6);
      }
    }
  });

  it('watches the worlds that have people on them', () => {
    expect(sitesOn('earth').map((s) => s.name)).toEqual(['Kourou', 'Malindi', 'Kwajalein']);
    expect(sitesOn('moon')).toHaveLength(1);
    expect(sitesOn('mars')).toHaveLength(2);
    expect(sitesOn('neptune')).toEqual([]);
    expect(sitesOn(undefined)).toEqual([]);
  });
});

describe('ground sites in a battle', () => {
  function overhead(name: string) {
    const { game } = patrol();
    game.assemble();
    game.engage('Inbound', 2);
    const [rook] = game.hostiles;
    game.units = [game.flag, rook];
    rook.mind = undefined;
    rook.docked = 0;
    rook.posture = 'silent';
    game.advance(1);
    game.commit();
    const watch = game.tracks.ground.find((g) => g.id === name)!;
    return { game, rook, watch };
  }

  it('gives a raider that crosses the cone a radar track, and drops her as she leaves it', () => {
    const { game, rook, watch } = overhead('Malindi');
    const from = subtract(watch.position, game.flag.position);
    // Straight above the site, 20,000 km up.
    park(game, rook, from.map((x, i) => x + watch.up[i] * 20e6) as Vec3);
    game.tracks.observe(game.units, 1, ratedG);
    const track = game.tracks.of(rook)!;
    expect(track.source).toBe('Radar');
    expect(track.sites).toContain('Malindi');
    // Below its horizon it has nothing.
    const side = Math.abs(watch.up[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const k = dot(side as Vec3, watch.up);
    const flat = side.map((x, i) => x - k * watch.up[i]) as Vec3;
    const at = from.map((x, i) => x + (flat[i] / size(flat)) * 20e6 + watch.up[i] * 1e6) as Vec3;
    park(game, rook, at);
    game.tracks.observe(game.units, 1, ratedG);
    expect(game.tracks.of(rook)!.sites).not.toContain('Malindi');
  });

  it('fires from a site with a battery, with the speed the ground has', () => {
    const { game, rook, watch } = overhead('Kourou');
    const from = subtract(watch.position, game.flag.position);
    park(game, rook, from.map((x, i) => x + watch.up[i] * 20e6) as Vec3);
    rook.battery = 0.5;
    game.tracks.observe(game.units, 1, ratedG);
    let shot = game.units.find((u) => u.name === 'G01');
    for (let i = 0; i < 40 && !shot; i++) {
      game.advance(1);
      shot = game.units.find((u) => u.name === 'G01');
    }
    expect(game.log.some((e) => e.text.startsWith('Kourou fires 6 missiles → Rook'))).toBe(true);
    const world = game.space.world('earth', game.space.elapsed);
    const velocity = subtract(game.space.state(shot!, game.origin).velocity, world.velocity);
    const { velocity: ground, at } = siteFix(sitesOn('earth')[0], world.body, dayOf(game.space.epoch, game.space.elapsed));
    const east = ground.map((x) => x / size(ground)) as Vec3;
    expect(size(ground)).toBeGreaterThan(0.45);
    expect(size(ground)).toBeLessThan(0.466);
    // Straight up at the end of the climb, and sideways with the ground.
    if (shot!.age < climb.seconds) {
      expect(dot(velocity, east)).toBeCloseTo(size(ground), 1);
      expect(dot(velocity, at) / size(at)).toBeGreaterThan(1.5);
    }
    // It has a real way to go, and gets there.
    for (let i = 0; i < 600 && rook.hp === rook.maxHp; i++) game.advance(5);
    expect(rook.hp).toBeLessThan(rook.maxHp);
    expect(rangeTo(game.flag, rook)).toBeGreaterThan(1e6);
  });

  it('covers a point only above ten degrees and inside its reach', () => {
    const at: Vec3 = [6371, 0, 0];
    expect(covers(at, [16_371, 0, 0])).toBe(true);
    expect(covers(at, [6371, 9000, 0])).toBe(false);
    expect(covers(at, [6371 + 1700, 9000, 0])).toBe(true);
    expect(covers(at, [60_000, 0, 0])).toBe(false);
  });
});
