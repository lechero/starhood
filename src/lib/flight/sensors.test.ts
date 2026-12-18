import { describe, expect, it } from 'vitest';
import {
  BROADCAST_RANGE,
  PULSE_COOLDOWN,
  PULSE_RANGE,
  type Signal,
  passiveRange,
  readSensors,
  transmit,
} from './sensors';

const signal = (id: number, z: number, burn = 0): Signal => ({ id, position: [0, 0, z], burn, pulse: null });

describe('ship sensors', () => {
  it('uses 3D separation and target drive output for passive detection', () => {
    const a = signal(1, 0, 3),
      b = signal(2, 500000);
    const ships = [a, b];
    expect(readSensors(a, ships, 0).contacts).toEqual([]);
    expect(readSensors(b, ships, 0).contacts[0]).toMatchObject({ id: 1, source: 'Engine' });
    expect(passiveRange(3)).toBeGreaterThan(passiveRange(1));
    b.position[2] = 500;
    expect(readSensors(a, ships, 0).contacts[0].source).toBe('Passive');
    expect(a.pulse).toBeNull();
  });

  it('records a single scan, exposes the sender beyond echo range and expires both fixes', () => {
    const a = signal(1, 0),
      b = signal(2, PULSE_RANGE),
      c = signal(3, BROADCAST_RANGE),
      d = signal(4, BROADCAST_RANGE + 1);
    const ships = [a, b, c, d];
    a.pulse = transmit(a, ships, 25);
    b.position[2] += 100;
    d.position[2] = 500000;
    expect(readSensors(a, ships, 26).contacts).toEqual([
      { id: 2, source: 'Echo', distance: PULSE_RANGE, position: [0, 0, PULSE_RANGE], age: 1 },
    ]);
    expect(readSensors(c, ships, 26).contacts).toContainEqual(expect.objectContaining({ id: 1, source: 'Pulse' }));
    expect(readSensors(c, ships, 3626).contacts).toHaveLength(0);
    expect(readSensors(a, ships, 25 + PULSE_COOLDOWN)).toMatchObject({
      contacts: [],
      cooldown: 0,
      broadcasting: false,
    });
  });
});
