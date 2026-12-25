import { flightSeconds } from '../world/forces';
import { formations, stationNames, stations, type FormationId, type Station } from './formations';
import { QUIET, type Skill } from './postings';
import {
  claimIds,
  FIT,
  FORCE,
  HOUR,
  MEND,
  POST_KM,
  SHELTER,
  squadron,
  TENDER,
  WRECKED,
  type ClaimId,
  type ForceId,
} from './script';
import {
  claimOf,
  clamp,
  say,
  shipOf,
  span,
  type Duty,
  type Place,
  type Story,
  type StoryFacts,
  type StoryShip,
} from './state';

// The task force: who sails with Aurora, where each ship keeps station, what
// she is sent to do and what is left of her.

export const shipIn = (s: Story, id: ForceId) => s.ships.find((ship) => ship.id === id);
/** The ships under command. One on her way back to the Moon is not. */
export const joined = (s: Story) => s.ships.filter((ship) => ship.duty.kind !== 'moon');
export const fit = (ship: StoryShip) => ship.hull >= FIT;
export const onStation = (ship: StoryShip) => ship.duty.kind === 'form' && !ship.leg;
/** Under command and at Aurora's side, every one of them. */
export const formedUp = (s: Story) => joined(s).length > 0 && joined(s).every(onStation);

export const withShip = (s: Story, id: ForceId, over: Partial<StoryShip>): Story => ({
  ...s,
  ships: s.ships.map((ship) => (ship.id === id ? { ...ship, ...over } : ship)),
});

// The voyage time a ship needs to go so far and come to rest there.
const run = (id: ForceId, km: number) => flightSeconds(km, shipOf(id).drive);
/** Send a ship to a new place, from the one she has. */
export function bound(s: Story, f: StoryFacts, id: ForceId, duty: Place, km = POST_KM): Story {
  const from = shipIn(s, id)!.duty;
  return withShip(s, id, { duty, leg: { from, at: f.now, due: f.now + Math.round(run(id, km)) } });
}
/** Back from an operation: to Aurora if she is at Ceres, and on patrol there if not. */
export const homeward = (s: Story, f: StoryFacts, id: ForceId) =>
  bound(s, f, id, { kind: f.world === 'ceres' ? 'form' : 'patrol' });

export const dutyWords = (duty: Place) =>
  duty.kind === 'guard'
    ? 'on guard at ' + claimOf(duty.claim).name
    : duty.kind === 'patrol'
      ? 'on patrol off Ceres'
      : duty.kind === 'away'
        ? 'away on assignment'
        : duty.kind === 'moon'
          ? 'back on the lunar station'
          : 'with Aurora';

/** Hurt a ship by so many points. Nobody is lost for good. */
export const harm = (s: Story, id: ForceId, points: number) => {
  const ship = shipIn(s, id);
  return ship && points > 0
    ? withShip(s, id, { hull: Math.min(ship.hull, Math.max(WRECKED, Math.round(ship.hull - points))) })
    : s;
};

const together = (a: StoryShip, b: StoryShip) =>
  !a.leg &&
  !b.leg &&
  a.duty.kind === b.duty.kind &&
  (a.duty.kind !== 'guard' || (b.duty as typeof a.duty).claim === a.duty.claim);
/** Points of hull a ship mends in an hour where she is. */
export function mending(s: Story, ship: StoryShip) {
  const tended = s.ships.some((other) => other.id === 'tranquility' && fit(other) && together(other, ship));
  const eased = onStation(ship)
    ? (ship.station === 'rear' ? SHELTER : 0) + (s.formation === 'column' ? SHELTER : 0)
    : 0;
  return MEND + (tended ? TENDER : 0) + eased;
}

/** Bring the ships up to the clock: those due arrive, and all of them mend. */
export function keepShips(s: Story, f: StoryFacts): Story {
  let next = s;
  for (const { id } of s.ships) {
    const ship = shipIn(next, id)!;
    if (ship.leg && f.now >= ship.leg.due) {
      const { due } = ship.leg;
      if (ship.duty.kind === 'moon') {
        next = { ...next, ships: next.ships.filter((other) => other.id !== id) };
        continue;
      }
      next = withShip(next, id, { leg: undefined });
      // Her leaving on an operation was news. Her passing out of sight is not.
      if (ship.duty.kind === 'away') continue;
      next = say(
        next,
        due,
        shipOf(id).name +
          (ship.duty.kind === 'form'
            ? ' on station, ' + stationNames[ship.station].name.toLowerCase()
            : ' ' + dutyWords(ship.duty)) +
          '.',
      );
    }
  }
  for (const { id } of next.ships) {
    const ship = shipIn(next, id)!;
    const spent = Math.floor((f.now - ship.mended) / HOUR);
    if (spent <= 0) continue;
    // Nobody mends while she is being shot at.
    const hull = ship.duty.kind === 'away' ? ship.hull : Math.min(100, ship.hull + spent * mending(next, ship));
    next = withShip(next, id, { hull, mended: ship.mended + spent * HOUR });
  }
  return next;
}

/** What the ships at Aurora's side bring to something they meet together. */
export function strength(s: Story, skill: Skill | 'quiet') {
  const sort = skill === 'quiet' ? 'eyes' : skill;
  let sum = skill === 'quiet' ? QUIET[s.formation] : 0;
  if (s.formation === 'wedge' && skill === 'guns') sum++;
  if (s.formation === 'line' && skill === 'eyes') sum++;
  for (const ship of joined(s)) {
    if (ship.duty.kind !== 'form' || !fit(ship)) continue;
    sum += shipOf(ship.id).skills[sort] * (ship.station === 'van' ? 2 : 1);
  }
  return sum;
}

// ── Orders ──────────────────────────────────────────────────────────────
const atMoon = (f: StoryFacts) => f.world === 'moon' && f.berthed;

export function holdSignal(s: Story, f: StoryFacts, id: ForceId) {
  const ship = shipIn(s, id);
  if (ship) return ship.duty.kind === 'moon' ? 'She is on her way back' : 'She is with you';
  if (joined(s).length >= FORCE) return 'Three ships are all you may take';
  return atMoon(f) ? undefined : 'Aurora must lie at the Moon';
}
export function holdRelease(s: Story, f: StoryFacts, id: ForceId) {
  const ship = shipIn(s, id);
  if (!ship || ship.duty.kind === 'moon') return 'She is not under your command';
  if (!onStation(ship)) return ship.leg ? 'She is under way' : 'She is ' + dutyWords(ship.duty);
  return atMoon(f) ? undefined : 'Aurora must lie at the Moon';
}
export function holdStation(s: Story, id: ForceId, station: Station) {
  const ship = shipIn(s, id);
  if (!ship || ship.duty.kind === 'moon') return 'She is not under your command';
  return ship.station === station ? 'That is her station' : undefined;
}
const same = (a: Place, b: Place) => a.kind === b.kind && (a.kind !== 'guard' || a.claim === (b as typeof a).claim);
export function holdDuty(s: Story, f: StoryFacts, id: ForceId, duty: Duty) {
  const ship = shipIn(s, id);
  if (!ship || ship.duty.kind === 'moon') return 'She is not under your command';
  if (same(ship.duty, duty)) return duty.kind === 'form' ? 'She is with you' : 'She is ' + dutyWords(duty);
  if (ship.duty.kind === 'away') return 'She is away on assignment';
  if (ship.leg) return 'She is under way';
  if (duty.kind === 'guard' && !s.claims[duty.claim].supplied) return 'Supply the claim first';
  return f.world === 'ceres' ? undefined : 'Aurora must be at Ceres';
}

export function signalShip(s: Story, f: StoryFacts, id: ForceId): Story {
  const taken = joined(s).map((ship) => ship.station);
  const station = stations.find((place) => !taken.includes(place))!;
  const ship: StoryShip = { id, hull: 100, mended: f.now, station, duty: { kind: 'moon' } };
  const next = bound({ ...s, ships: [...s.ships, ship] }, f, id, { kind: 'form' }, f.lunar?.[id] ?? POST_KM * 2);
  const { due } = shipIn(next, id)!.leg!;
  return say(
    next,
    f.now,
    shipOf(id).name +
      ' answers. She takes the ' +
      stationNames[station].name.toLowerCase() +
      (station === 'port' || station === 'starboard' ? ' wing' : '') +
      ' in ' +
      span(due - f.now) +
      '.',
    'good',
  );
}
export function releaseShip(s: Story, f: StoryFacts, id: ForceId): Story {
  const next = bound(s, f, id, { kind: 'moon' }, f.lunar?.[id] ?? POST_KM * 2);
  return say(next, f.now, shipOf(id).name + ' is released to the lunar squadron.');
}
export function setFormation(s: Story, f: StoryFacts, formation: FormationId): Story {
  const next = { ...s, formation };
  return joined(s).length ? say(next, f.now, 'The task force is forming ' + phrase(formation) + '.') : next;
}
const phrase = (id: FormationId) => (id === 'line' ? 'line abreast' : 'a ' + formations[id].name.toLowerCase());
/** Give a ship a station. Whoever had it takes hers. */
export function setStation(s: Story, id: ForceId, station: Station): Story {
  const was = shipIn(s, id)!.station;
  return {
    ...s,
    ships: s.ships.map((ship) =>
      ship.id === id
        ? { ...ship, station }
        : ship.station === station && ship.duty.kind !== 'moon'
          ? { ...ship, station: was }
          : ship,
    ),
  };
}
export function setDuty(s: Story, f: StoryFacts, id: ForceId, duty: Duty): Story {
  return say(
    bound(s, f, id, duty),
    f.now,
    shipOf(id).name +
      (duty.kind === 'form'
        ? ' is coming back to Aurora.'
        : duty.kind === 'guard'
          ? ' is detached to stand over ' + claimOf(duty.claim).name + '.'
          : ' is detached to patrol the approaches.'),
  );
}

// ── The picture ─────────────────────────────────────────────────────────
export interface FleetView {
  formation: FormationId;
  // Places still open in the force.
  room: number;
  formed: boolean;
  ships: {
    id: ForceId;
    name: string;
    kind: string;
    note: string;
    skills: Record<Skill, number>;
    // Still on the Moon's own station, under command, or on her way back.
    state: 'lunar' | 'joined' | 'leaving';
    hull: number;
    fit: boolean;
    mends: number;
    station?: Station;
    duty?: Place;
    // Where she is in words, and the time left of a run.
    where: string;
    left?: number;
    signal?: string;
    release?: string;
    // Why she cannot be sent to each duty, where she cannot.
    recall?: string;
    patrol?: string;
    guard: Partial<Record<ClaimId, string>>;
  }[];
}
export function fleetView(s: Story, f: StoryFacts): FleetView {
  return {
    formation: s.formation,
    room: FORCE - joined(s).length,
    formed: formedUp(s),
    ships: squadron.map((ship) => {
      const own = shipIn(s, ship.id);
      const left = own?.leg && Math.max(0, own.leg.due - f.now);
      return {
        id: ship.id,
        name: ship.name,
        kind: ship.kind,
        note: ship.note,
        skills: ship.skills,
        state: !own ? 'lunar' : own.duty.kind === 'moon' ? 'leaving' : 'joined',
        hull: own?.hull ?? 100,
        fit: !own || fit(own),
        mends: own ? mending(s, own) : 0,
        station: own?.duty.kind === 'moon' ? undefined : own?.station,
        duty: own?.duty,
        where: !own
          ? 'On the lunar station'
          : own.leg
            ? own.duty.kind === 'form'
              ? 'Coming to her station'
              : own.duty.kind === 'moon'
                ? 'Going back to the Moon'
                : own.duty.kind === 'guard'
                  ? 'Making for ' + claimOf(own.duty.claim).name
                  : own.duty.kind === 'patrol'
                    ? 'Going out on patrol'
                    : 'Outbound'
            : own.duty.kind === 'form'
              ? 'On station'
              : dutyWords(own.duty).replace(/^./, (c) => c.toUpperCase()),
        left,
        signal: holdSignal(s, f, ship.id),
        release: holdRelease(s, f, ship.id),
        recall: holdDuty(s, f, ship.id, { kind: 'form' }),
        patrol: holdDuty(s, f, ship.id, { kind: 'patrol' }),
        guard: Object.fromEntries(claimIds.map((claim) => [claim, holdDuty(s, f, ship.id, { kind: 'guard', claim })])),
      };
    }),
  };
}
export const healthOf = (ship: StoryShip) => clamp(ship.hull / 100, 0, 1);
