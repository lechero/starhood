import type { Vec3 } from '../astro/kepler';
import { ENGINES } from '../flight/ranges';
import { random } from '../world/random';
import { battleOf, type Battle, type Gun } from './battle';
import { aimAt, beamMeets, courseMeets, finds, linkAim, mindAt, strainOf } from './clash';
import { partById, rounds, type Ammo } from './components';
import { totals, type Loadout } from './hardpoints';
import { cold, COLD, seenAt, sentAt, shotHeat, SWEEP, warm } from './heat';
import type { Ship } from './locker';

// Two fitted ships fight, second by second. It is small on purpose: it says
// which fit is better and whether a part earns its mount, and scripts/balance.ts
// reads it a few hundred thousand times. Nothing in live play is settled here.
// The figures of a part come from battle.ts and its ranges from
// lib/flight/ranges.ts. The constants below are the rest, and all are ours.
// The reach of a sensor and a baffle on a drive do not count here: a head start of a minute
// changed nothing. A sensor pod that lays the guns does.

/** Points of hull in a ship of 300 m. It goes with the root of the length, so two slugs in one hole end a battleship. */
const HULL = 150;
/** Thrust of a ship of 300 m as built, in km/s². Longer ships have less, with the root of their length. */
const THRUST = 0.01;
/** Kilometres a second at which that ship opens or closes the range. Both arrive at speed. */
const RUN = 30;
/** Degrees a second at which that ship turns. A ship three times the length takes three times as long. */
const TURN = 2;
/** Inside this many kilometres the quicker ship flies round the other one, and stays where her guns are not. */
const ROUND = 100;
/** The field leans to the bow: a hit from dead ahead takes this much less of it, and one from dead astern this much more. */
const LEAN = 0.2;
/** Heavy slugs wait until the field is down to this share, as long as other guns can wear it down. */
const HOLD = 0.3;
/** Seconds after which nobody saves her only torpedo any longer. */
const PATIENCE = 300;
/** Seconds that a hole stays open, and what the next heavy slug through it is worth: it reaches the reactor. */
const HOLE = 60,
  DEEP = 3;
/** The best crew at point blank lands this share of its shots. */
const AIM = 0.8;
/** The chance that a beam stops the missile it was given. */
const STOP = 0.85;
/** The chance that a seeker stays with a ship of 300 m as built. A quicker ship shakes off more of them. */
const CATCH = 0.5;
/** What noise on every band takes from the aim of a gun, as a share of what it takes from a seeker. */
const BLUR = 0.25;
/** A field that climbs draws this many times its power. The guns go short while it does. */
const SURGE = 3;
/** The share of her power that a ship puts in her drive while she changes the range. */
const DRIVE = 0.1;
/** Seconds after which both break off. The one with less hull left has lost. */
export const LONGEST = 1800;
/** Where a ship that strikes and leaves goes to cool down: outside the reach of every gun and out of sight. */
const AWAY = 100_000;
/** The share of her room for heat below which she comes back. */
const RESTED = 0.05;
/** The ranges a captain weighs, in kilometres. The first is as near as ships come. */
const STATIONS = [5, 300, 1000, 3000, 8000, 20_000];

export type Fighter = {
  ship: Pick<Ship, 'frame' | 'standard'>;
  /** Her standard one when absent. */
  loadout?: Loadout;
  /** Where the other ship lies as she sees it, in her own axes. Dead ahead when absent. */
  view?: Vec3;
  /** A friend near by who does not shoot. With a link aboard both, they aim by one map. */
  friend?: Pick<Battle, 'links'>;
  /** She fires until her heat would show, slips away to cool and comes back. Only a ship under a skin can. */
  strikes?: boolean;
};
export type Duel = {
  /** Null when both are gone, or when both break off with the same share of hull. */
  winner: 0 | 1 | null;
  seconds: number;
  /** The share of each hull that is left. */
  left: [number, number];
};

const DEG = Math.PI / 180;
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (v: Vec3): Vec3 => {
  const d = Math.hypot(...v) || 1;
  return [v[0] / d, v[1] / d, v[2] / d];
};
/** A turret cannot shoot through the deck it stands on. */
const bears = (gun: Gun, view: Vec3) =>
  dot(gun.facing, view) >= Math.cos(gun.arc * DEG) && (gun.arc < 10 || dot(gun.up, view) >= -0.1);
/** A missile leaves by its door. It turns to either side, and never right round over the hull. */
const opens = (door: Vec3, view: Vec3) => dot(door, view) >= -0.1;
/** One view turned towards another, by no more than an angle. */
function turned(from: Vec3, to: Vec3, most: number): Vec3 {
  const angle = Math.acos(Math.min(1, Math.max(-1, dot(from, to))));
  if (angle <= most) return to;
  // From dead astern every way round is as good. Take the one over the deck.
  const side = unit(to.map((v, i) => v - from[i] * dot(from, to)) as Vec3);
  const way: Vec3 = Math.hypot(...side) > 0.5 ? side : Math.abs(from[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  return unit(from.map((v, i) => v * Math.cos(most) + way[i] * Math.sin(most)) as Vec3);
}
/** Every way to face an enemy that is worth a thought: the axes and the corners between them. */
const aspects: Vec3[] = [1, 0, -1].flatMap((x) =>
  [0, 1, -1].flatMap((y) => [0, 1, -1].filter((z) => x || y || z).map((z) => unit([x, y, z]))),
);

const heavy = (gun: Gun) => gun.armor > gun.shield;
const pace = (gun: Gun) => (gun.damage * (gun.shield + gun.armor)) / 2 / gun.cycle;
/**
 * Kilometres a second of each round on its way to the other ship. Mines and
 * boarding drones wait for a ship to come to them, counter missiles meet other
 * missiles, and shells leave a gun. None of those is fired at a ship here.
 */
const engines: Record<Ammo, number | undefined> = {
  missile: ENGINES.missile.speed,
  'missile-hawk': ENGINES.missile.speed,
  'missile-dart': ENGINES.missile.speed / 2,
  'missile-nuclear': ENGINES.missile.speed,
  'missile-singularity': ENGINES.missile.speed,
  torpedo: ENGINES.torpedo.speed,
  'swarm-dart': ENGINES.missile.speed,
  'strike-drone': ENGINES.drone.speed,
  slug: undefined,
  sabot: undefined,
  ball: undefined,
  incendiary: undefined,
  'mine-seeker': undefined,
  'mine-emp': undefined,
  'mine-tactical': undefined,
  'counter-missile': undefined,
  'drone-ripper': undefined,
};

function muster({ ship, loadout = ship.standard, view = [1, 0, 0], friend, strikes }: Fighter, roll: () => number) {
  const { frame } = ship;
  const battle = battleOf(ship, loadout);
  const sum = totals(frame, loadout, partById);
  const drawn = (family: string) =>
    Object.values(loadout.fit).reduce((n, id) => {
      const part = partById(id);
      return part?.family === family ? n + part.power : n;
    }, 0);
  const nimble = battle.pull * Math.sqrt(300 / frame.length);
  const hull = HULL * Math.sqrt(frame.length / 300);
  const launchers = battle.launchers
    .filter((l) => engines[l.rounds[0]])
    .map((l) => ({ ...l, door: frame.hardpoints.find((p) => p.id === l.mount)!.facing }));
  const best = (list: Gun[]) =>
    aspects.reduce(
      (top, a) => {
        const worth = list.reduce((n, g) => (bears(g, a) ? n + pace(g) : n), 0);
        return worth > top.worth ? { worth, view: a } : top;
      },
      { worth: 0, view: unit(view) },
    );
  return {
    battle,
    friend,
    strikes: !!strikes && (battle.heat?.cloak ?? 0) > 0.5,
    away: false,
    length: frame.length / 1000,
    whole: hull,
    hull,
    shield: battle.shield.strength,
    /** What one of several fields holds, or nothing where there is only one. */
    layer: battle.shield.layers ? battle.shield.strength / battle.shield.layers : 0,
    tiles: battle.tiles?.count ?? 0,
    /** Heat that a ship with a skin or a bank keeps inside, and how tired her captain is. */
    warmth: cold,
    strain: 0,
    /** Until when she is heard after a sweep, holds what a sweep or a probe found, and flies on her burner. */
    heard: -1,
    holds: -1,
    burns: -1,
    probes: battle.probes ?? 0,
    burner: battle.burner,
    /** When the field starts to climb again after it broke. */
    back: 0,
    hole: -Infinity,
    view: unit(view),
    /** The side she would rather show: where most of her guns bear. */
    show: best(battle.guns).view,
    nimble,
    turn: (TURN * DEG * battle.pull * 300) / frame.length,
    supply: sum.supply,
    draw: sum.power,
    field: drawn('shield'),
    arms: battle.guns.reduce((n, g) => n + partById(g.part)!.power, 0),
    // Nothing is laid and charged when a fight begins: each mount needs some part of its cycle.
    guns: battle.guns.map((gun) => ({ gun, ready: roll() * gun.cycle, row: 0, run: 0 })),
    tubes: launchers.map((l) => ({ ...l, ready: roll() * l.cycle, left: l.holds })),
    /** Rounds in the magazines, for whichever launcher is empty first. */
    spare: battle.missiles - battle.launchers.reduce((n, l) => n + l.holds, 0),
    decoys: battle.decoys,
    inbound: [] as { at: number; count: number; round: Ammo; meets: number; seen: number }[],
  };
}
type Party = ReturnType<typeof muster>;

/** The chance that a shot lands: the longer it flies, the farther the target has moved aside. */
function hits(gun: Gun, range: number, target: Party) {
  if (range > gun.reach) return 0;
  // Everybody sees a beam charge, and what is quick steps aside.
  if (gun.charge) return beamMeets(target.length * 1000, range, gun.reach, true);
  const flight = gun.speed ? range / gun.speed : 0;
  const aside = (THRUST * target.nimble * flight ** 2) / 2;
  return AIM / (1 + (aside / target.length) ** 2);
}
/** What her guns do to the other ship at a range, beyond what that one's field makes good. */
const harm = (by: Party, to: Party, range: number) =>
  Math.max(
    0,
    by.battle.guns.reduce((n, g) => (bears(g, by.show) ? n + pace(g) * hits(g, range, to) : n), 0) -
      to.battle.shield.climb,
  );
/**
 * The range where she gives the most for what she takes. She came to fight, so
 * a place where she does no harm is no answer. With no such range she goes near.
 */
const station = (me: Party, them: Party) =>
  STATIONS.map((r) => ({ r, gain: harm(me, them, r) / (harm(them, me, r) + 0.1) })).reduce((a, b) =>
    b.gain > a.gain ? b : a,
  ).r;

/** What gives her away beside her heat. A field that climbs lights up, and a sweep is heard. */
const shown = (p: Party, now: number) => ({
  loud: p.shield < p.battle.shield.strength,
  sweeps: now < p.heard,
});
/** Whether a ship that breaks off is out of sight. */
const gone = (p: Party, range: number, now: number) =>
  p.away && range > seenAt(p.battle.heat!, p.warmth, shown(p, now));

/** One hit. What the field cannot hold goes on into the hull. */
function strike(
  target: Party,
  now: number,
  damage: number,
  shield: number,
  armor: number,
  slug: boolean,
  missile = false,
) {
  let share = 1;
  if (target.shield > 0) {
    const worth = damage * shield * (1 - LEAN * target.view[0]);
    // Of several fields only the outer one takes the hit, whatever it is worth.
    const outer = target.layer && (target.shield % target.layer || target.layer);
    if (outer && worth >= outer) {
      target.shield = Math.max(0, target.shield - outer);
      if (!target.shield) target.back = now + target.battle.shield.reboot * (1 - target.battle.mind.repair);
      return;
    }
    if (worth < target.shield) {
      target.shield -= worth;
      return;
    }
    share = worth ? 1 - target.shield / worth : 0;
    target.shield = 0;
    target.back = now + target.battle.shield.reboot * (1 - target.battle.mind.repair);
  }
  const deep = slug && now < target.hole + HOLE;
  if (slug) target.hole = now;
  // A tile bursts under a missile and takes its part of it. Slugs go through.
  const tile = !slug && missile && target.tiles > 0;
  if (tile) target.tiles--;
  const cut = tile ? target.battle.tiles!.cut : 0;
  target.hull -= damage * share * armor * (1 - target.battle.cut) * (1 - cut) * (deep ? DEEP : 1);
}

/** Fight it out from a range in kilometres. The same seed gives the same fight. */
export function duel(fighters: readonly [Fighter, Fighter], range: number, seed: string): Duel {
  const roll = random(seed);
  const parties = [muster(fighters[0], roll), muster(fighters[1], roll)] as const;
  const places = [station(parties[0], parties[1]), station(parties[1], parties[0])];
  let now = 0;
  for (; now < LONGEST && parties.every((p) => p.hull > 0); now++) {
    for (const me of parties)
      if (me.strikes) {
        const full = me.warmth.heat / me.battle.heat!.room;
        me.away = me.away ? full > RESTED : full > COLD;
      }
    // Once she has slipped away nobody knows where to go or where to shoot.
    const lost = parties.map((_, i) => gone(parties[1 - i], range, now));
    const wanted = parties.map((p, i) => (p.away ? AWAY : lost[i] ? range : places[i]));
    const moving = parties.map((p, i) => Math.abs(range - wanted[i]) > 1);
    const shift = parties.reduce((n, p, i) => (moving[i] ? n + Math.sign(wanted[i] - range) * RUN * p.nimble : n), 0);
    // Neither runs past the place that she was making for.
    const goal = shift < 0 ? Math.min(...wanted) : Math.max(...wanted);
    range = Math.max(
      STATIONS[0],
      shift < 0 ? Math.max(goal, range + shift) : Math.min(Math.max(goal, range), range + shift),
    );

    const blows: (() => void)[] = [];
    for (const [i, me] of parties.entries()) {
      const them = parties[1 - i];
      if (now >= me.back) me.shield = Math.min(me.battle.shield.strength, me.shield + me.battle.shield.climb);
      const salvos = me.inbound.filter((s) => s.at <= now);
      if (salvos.length) {
        me.inbound = me.inbound.filter((s) => s.at > now);
        // The burner is good for one run, and this is what it is for.
        if (me.burner) {
          me.burns = now + me.burner.seconds;
          me.burner = undefined;
        }
        const quick = me.nimble * (now < me.burns ? me.battle.burner!.times : 1);
        for (const { count, round, meets, seen } of salvos) {
          let beams = me.battle.stops * (1 + mindAt(me.battle, me.strain).defense),
            through = 0;
          for (let n = 0; n < count; n++) {
            if (beams >= 1 && beams-- && roll() < STOP * seen) continue;
            // On a set course nothing turns after her, and no decoy leads it astray.
            if (meets) {
              if (roll() < meets) through++;
              continue;
            }
            if (roll() > ((CATCH * (rounds[round].agile ?? 1)) / quick) * (1 - (me.battle.jams ?? 0))) continue;
            if (me.decoys > 0 && me.decoys--) continue;
            through++;
          }
          const { damage, shield, armor } = rounds[round];
          for (; through > 0; through--) blows.push(() => strike(me, now, damage, shield, armor, false, true));
        }
      }
      const held = range < ROUND && them.turn > me.turn ? them.turn : 0;
      me.view = turned(me.view, me.show, Math.max(0, me.turn - held));
      // The field and the drive take what they need. The guns charge with the rest.
      const climbing = me.shield < me.battle.shield.strength ? (SURGE - 1) * me.field : 0;
      const rest = me.supply - (me.draw - me.arms) - climbing - (moving[i] ? DRIVE * me.supply : 0);
      const charge = me.arms ? Math.min(1, Math.max(0, rest / me.arms)) : 1;
      me.strain += strainOf(1, me.shield < me.battle.shield.strength, false);
      const { aim } = mindAt(me.battle, me.strain);
      const sure = (1 + aim + (me.battle.lays ?? 0) + linkAim(me.battle, me.friend, them.battle, range)) *
        aimAt(me.battle, them.battle) * (1 - BLUR * (them.battle.jams ?? 0));
      const quiet = me.away || lost[i];
      let shots = 0;
      const worn = them.shield <= HOLD * them.battle.shield.strength;
      const bearing = me.guns.filter(({ gun }) => range <= gun.reach && bears(gun, me.view));
      const wears = !worn && bearing.some(({ gun }) => !heavy(gun) && hits(gun, range, them) > 0.3);
      for (const mount of bearing) {
        const { gun } = mount;
        if (now < mount.ready || (wears && heavy(gun)) || !charge || me.warmth.waits || quiet) continue;
        const chance = hits(gun, range, them);
        // Nobody wastes a slug on a target that will be gone.
        if (chance < 0.05) continue;
        if (now > mount.ready + gun.cycle) mount.row = mount.run = 0;
        let wait = (gun.cycle + gun.slows * mount.row++) / charge;
        mount.run += gun.cycle;
        if (gun.rest && mount.run >= gun.rest) {
          wait += gun.rest;
          mount.run = 0;
        }
        mount.ready = now + wait;
        shots += shotHeat(gun.part);
        if (roll() < chance * sure) blows.push(() => strike(them, now, gun.damage, gun.shield, gun.armor, heavy(gun)));
      }
      for (const tube of me.tubes) {
        if (now < tube.ready || range > (tube.reach ?? Infinity)) continue;
        if (!opens(tube.door, me.view) || me.warmth.waits || quiet) continue;
        // Whoever has one torpedo keeps it until the field is down, as long as her guns can see to that.
        if (tube.holds === 1 && tube.rounds[0] === 'torpedo' && !worn && bearing.length && now < PATIENCE) continue;
        // A seeker needs something to hold on to. A field under fire lights up, and then it has that.
        const { heat } = them.battle;
        const way = heat && now >= me.holds ? sentAt(heat, them.warmth, range, shown(them, now)) : 'lock';
        let meets = 0;
        if (way !== 'lock') {
          // A probe looks without a sound. A sweep finds her too, and tells everybody who made it.
          if (me.probes > 0) me.probes--;
          else if (finds(me.battle, range)) me.heard = now + SWEEP;
          // Without a lock a crew that sees her draws a line and lets go.
          else if (way) meets = courseMeets(them.length * 1000, range);
          else continue;
          if (!meets) me.holds = now + SWEEP;
        }
        const fresh = Math.min(me.spare, Math.max(0, tube.tubes - tube.left));
        const count = Math.min(tube.tubes, tube.left + fresh);
        if (!count) continue;
        me.spare -= fresh;
        tube.left += fresh - count;
        tube.ready = now + tube.cycle;
        const [round] = tube.rounds;
        them.inbound.push({ at: now + range / engines[round]!, count, round, meets, seen: tube.seen ?? 1 });
        shots += shotHeat(tube.part);
      }
      if (me.battle.heat) me.warmth = warm(me.battle.heat, me.warmth, 1, shots);
    }
    // Both fire before either counts what it cost.
    for (const blow of blows) blow();
  }
  const [a, b] = parties.map((p) => Math.max(0, p.hull / p.whole));
  return { winner: a === b ? null : a > b ? 0 : 1, seconds: now, left: [a, b] };
}
