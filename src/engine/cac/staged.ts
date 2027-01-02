import type { Vec3 } from '../../lib/astro/kepler';
import type { AirFlight, AirGroup, AirPicture, AirTrack } from './types';

// A staged plot for the tests of what is said about it: no battle behind it,
// so a test can put anybody anywhere.

export const km = 1000;
let ids = 100;
export const track = (over: Partial<AirTrack>): AirTrack => {
  const at = over.at ?? [0, 0, 0];
  const velocity = over.velocity ?? [0, 0, 0];
  const range = Math.hypot(...at);
  return {
    id: ++ids,
    name: 'Jung bomber 1',
    model: 'unknown',
    kind: 'Fighter',
    friendly: false,
    at,
    velocity,
    nose: [1, 0, 0],
    range,
    closing: -(at[0] * velocity[0] + at[1] * velocity[1] + at[2] * velocity[2]) / Math.max(1, range),
    error: 0,
    source: 'Link',
    lost: false,
    masked: false,
    trail: () => [],
    ...over,
  };
};
export const group = (id: string, name: string, members: AirTrack[]): AirGroup => {
  const { at, velocity, range, closing } = members[0];
  return { id, name, kind: 'Craft', members, at, velocity, spread: 0, range, closing };
};
export const flight = (
  over: Partial<AirFlight> = {},
  at: Vec3 = [0, 0, 0],
  velocity: Vec3 = [0, 0, 0],
  n = 4,
): AirFlight => {
  const members = Array.from({ length: n }, () => track({ friendly: true, at, velocity, flight: 'S0-0' }));
  return {
    id: 'S0-0',
    name: 'Alpha 1',
    members,
    lead: members[0],
    fuel: 1,
    spare: 3000,
    status: 'Free',
    berth: true,
    action: '',
    ...over,
  };
};
export const picture = (over: Partial<AirPicture> = {}): AirPicture => {
  const { groups = [], flights = [] } = over;
  return {
    time: 0,
    fighting: true,
    result: '',
    carrier: { id: 1, name: 'Aurora', model: 'aurora', length: 1477, hull: 100, nose: [1, 0, 0] },
    flights,
    groups,
    squadrons: [],
    deeds: [],
    screen: 0,
    ...over,
    tracks: [...(over.tracks ?? []), ...groups.flatMap((g) => g.members), ...flights.flatMap((f) => f.members)],
  };
};
