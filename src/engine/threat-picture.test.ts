import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AU_KM, J2000 } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { zoneAt } from '../lib/vessel/security';
import { callout } from '../lib/vessel/threat';
import { capitals, fleetKey } from './capitals';
import { jungAnchorage, jungPicketLine } from './jung-fleet';
import { raidReports } from './raid-watch';
import { ShipSession } from './ship-session';
import { threatPicture, threatShip, type Engagement } from './threat-picture';
import type { Unit } from './vessel-battle';

// The session starts a course solver. Nothing here asks it for a course.
class Idle {
  postMessage() {}
  terminate() {}
}
beforeEach(() => {
  vi.stubGlobal('navigator', { hardwareConcurrency: 2 });
  vi.stubGlobal('Worker', Idle);
});
afterEach(() => vi.unstubAllGlobals());

function deck() {
  const session = new ShipSession(() => {}, J2000);
  session.toggleOrbit();
  session.advance(3_600);
  return session.snapshot();
}
const jung = capitals.filter((ship) => ship.faction === 'Jung');

describe('the threat picture from Earth orbit', () => {
  it('holds every Jung hull, at the two worlds the fleet keeps', () => {
    const board = threatPicture(deck());
    const lines = board.groups.filter((group) => group.force === 'hostile');
    expect(lines.map((group) => group.world).sort()).toEqual([jungAnchorage, jungPicketLine].sort());
    const listed = lines.flatMap((group) => group.members.map((member) => member.id)).sort();
    expect(listed).toEqual(jung.map(fleetKey).sort());
    // Every row leads back to the hull a chart can follow.
    for (const id of listed) expect(threatShip(id)?.faction, id).toBe('Jung');
  });

  it('places each hull out in Jung-held space, by the world she circles', () => {
    const s = deck();
    const board = threatPicture(s);
    const sunward = (v: Vec3) => Math.hypot(...v) / AU_KM;
    for (const group of board.groups.filter((item) => item.force === 'hostile')) {
      const world = s.bodies.find(({ body }) => body.id === group.world)!;
      for (const member of group.members) {
        expect(zoneAt(sunward(member.position)), member.name).toBe('deep');
        // In orbit of her world: well inside a hundredth of an AU of it.
        const off = member.position.map((x, i) => x - world.position[i]) as Vec3;
        expect(Math.hypot(...off) / AU_KM, member.name).toBeLessThan(0.01);
      }
    }
  });

  it('lists the raiders at their havens in the reaches', () => {
    const board = threatPicture(deck());
    const packs = board.groups.filter((group) => group.force === 'pirate');
    expect(packs.map((group) => group.world).sort()).toEqual(['jupiter', 'saturn']);
    expect(packs.find((group) => group.world === 'jupiter')!.where).toBe('Carme Roost · Jupiter');
    expect(packs.find((group) => group.world === 'saturn')!.where).toBe('Phoebe Deep · Saturn');
    expect(packs.reduce((n, group) => n + group.hulls, 0)).toBe(5);
    for (const pack of packs) for (const member of pack.members) expect(member.doing).not.toBe('');
  });

  it('reads clear: no formation is inside four days of the inner worlds', () => {
    const board = threatPicture(deck());
    expect(board.condition).toBe('clear');
    expect(board.groups.every((group) => group.level === 'watch')).toBe(true);
    // The pickets at Uranus could come before the line at Neptune.
    expect(board.nearest?.force).toBe('hostile');
    const lines = board.groups.filter((group) => !group.away);
    const reach = lines.map((group) => group.reach);
    expect([...reach].sort((a, b) => a - b)).toEqual(reach);
  });

  it('holds the raiders as reports: they work their own worlds and run no clock on her', () => {
    const board = threatPicture(deck());
    const packs = board.groups.filter((group) => group.force === 'pirate');
    expect(packs.every((group) => group.away)).toBe(true);
    // The fleets that could come first, then the reports, the nearer world first.
    expect(board.groups.map((group) => group.force)).toEqual(['hostile', 'hostile', 'pirate', 'pirate']);
    expect(packs.map((group) => group.world)).toEqual(['jupiter', 'saturn']);
    expect(callout(board)).toMatch(/Nearest is Jung picket line, Uranus: .* Raiders reported at Jupiter and Saturn\.$/);
  });

  it('says who reports them: the Guard cutter at Jupiter, a company’s watch at Saturn', () => {
    const session = new ShipSession(() => {}, J2000);
    session.toggleOrbit();
    session.advance(3_600);
    const s = session.snapshot();
    const board = threatPicture(s, undefined, raidReports(s, session.fleet));
    const by = (world: string) => board.groups.find((group) => group.world === world)!.reportedBy;
    expect(by('jupiter')).toBe('Outrider · Orbital Guard');
    expect(by('saturn')).toBe('Selene security');
    // With no report to hand the board still stands.
    expect(threatPicture(s).groups.find((group) => group.world === 'jupiter')!.reportedBy).toBeUndefined();
  });

  it('runs the clock on raiders once she lies in the waters they work', () => {
    const s = deck();
    const ring = s.orbitFor('jupiter');
    const at = (radii: number) => ({
      ...s,
      state: { ...s.state, position: [ring.position[0] + radii * ring.radius, ring.position[1], ring.position[2]] as Vec3 },
    });
    const inside = threatPicture(at(1));
    const pack = inside.groups.find((group) => group.world === 'jupiter')!;
    expect(pack.away).toBe(false);
    expect(pack.level).not.toBe('watch');
    expect(inside.condition).not.toBe('clear');
    expect(inside.nearest?.world).toBe('jupiter');
    // Saturn's are still a report from there.
    expect(inside.groups.find((group) => group.world === 'saturn')!.away).toBe(true);
    expect(callout(inside)).toContain('Raiders, Carme Roost · Jupiter could be on you in');
    // A long way off the world she is out of them again.
    expect(threatPicture(at(40)).groups.find((group) => group.world === 'jupiter')!.away).toBe(true);
  });

  it('gives each formation its own tag, and every hull a track under it', () => {
    const board = threatPicture(deck());
    const tags = board.groups.map((group) => group.tag);
    expect(new Set(tags).size).toBe(tags.length);
    expect(tags).toEqual(expect.arrayContaining(['J1', 'J2', 'R1', 'R2']));
    const tracks = board.groups.flatMap((group) => group.members.map((member) => member.track));
    expect(new Set(tracks).size).toBe(tracks.length);
  });

  it('counts the unarmed hulls of the line without arming them', () => {
    const board = threatPicture(deck());
    const line = board.groups.find((group) => group.world === jungAnchorage)!;
    const tug = line.members.find((member) => member.id === 'fleet/jung-tug')!;
    expect(tug.weight).toBe(0);
    expect(tug.level).toBe('watch');
    expect(line.armed).toBeLessThan(line.hulls);
  });
});

describe('a fight in hand', () => {
  const unit = (change: Partial<Unit>): Unit =>
    ({
      id: 1,
      name: 'Raider 1',
      model: 'vigil',
      kind: 'Ship',
      friendly: false,
      length: 700,
      hp: 60,
      maxHp: 120,
      position: [0, 0, 0],
      previous: [0, 0, 0],
      velocity: [0, 0, 0],
      trail: [],
      age: 0,
      load: 1,
      deltaV: 0,
      target: 0,
      nextFire: 0,
      ignition: 0,
      launcher: 0,
      ...change,
    }) as Unit;

  it('heads the board as a contact, in kilometres from the flagship', () => {
    const flag = unit({ id: 0, friendly: true, name: 'Aurora', position: [0, 0, 0] });
    const fight: Engagement = {
      title: 'Raid on the frontier',
      foe: 'Raiders',
      flag,
      units: [
        flag,
        unit({ id: 1, position: [42_000, 0, 0], velocity: [-120, 0, 0] }),
        unit({ id: 2, name: 'Raider 2', position: [0, 80_000, 0], hp: 0 }),
        unit({ id: 3, name: 'Missile', kind: 'Missile', position: [9_000, 0, 0] }),
        unit({ id: 4, name: 'Eagle 1', kind: 'Fighter', friendly: true, position: [500, 0, 0] }),
      ],
      source: () => 'Radar',
    };
    const board = threatPicture(deck(), fight);
    expect(board.condition).toBe('contact');
    const [first] = board.groups;
    expect(first.tag).toBe('E1');
    expect(first.name).toBe('Raiders');
    // A round, a wreck and a friend are no contacts.
    expect(first.members.map((member) => member.id)).toEqual(['battle/1']);
    const [raider] = first.members;
    expect(raider.range).toBeCloseTo(42, 6);
    expect(raider.closing).toBeCloseTo(0.12, 6);
    expect(raider.hp).toBe(50);
    expect(raider.source).toBe('Radar');
    expect(raider.level).toBe('contact');
    // The far formations are still on the board, under the fight.
    expect(board.groups.length).toBeGreaterThan(1);
  });

  it('says nothing of a raider that nobody has found', () => {
    const flag = unit({ id: 0, friendly: true, name: 'Aurora' });
    const board = threatPicture(deck(), { title: 'Fleet exercise', foe: 'Raiders', flag, units: [flag] });
    expect(board.condition).toBe('clear');
    expect(board.groups.some((group) => group.tag === 'E1')).toBe(false);
  });

  it('has the figures of the plot, and not where she really is', () => {
    const flag = unit({ id: 0, friendly: true, name: 'Aurora' });
    const raider = unit({ id: 1, position: [70e6, 0, 0], velocity: [-9000, 0, 0] });
    const read = (clear: boolean) =>
      threatPicture(deck(), {
        title: 'Fleet exercise',
        foe: 'Raiders',
        flag,
        units: [flag, raider],
        plot: () => ({ position: [82e6, 0, 0], velocity: [-3000, 0, 0], clear }),
      }).groups[0].members[0];
    expect(read(false).range).toBeCloseTo(82_000, 3);
    expect(read(false).closing).toBeCloseTo(3, 6);
    // A smudge of heat does not say how her hull is.
    expect(read(false).hp).toBeUndefined();
    expect(read(true).hp).toBe(50);
  });
});
