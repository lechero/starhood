import { Quaternion } from 'three';
import type { Vec3 } from '../lib/astro/kepler';
import type { Wing } from '../lib/flight/aurora/grid';
import { AdmiralOrbit } from './admiral-orbit';
import type { PracticeLocation } from './battle-scenarios';
import type { Flagship } from './carrier/flagship';
import { PracticeOrbit } from './practice-orbit';
import { OrbitField } from './orbit-field';
import { ShipSession } from './ship-session';
import type { DeckStatus } from './ship-ports';
import { ratedG, VesselBattle, type Unit } from './vessel-battle';

// Fights set up for the tests, in the same space the game flies in.
export const trialDay = 2_461_400;
const shift = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** Aurora's own station about Earth, held by a field that is nobody's voyage. */
export function stationSpace(day = trialDay) {
  const { ship } = new ShipSession(() => {}, day);
  return new OrbitField(ship.gravity.layout.system, ship.epoch, ship.state, new Quaternion(), ship.references);
}
/** Far above the planets, where nothing pulls and nothing is in the way. */
export function openSpace(day = trialDay) {
  const { ship } = new ShipSession(() => {}, day);
  const state = { position: [0, 0, 6e9] as Vec3, velocity: [0, 0, 0] as Vec3, elapsed: 0, impact: null };
  return new OrbitField(ship.gravity.layout.system, ship.epoch, state, new Quaternion(), ship.references);
}
/** The space a remote fight is flown in, at the ship that watches it. */
export function spaceAt({ ship }: ShipSession, { state, motion }: Pick<DeckStatus, 'state' | 'motion'>) {
  return new OrbitField(ship.gravity.layout.system, ship.epoch, state, motion.pose, ship.references);
}
/** A carrier on patrol, joined to a voyage. */
export function patrol(wing: Wing = 'eagle', day = trialDay) {
  const session = new ShipSession(() => {}, day);
  const orbit = new AdmiralOrbit(session.snapshot(true), session.ship);
  const game = new VesselBattle(wing, orbit, true);
  return { session, orbit, game };
}

export function practice(location?: PracticeLocation, carrier: true | Flagship = true, wing: Wing = 'eagle') {
  if (!location) return patrol(wing);
  const orbit = new PracticeOrbit(location, trialDay);
  return { session: orbit.session, orbit, game: new VesselBattle(wing, orbit, carrier) };
}

/** The same carrier on a round orbit about another world, `radius` km from
 * the middle of it. */
export function patrolAt(id: string, radius: number, wing: Wing = 'eagle') {
  const session = new ShipSession(() => {}, trialDay);
  const { ship } = session;
  const { gravity } = ship;
  const index = gravity.layout.indexOf(id);
  const { elapsed } = ship.state;
  const from = gravity.position(3 * index);
  const drift = gravity.velocity(3 * index, elapsed);
  const speed = Math.sqrt(gravity.mu[index] / radius);
  ship.setFlight(
    { position: shift(from, [radius, 0, 0]), velocity: shift(drift, [0, speed, 0]), elapsed, impact: null },
    ship.fuel,
    null,
  );
  const orbit = new AdmiralOrbit(session.snapshot(true), ship);
  return { session, orbit, game: new VesselBattle(wing, orbit, true) };
}

/** Put a contact where a test wants it, beside the flagship and at rest. */
export function park(game: VesselBattle, unit: Unit, offset: Vec3, velocity: Vec3 = [0, 0, 0]) {
  unit.position = shift(game.flag.position, offset);
  unit.velocity = shift(game.flag.velocity, velocity);
  unit.previous = [...unit.position];
  unit.trail = [[...unit.position]];
}
/** Two ships alone, `offset` metres apart, with nobody free to act. The
 * raider has been on the plot for an hour. */
export function duel(space: OrbitField, offset: Vec3, velocity: Vec3 = [0, 0, 0]) {
  const game = new VesselBattle('eagle', space);
  const [rook, talon] = game.hostiles;
  game.units = [game.flag, rook];
  rook.mind = undefined;
  rook.docked = 0;
  park(game, rook, offset, velocity);
  game.tracks.acquire(rook, ratedG);
  game.tracks.observe(game.units, 0, ratedG);
  game.lock = rook.id;
  return { game, rook, talon };
}
/** Both raiders within ten kilometres and on the plot, holding their fire
 * unless `hostile`. */
export function gather(game: VesselBattle, hostile = false) {
  const [rook, talon] = game.hostiles;
  park(game, rook, [9200, 1500, 0]);
  park(game, talon, [8600, -2400, 200]);
  for (const raider of [rook, talon]) {
    if (!hostile) raider.mind = undefined;
    raider.docked = 0;
    game.tracks.acquire(raider, ratedG);
  }
  game.tracks.observe(game.units, 0, ratedG);
  game.lock = rook.id;
  return { rook, talon };
}
/** The plain exercise, with everyone already in sight of each other. */
export function arena(wing: Wing = 'eagle', space: OrbitField = openSpace(), hostile = false) {
  const game = new VesselBattle(wing, space);
  gather(game, hostile);
  return game;
}
