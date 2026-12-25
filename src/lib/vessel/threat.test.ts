import { describe, expect, it } from 'vitest';
import { AU_KM } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import {
  assess,
  bearingText,
  callout,
  closingText,
  flipAndBurn,
  gauge,
  levelOf,
  rangeText,
  reachLimits,
  reportsLine,
  spanText,
  worldOf,
  type Formation,
  type Sighted,
} from './threat';

const own = { position: [0, 0, 0] as Vec3, velocity: [0, 0, 0] as Vec3 };
const line: Formation = { id: 'line', tag: 'J1', name: 'Jung battle line', force: 'hostile', where: 'Neptune' };
const roost: Formation = { id: 'roost', tag: 'R1', name: 'Raiders', force: 'pirate', where: 'Carme Roost · Jupiter' };
const hull = (change: Partial<Sighted>): Sighted => ({
  id: 'hull',
  name: 'Hull',
  kind: 'Frigate',
  force: 'hostile',
  group: 'line',
  position: [AU_KM, 0, 0],
  velocity: [0, 0, 0],
  weight: 2,
  drive: 1,
  doing: 'Holding orbit',
  ...change,
});

describe('one hull against the flagship', () => {
  it('reads range, bearing and elevation from where she lies', () => {
    const east = gauge(own, hull({ position: [1000, 0, 0] }));
    expect(east.range).toBe(1000);
    expect(east.bearing).toBe(0);
    expect(gauge(own, hull({ position: [0, 500, 0] })).bearing).toBeCloseTo(90);
    expect(gauge(own, hull({ position: [-500, 0, 0] })).bearing).toBeCloseTo(180);
    expect(gauge(own, hull({ position: [0, -500, 0] })).bearing).toBeCloseTo(270);
    expect(gauge(own, hull({ position: [100, 0, 100] })).elevation).toBeCloseTo(45);
  });

  it('calls a falling range closing and a growing one opening', () => {
    const inbound = gauge(own, hull({ position: [1000, 0, 0], velocity: [-3, 0, 0] }));
    expect(inbound.closing).toBeCloseTo(3);
    const outbound = gauge(own, hull({ position: [1000, 0, 0], velocity: [3, 0, 0] }));
    expect(outbound.closing).toBeCloseTo(-3);
    // Across the line of sight the range holds.
    expect(gauge(own, hull({ position: [1000, 0, 0], velocity: [0, 7, 0] })).closing).toBeCloseTo(0);
    // The flagship's own way counts as much as hers.
    const chased = gauge({ position: [0, 0, 0], velocity: [5, 0, 0] }, hull({ position: [1000, 0, 0] }));
    expect(chased.closing).toBeCloseTo(5);
  });

  it('dates the picture by the light that carries it', () => {
    expect(gauge(own, hull({ position: [AU_KM, 0, 0] })).lag).toBeCloseTo(499.005, 2);
  });

  it('times her arrival as half the way on the drive and half braking', () => {
    // At one g a ship covers ½·g·t² in each half.
    const km = 2 * 0.5 * 0.00980665 * 3600 ** 2;
    expect(flipAndBurn(km, 1)).toBeCloseTo(7200, 6);
    // Twice the drive is not half the time.
    expect(flipAndBurn(km, 2)).toBeCloseTo(7200 / Math.SQRT2, 6);
    expect(flipAndBurn(km, 0)).toBe(Infinity);
  });
});

describe('how a hull stands', () => {
  it('goes by the time she would need to arrive', () => {
    expect(levelOf(reachLimits.warning - 1, true)).toBe('warning');
    expect(levelOf(reachLimits.warning, true)).toBe('caution');
    expect(levelOf(reachLimits.caution - 1, true)).toBe('caution');
    expect(levelOf(reachLimits.caution, true)).toBe('watch');
  });

  it('only watches a hull with no guns, and calls a fight a contact', () => {
    expect(levelOf(60, false)).toBe('watch');
    expect(levelOf(Infinity, false, true)).toBe('contact');
    expect(levelOf(60, true, true)).toBe('contact');
  });
});

describe('the board', () => {
  it('is clear with nobody on it', () => {
    const board = assess(own, [line], []);
    expect(board.condition).toBe('clear');
    expect(board.groups).toEqual([]);
    expect(board.nearest).toBeUndefined();
    expect(callout(board)).toMatch(/^Threat board is clear/);
  });

  it('is clear while the nearest formation is more than four days out', () => {
    // Thirty AU at half a g is weeks away.
    const board = assess(own, [line], [hull({ position: [30 * AU_KM, 0, 0], drive: 0.5 })]);
    expect(board.condition).toBe('clear');
    expect(board.groups[0].level).toBe('watch');
    expect(board.groups[0].reach).toBeGreaterThan(reachLimits.caution);
    expect(callout(board)).toContain('Jung battle line, Neptune');
  });

  it('puts the formation that could arrive first on top', () => {
    const far = hull({ id: 'far', position: [20 * AU_KM, 0, 0], weight: 5 });
    const near = hull({
      id: 'near',
      group: 'roost',
      force: 'pirate',
      position: [400_000, 0, 0],
      weight: 1,
      drive: 1.2,
    });
    const board = assess(own, [line, roost], [far, near]);
    expect(board.groups.map((group) => group.id)).toEqual(['roost', 'line']);
    expect(board.condition).toBe('warning');
    expect(board.nearest?.id).toBe('roost');
    expect(callout(board)).toMatch(/^Warning\. Raiders, Carme Roost · Jupiter could be on you in/);
  });

  it('numbers the hulls of a formation with the heaviest first', () => {
    const board = assess(
      own,
      [line],
      [
        hull({ id: 'gunboat', weight: 1 }),
        hull({ id: 'battleship', weight: 5 }),
        hull({ id: 'tug', weight: 0 }),
        hull({ id: 'cruiser', weight: 4 }),
      ],
    );
    const [group] = board.groups;
    expect(group.members.map((member) => [member.track, member.id])).toEqual([
      ['J1-01', 'battleship'],
      ['J1-02', 'cruiser'],
      ['J1-03', 'gunboat'],
      ['J1-04', 'tug'],
    ]);
    expect(group.hulls).toBe(4);
    expect(group.armed).toBe(3);
    expect(group.strength).toBe(10);
  });

  it('counts a flight under one name as its ships', () => {
    const board = assess(own, [roost], [hull({ group: 'roost', count: 2, weight: 1 })]);
    expect(board.hulls).toBe(2);
    expect(board.groups[0].strength).toBe(2);
  });

  it('times a formation by its armed hulls, not by a tender lying nearer', () => {
    const tender = hull({ id: 'tender', weight: 0, drive: 2, position: [100_000, 0, 0] });
    const frigate = hull({ id: 'frigate', weight: 2, drive: 1, position: [8 * AU_KM, 0, 0] });
    const [group] = assess(own, [line], [tender, frigate]).groups;
    expect(group.range).toBe(100_000);
    expect(group.reach).toBeCloseTo(flipAndBurn(8 * AU_KM, 1));
    expect(group.level).toBe('watch');
  });

  it('reads a fight as a contact, above everything else', () => {
    const fight: Formation = {
      id: 'fight',
      tag: 'E1',
      name: 'Raiders',
      force: 'hostile',
      where: 'Raid on the frontier',
    };
    const close = hull({ id: 'close', group: 'roost', position: [50_000, 0, 0] });
    const firing = hull({ id: 'firing', group: 'fight', position: [900, 0, 0], engaged: true, hp: 64 });
    const board = assess(own, [roost, fight], [close, firing]);
    expect(board.condition).toBe('contact');
    expect(board.groups[0].id).toBe('fight');
    expect(board.groups[0].engaged).toBe(true);
    expect(callout(board)).toBe('Contact. Raiders engaging at 900 km.');
  });

  it('leaves out a formation with no hull sighted', () => {
    const board = assess(own, [line, roost], [hull({})]);
    expect(board.groups.map((group) => group.id)).toEqual(['line']);
  });
});

describe('raiders known by report', () => {
  // The flagship is at Earth. The raiders work Jupiter and do not leave it.
  const reported: Formation = { ...roost, away: true, reportedBy: 'Outrider · Orbital Guard' };
  const raider = (change: Partial<Sighted> = {}) =>
    hull({ id: 'raider', group: 'roost', force: 'pirate', position: [400_000, 0, 0], weight: 1, drive: 1.2, ...change });
  const far = hull({ id: 'far', position: [20 * AU_KM, 0, 0], weight: 5 });

  it('are watched and run no clock, however near their drive would bring them', () => {
    const board = assess(own, [line, reported], [far, raider()]);
    const pack = board.groups.find((group) => group.id === 'roost')!;
    expect(pack.level).toBe('watch');
    expect(pack.away).toBe(true);
    expect(pack.reportedBy).toBe('Outrider · Orbital Guard');
    expect(pack.members.every((member) => member.level === 'watch')).toBe(true);
    expect(board.condition).toBe('clear');
    // The same hulls in the waters she lies in are a warning.
    expect(assess(own, [line, roost], [far, raider()]).condition).toBe('warning');
  });

  it('come after a formation that could arrive, and are never the nearest', () => {
    const board = assess(own, [line, reported], [far, raider()]);
    expect(board.groups.map((group) => group.id)).toEqual(['line', 'roost']);
    expect(board.nearest?.id).toBe('line');
    const haven: Formation = { ...reported, id: 'deep', tag: 'R2', where: 'Phoebe Deep · Saturn' };
    const both = assess(own, [reported, haven], [raider({ position: [9 * AU_KM, 0, 0] }), raider({ id: 'sal', group: 'deep' })]);
    // Of two reports, the nearer world first.
    expect(both.groups.map((group) => group.id)).toEqual(['deep', 'roost']);
    expect(both.nearest).toBeUndefined();
  });

  it('are said as a report, not as a time to reach her', () => {
    const board = assess(own, [line, reported], [far, raider()]);
    expect(reportsLine(board)).toBe('Raiders reported at Jupiter.');
    expect(callout(board)).toMatch(/^Threat board is clear\. Nearest is Jung battle line, Neptune: .* out at her best drive\. Raiders reported at Jupiter\.$/);
    const only = assess(own, [reported], [raider()]);
    expect(callout(only)).toBe('Threat board is clear. Raiders reported at Jupiter.');
    const haven: Formation = { ...reported, id: 'deep', tag: 'R2', where: 'Phoebe Deep · Saturn' };
    const two = assess(own, [reported, haven], [raider(), raider({ id: 'sal', group: 'deep', position: [AU_KM, 0, 0] })]);
    expect(reportsLine(two)).toBe('Raiders reported at Jupiter and Saturn.');
    expect(reportsLine(assess(own, [line], [far]))).toBe('');
    expect(worldOf(roost)).toBe('Jupiter');
    expect(worldOf(line)).toBe('Neptune');
  });

  it('are a contact all the same once a fight is on', () => {
    const board = assess(own, [reported], [raider({ engaged: true })]);
    expect(board.condition).toBe('contact');
    expect(board.groups[0].level).toBe('contact');
  });
});

describe('how the board says its figures', () => {
  it('writes a range in the unit that reads best', () => {
    expect(rangeText(842)).toBe('842 km');
    expect(rangeText(384_400)).toBe('384k km');
    expect(rangeText(4.2 * AU_KM)).toBe('4.20 AU');
    expect(rangeText(29.61 * AU_KM)).toBe('29.6 AU');
  });

  it('writes a time as a watch officer says it', () => {
    expect(spanText(45)).toBe('45 s');
    expect(spanText(1500)).toBe('25 min');
    expect(spanText(4 * 3600 + 2 * 60)).toBe('4 h 02 m');
    expect(spanText(15 * 86_400 + 16 * 3600)).toBe('15 d 16 h');
    expect(spanText(Infinity)).toBe('—');
  });

  it('writes closure and bearing', () => {
    expect(closingText(0.001)).toBe('Steady');
    expect(closingText(3.456)).toBe('Closing 3.46 km/s');
    expect(closingText(-24.2)).toBe('Opening 24.2 km/s');
    expect(bearingText(7.4)).toBe('007°');
    expect(bearingText(359.7)).toBe('000°');
  });
});
