import { describe, expect, it } from 'vitest';
import { horizon, probeOffset, receiver, type Instruments, type Mask, type ProbeFlight, type Relay } from './orbit-sensors';
import { HELM_HORIZON_KM } from './nav-plot';
import { frigateMetres, LINK_RANGE, QUIET_RANGE, radarReach } from './ranges';

const fit: Instruments = { gain: 1, radar: false, sweeping: false, bands: [] };
const earth: Mask = { name: 'Earth', at: [5000, 0, 0], radius: 2000 };
const dock: Relay = { name: 'Yard', at: [0, 0, 0], network: 'Meridian' };
const far: Relay = { ...dock, name: 'Far side', at: [11000, 0, 0] };

describe('line of sight in a merchant orbit', () => {
  it('distinguishes a direct return, its network ID and a relayed track behind Earth', () => {
    const radio = receiver(fit, [earth], [far, dock]);
    expect(radio.link).toBe(dock);
    expect(radio.read([0, 1000, 0], 700)).toMatchObject({ source: 'Radio', via: 'Yard' });
    expect(radio.read([12000, 0, 0], 700)).toEqual({ source: 'IFF', via: 'Far side', blockedBy: 'Earth' });
    expect(radio.read([12000, 0, 0], 700, true)).toBeUndefined();
    expect(radio.read([0, QUIET_RANGE + 1, 0], 700)?.source).toBe('IFF');
    expect(radio.read([0, HELM_HORIZON_KM + 1, 0], 700)).toBeUndefined();
    expect(radio.read([12000, 0, 12000], 700)?.source).toBe('Infrared');
  });
  it('requires a reachable station and a reporting site on its own network', () => {
    expect(receiver(fit, [earth], [far, { ...dock, at: [8000, 0, 0] }]).link).toBeUndefined();
    expect(receiver(fit, [], [{ ...dock, at: [LINK_RANGE + 1, 0, 0] }]).link).toBeUndefined();
    const isolated = receiver(fit, [earth], [dock, { ...far, network: 'Selene' }]);
    expect(isolated.read([12000, 0, 0], 700)).toBeUndefined();
  });
  it('can find a silent hull on radar or pulse but cannot see through a body', () => {
    const range = radarReach(frigateMetres);
    expect(receiver(fit, [], []).read([0, range, 0], frigateMetres, true)).toBeUndefined();
    const radar = receiver({ ...fit, radar: true }, [], [dock]);
    expect(radar.read([0, range, 0], frigateMetres, true)).toEqual({ source: 'Radar' });
    expect(radar.read([0, range + 1, 0], frigateMetres, true)).toBeUndefined();
    const pulse = receiver({ ...fit, sweeping: true }, [earth], []);
    expect(pulse.read([0, 200000, 0], 200, true)?.source).toBe('Pulse');
    expect(pulse.read([200000, 0, 0], 200, true)).toBeUndefined();
  });
  it('needs both a clear drone uplink and a clear view from the drone', () => {
    const clear = receiver(fit, [earth], [], [5000, 6000, 0]);
    expect(clear.read([12000, 0, 0], 700)).toMatchObject({ source: 'Drone', blockedBy: 'Earth' });
    for (const pos of [[12000, 0, 0], [1000, 0, 0], [0, 100000, 0]]) {
      expect(receiver(fit, [earth], [], [pos[0], pos[1], 0]).read([12000, 0, 0], 700)).toBeUndefined();
    }
  });
  it('flies a phasing orbit and retires the fix after three berth periods', () => {
    const p: ProbeFlight = { world: 'earth', since: 20, period: 6000, u: [7000, 0, 0], v: [0, 7000, 0] };
    expect(probeOffset(p, 20)?.[0]).toBeCloseTo(7000);
    expect(probeOffset(p, 4520)?.[0]).toBeLessThan(-11000);
    expect(probeOffset(p, 9020)?.[0]).toBeCloseTo(7000);
    expect(probeOffset(p, 18020)).toBeUndefined();
  });
  it('cuts the plotted horizon at the near limb, including sub-sample moons', () => {
    const arc = horizon([earth, { name: 'Moon', at: [1550, 100000, 0], radius: 100 }], 200000);
    expect(arc[0]).toMatchObject({ masked: 'Earth', distance: 3000 });
    expect(arc.some(p => p.masked === 'Moon')).toBe(true);
    expect(arc.some(p => p.angle === Math.PI && p.distance === 200000)).toBe(true);
    expect(horizon([{ ...earth, at: [5000, 0, 2200] }], 10000).every(p => !p.masked)).toBe(true);
  });
});
