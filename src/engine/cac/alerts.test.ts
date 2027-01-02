import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../lib/astro/kepler';
import { alerts } from './alerts';
import { flight, group, km, picture, track } from './staged';

const bombers = (at: Vec3, velocity: Vec3, n = 4) =>
  group(
    'C1',
    'Lead group',
    Array.from({ length: n }, () => track({ at, velocity, model: 'jung-bomber' })),
  );
const titles = (...args: Parameters<typeof picture>) => alerts(picture(...args)).map((a) => a.title);

describe('the alerts', () => {
  const near = bombers([450 * km, 0, 0], [-1000, 0, 0]);
  it('say that nobody is on a group that comes in', () => {
    const [alert] = alerts(picture({ groups: [near] }));
    expect(alert).toMatchObject({ kind: 'Open', title: 'Nobody on Lead group', urgent: false });
    expect(alert.text).toBe('4 bombers can fire on Aurora in 3 minutes');
    expect(alert.track).toBe(near.members[0].id);
  });
  it('wait until it matters, and leave out who flies away', () => {
    expect(titles({ groups: [bombers([900 * km, 0, 0], [-1000, 0, 0])] })).toEqual([]);
    expect(titles({ groups: [bombers([450 * km, 0, 0], [1000, 0, 0])] })).toEqual([]);
  });
  it('are quiet once a flight is sent, and speak again when it is too few for what is close', () => {
    const order = { kind: 'Attack' as const, target: near.members[0].id };
    expect(titles({ groups: [near], flights: [flight({ order }, [0, 300 * km, 0])] })).toEqual([]);
    const close = bombers([340 * km, 0, 0], [-1000, 0, 0], 8);
    const one = flight({ order: { ...order, target: close.members[0].id } }, [0, 300 * km, 0], [0, 0, 0], 2);
    expect(titles({ groups: [close], flights: [one] })).toEqual(['Only 2 on Lead group']);
    expect(alerts(picture({ groups: [close], flights: [one] }))[0].urgent).toBe(true);
  });
  it('count a guard on the ship they come for, but nobody on the way home', () => {
    const order = { kind: 'Defend' as const, target: 1 };
    expect(titles({ groups: [near], flights: [flight({ order })] })).toEqual([]);
    expect(titles({ groups: [near], flights: [flight({ order, status: 'Returning' })] })).toEqual([
      'Nobody on Lead group',
    ]);
  });
  it('count a flight that has just shot down whom it was sent after, and is still there', () => {
    const order = { kind: 'Attack' as const, target: 9999 };
    expect(titles({ groups: [near], flights: [flight({ order }, [60 * km, 0, 0])] })).toEqual([]);
    expect(titles({ groups: [near], flights: [flight({ order }, [-300 * km, 0, 0])] })).toEqual([
      'Nobody on Lead group',
    ]);
  });
  it('count who guards a ship close beside the one they come for', () => {
    const fortune = (y: number) =>
      track({ id: 8, name: 'Good Fortune', kind: 'Ship', friendly: true, at: [0, y * km, 0] });
    const guard = flight({ order: { kind: 'Defend', target: 8 } });
    expect(titles({ groups: [near], tracks: [fortune(-50)], flights: [guard] })).toEqual([]);
    expect(titles({ groups: [near], tracks: [fortune(-500)], flights: [guard] })).toContain('Nobody on Lead group');
  });
  it('put rounds first, with the seconds that are left', () => {
    const round = (due: number) =>
      track({ kind: 'Missile', name: 'Missile', at: [100 * km, 0, 0], velocity: [-5000, 0, 0], target: 1, due });
    const [first, second] = alerts(picture({ groups: [near], tracks: [round(20), round(24)] }));
    expect(first).toMatchObject({ kind: 'Rounds', title: '2 rounds on Aurora', text: 'in 20 seconds', urgent: true });
    expect(second.kind).toBe('Open');
  });
  it('tell of a flight that cannot get home, and name the flight to tap', () => {
    const gone = flight({ spare: -50, fuel: 0.05 }, [400 * km, 0, 0], [900, 0, 0]);
    const [alert] = alerts(picture({ flights: [gone] }));
    expect(alert).toMatchObject({ kind: 'Adrift', title: 'Alpha 1 cannot get home', flight: 'S0-0' });
  });
  it('ask for a guard for a ship far from the carrier, until somebody is with her', () => {
    const lantern = track({ id: 7, name: 'Lantern', kind: 'Ship', friendly: true, at: [0, 200 * km, 0] });
    const away = bombers([900 * km, 0, 0], [-1000, 0, 0]);
    const [alert] = alerts(picture({ groups: [away], tracks: [lantern] }));
    expect(alert).toMatchObject({ kind: 'Bare', title: 'No guard on Lantern', track: 7 });
    const order = { kind: 'Defend' as const, target: 7 };
    expect(titles({ groups: [away], tracks: [lantern], flights: [flight({ order })] })).toEqual([]);
    expect(titles({ groups: [away], tracks: [lantern], flights: [flight({}, [0, 180 * km, 0])] })).toEqual([]);
    expect(titles({ tracks: [lantern] })).toEqual([]);
  });
  it('say nothing of contacts that are only remembered', () => {
    const lost = group('C1', 'Lead group', [track({ at: [400 * km, 0, 0], velocity: [-1000, 0, 0], lost: true })]);
    expect(titles({ groups: [lost] })).toEqual([]);
  });
});
