import type { Vec3 } from '../lib/astro/kepler';
import { TAU } from '../lib/astro/constants';
import type { DeckStatus, Port } from './ship-ports';

export const details = ['Hull', 'Battery', 'Bays', 'Scale'] as const;
export type Detail = (typeof details)[number];
export type Hull = 'avendahl' | 'ton-emora';
export type Capital = {
  id: string;
  hull: Hull;
  name: string;
  faction: string;
  kind: string;
  role: string;
  color: number;
  span: number;
  orbit: number;
  phase: number;
};
export type OrbitalContact = Port | Capital;

// These are showcase placements and approximate model spans in metres.
// Capital ships have independent orbits. They never occupy a transfer slot.
export const capitals: Capital[] = [
  {
    id: 'earth',
    hull: 'avendahl',
    name: 'Avendahl',
    faction: 'Takaran',
    kind: 'Capital battleship',
    role: 'Armored flight bays sit between two swept banks of plasma cannons. Four main drives flank the command spine.',
    color: 0x78edff,
    span: 6000,
    orbit: 1.22,
    phase: 2.55,
  },
  {
    id: 'earth',
    hull: 'ton-emora',
    name: 'Ton-Emora',
    faction: 'Jung',
    kind: 'Battle platform',
    role: 'Eight gun arms radiate from a shielded command core. Each carries paired rail batteries and recessed launch bays.',
    color: 0xff9167,
    span: 20000,
    orbit: 1.71,
    phase: -0.71,
  },
];
export const fleetKey = (ship: Capital) => 'fleet/' + ship.hull;
export const fleetFor = (id: string) => capitals.filter((ship) => ship.id === id);

// The equatorial basis in the station ring already turns once per inner
// period. Subtract that phase to propagate each ship at its own angular rate.
export function fleetPositions(s: Pick<DeckStatus, 'state'>, ring: ReturnType<DeckStatus['orbitFor']>) {
  const elapsed = s.state.elapsed;
  const angle = (period: number) => (TAU * (elapsed % period)) / period;
  return fleetFor(ring.host.id).map((ship) => {
    const period = ring.period * ship.orbit ** 1.5;
    const theta = ship.phase + angle(period) - angle(ring.period);
    const at = (t: number) =>
      ring.slots[0].map((x, i) => ship.orbit * (x * Math.cos(t) + ring.slots[2][i] * Math.sin(t))) as Vec3;
    return { ship, period, offset: at(theta), tangent: at(theta + Math.PI / 2) };
  });
}
