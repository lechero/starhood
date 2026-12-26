// Fights "Shadow astern" many times without a screen and prints how it goes:
// one raider coming up from behind Windfall, with Ceres ahead. Run it after a
// change to her fit, to a raider or to a weapon:
//   node --import tsx scripts/uncharted-battle.ts [fights each]
//
// The ships, the sensors, the guns and the crews are the ones of the battle
// page (src/engine/vessel-battle.ts). What this script sets by hand:
//   - Windfall is the flagship's contact with a Magpie's length, hull points,
//     drive and magazines. A gunner fights her: she fires and dodges and holds
//     her course, as scripts/battle-scenarios.ts does for Aurora.
//   - A chain gun is flown as one rail battery with a belt of 30 rounds.
//   - A small shield soaks its 12 points (the strength of `shield-s`) once.
//   - The raider is a courier's hull with a pirate crew. Such a crew breaks
//     off at 65% of her hull, or when her belts are empty.
//   - A pirate crew of the battle page fires slugs only at 8% a round or
//     better, and a hull under 143 m never offers that: left to itself the
//     raider never opens fire on a Magpie. So here her gunner fires a salvo
//     every 45 s at anything inside a chain gun's 1,000 km, as Windfall's own
//     gunner does. The second table shows the fight with the crew left alone.
//   - A fight is lost when Windfall is down to the 10 hull points she limps
//     home on, and won when the raider is sunk or breaks off before that. It
//     is over too when both belts are empty, or she has gone by and is 5,000 km off.
// One thing the battle does not let a script set: every armed ship has one
// point defense channel, so the raider stops a missile now and then although
// her row on the card says she stops none.
import { Quaternion } from 'three';
import type { Vec3 } from '../src/lib/astro/kepler';
import { park, trialDay } from '../src/engine/battle-trials';
import { OrbitField } from '../src/engine/orbit-field';
import { mindOf } from '../src/engine/raid-command';
import { ShipSession } from '../src/engine/ship-session';
import { rangeTo, ratedG, VesselBattle, type FlagArmor, type Rack } from '../src/engine/vessel-battle';
import { classMetres } from '../src/lib/fitting/class-frames';
import { partById } from '../src/lib/fitting/components';
import { hullDrives } from '../src/lib/flight/ranges';
import { fightBase, LIMP_HULL, raiders } from '../src/lib/uncharted/raiders';
import { magpie } from '../src/lib/uncharted/ship';
import { lines } from '../src/lib/uncharted/upgrades';

const FIGHTS = Number(process.argv[2] ?? 40);
const BELT = 30;
/** Metres a chain gun reaches, and how far off a raider is gone. */
const REACH = 1_000_000,
  GONE = 5_000_000;
/** How the raider's guns are worked. */
interface Rules {
  /** Rounds in each of her belts. */
  belt: number;
  /** Her gunner fires inside 1,000 km whatever the odds. Off: the pirate crew of the battle page decides. */
  gunner: boolean;
}
const usual: Rules = { belt: BELT, gunner: true };
/** Battle time after which a fight counts as not ended. */
const LONGEST = 24 * 3600;
const LOOK = 20;

interface Fit {
  name: string;
  hull: number;
  g: number;
  guns: number;
  missiles: number;
  shield: number;
  /** Mounts in use, for the odds of the card. */
  mounts: number;
}
const light = partById('shield-s')?.effect;
const shield = light?.kind === 'shield' ? light.strength : 12;
const fits: Fit[] = [
  { name: 'Windfall, starting fit', hull: magpie.hullPoints, g: lines.drive.steps[0], guns: 1, missiles: 0, shield: 0, mounts: 2 },
  { name: 'Windfall, well fitted', hull: lines.frame.steps[2], g: lines.drive.steps[1], guns: 1, missiles: 4, shield, mounts: 3 },
];
const raider = raiders[0];

const shift = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** 200,000 km short of Ceres and closing on her at 3 km/s: Ceres is ahead, on +X. */
function ceresApproach() {
  const { ship } = new ShipSession(() => {}, trialDay);
  const { gravity } = ship;
  const index = gravity.layout.indexOf('ceres');
  const { elapsed } = ship.state;
  ship.setFlight(
    {
      position: shift(gravity.position(3 * index), [-200_000, 0, 0]),
      velocity: shift(gravity.velocity(3 * index, elapsed), [3, 0, 0]),
      elapsed,
      impact: null,
    },
    ship.fuel,
    null,
  );
  return new OrbitField(gravity.layout.system, ship.epoch, ship.state, new Quaternion(), ship.references);
}
// The battle keeps no dice, so the fights differ by how the raider comes up.
function dice(seed: number) {
  let a = (seed * 0x9e3779b1) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const magazine = (guns: number, missiles: number, belt = BELT): Rack => ({
  ammo: { Missiles: missiles, Torpedoes: 0, Slugs: guns * belt, Drones: 0, Wing: 0, Evade: 1 },
  ready: { Missiles: 0, Torpedoes: 0, Slugs: 0, Drones: 0, Wing: 0, Evade: 0 },
  guns,
  salvo: missiles || undefined,
});

type End = 'raider sunk' | 'raider driven off' | 'raider gave up' | 'Windfall beaten' | 'not ended';
interface Fight {
  end: End;
  won: boolean;
  /** Hull points left to each, and the minutes it took from the first shot. */
  hull: number;
  theirs: number;
  minutes: number;
  hits: number;
  taken: number;
}
function fightOnce(fit: Fit, seed: number, rules: Rules = usual): Fight {
  const game = new VesselBattle('eagle', ceresApproach());
  const [foe] = game.hostiles;
  const own = game.flag;
  game.units = [own, foe];
  const throwOf = dice(seed);
  const between = (lo: number, hi: number) => lo + (hi - lo) * throwOf();

  own.name = magpie.name;
  own.length = classMetres.Magpie;
  own.hp = own.maxHp = fit.hull;
  own.driveG = fit.g;
  own.deltaV = hullDrives.magpie.deltaV * 1000;
  own.rack = magazine(fit.guns, fit.missiles);
  own.mind = mindOf('fleet', game.time + between(0, LOOK));
  // The shield takes what it can before her plating does, once.
  let soak = fit.shield,
    points = fit.hull;
  const armor: FlagArmor = {
    strike({ damage }) {
      const stopped = Math.min(soak, damage);
      soak -= stopped;
      points = Math.max(0, points - (damage - stopped));
      return { hull: (100 * points) / fit.hull, note: stopped ? 'shield' : '' };
    },
  };
  game.armor = armor;

  foe.name = raider.name;
  foe.length = classMetres.Courier;
  foe.hp = foe.maxHp = raider.hull;
  foe.driveG = raider.drive;
  // She has been seen for hours, so she has nothing to hide: her radar is on from the start.
  foe.rack = { ...magazine(raider.guns, 0, rules.belt), fired: true };
  foe.docked = 0;
  foe.mind = mindOf('pirate', game.time + between(0, LOOK));
  // Astern of her and a little to one side, inside a chain gun's 1,000 km, and closing.
  park(game, foe, [-between(500, 950) * 1000, between(-250, 250) * 1000, between(-120, 120) * 1000], [between(150, 900), 0, 0]);
  game.tracks.acquire(foe, ratedG);
  game.tracks.observe(game.units, 0, ratedG);
  game.lock = foe.id;

  let end: End = 'not ended';
  let seen = 0,
    hits = 0,
    taken = 0,
    next = 0;
  while (game.battleTime < LONGEST) {
    game.advance(LOOK);
    for (const { kind, time, text } of game.log) {
      if (kind !== 'hit' || time <= seen) continue;
      if (text.startsWith(own.name)) taken++;
      else hits++;
    }
    seen = game.log.at(-1)?.time ?? seen;
    const range = rangeTo(own, foe),
      apart = [0, 1, 2].reduce((n, k) => n + (foe.position[k] - own.position[k]) * (foe.velocity[k] - own.velocity[k]), 0) > 0;
    const left = foe.rack!.ammo.Slugs;
    if (own.hp <= LIMP_HULL) end = 'Windfall beaten';
    else if (!foe.hp || game.result === 'Sector clear') end = 'raider sunk';
    else if (foe.mind?.stance === 'Break off' || game.result || (apart && range > GONE))
      end = foe.hp / foe.maxHp <= 0.65 ? 'raider driven off' : 'raider gave up';
    // Nobody has a round left that could change it.
    else if (left < 3 && own.rack!.ammo.Slugs < 3 && !own.rack!.ammo.Missiles && !game.units.some((u) => u !== own && u !== foe)) end = 'raider gave up';
    if (end !== 'not ended') break;
    if (rules.gunner && game.time >= next && range < REACH && left >= 3 && !game.blocked(foe, own, 'Slugs')) {
      game.salvo(foe, own, 'Slugs', 3 * raider.guns);
      next = game.time + 45;
    }
  }
  return {
    end,
    won: end !== 'Windfall beaten' && end !== 'not ended',
    hull: Math.round(own.hp),
    theirs: Math.round(foe.hp),
    minutes: game.battleTime / 60,
    hits,
    taken,
  };
}

const mean = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
const percent = (share: number) => Math.round(100 * share) + '%';
const cells = (row: (string | number)[]) => console.log(row.map((cell, i) => String(cell)[i ? 'padStart' : 'padEnd'](i ? 11 : 24)).join(''));
const ends: End[] = ['raider sunk', 'raider driven off', 'raider gave up', 'Windfall beaten', 'not ended'];
let open = 0;
function table(title: string, rules: Rules) {
  console.log('\n' + title);
  cells(['Fit', 'won', 'lost', 'open', 'win rate', 'hull left', 'of', 'if won', 'if lost', 'minutes', 'hits', 'taken']);
  const results = fits.map((fit) => {
    const fights = Array.from({ length: FIGHTS }, (_, i) => fightOnce(fit, i + 1, rules));
    const won = fights.filter((f) => f.won),
      lost = fights.filter((f) => f.end === 'Windfall beaten');
    open += fights.filter((f) => f.end === 'not ended').length;
    cells([
      fit.name,
      won.length,
      lost.length,
      fights.length - won.length - lost.length,
      percent(won.length / FIGHTS),
      mean(fights.map((f) => f.hull)).toFixed(0),
      fit.hull,
      mean(won.map((f) => f.hull)).toFixed(0),
      lost.length ? mean(lost.map((f) => f.hull)).toFixed(0) : '-',
      mean(fights.map((f) => f.minutes)).toFixed(1),
      mean(fights.map((f) => f.hits)).toFixed(1),
      mean(fights.map((f) => f.taken)).toFixed(1),
    ]);
    return { fit, fights, rate: won.length / FIGHTS };
  });
  cells(['  ended by', 'sunk', 'driven off', 'gave up', 'beaten', 'open']);
  for (const { fit, fights } of results) cells(['  ' + fit.name.replace('Windfall, ', ''), ...ends.map((end) => fights.filter((f) => f.end === end).length)]);
  return results;
}

console.log(`Shadow astern: ${raider.name} (${raider.hull} hull points, ${raider.drive} g, ${raider.guns} chain guns) comes up astern, Ceres ahead. ${FIGHTS} fights each.`);
const results = table(`1. Her gunner fires inside 1,000 km, ${BELT} rounds a belt`, usual);

console.log('\nHull points lost in a fight');
cells(['Fit', 'won: least', 'mean', 'most', 'lost: min', 'mean', 'most']);
for (const { fit, fights } of results) {
  const cost = (list: Fight[]) => list.map((f) => fit.hull - f.hull);
  const row = (list: number[]) => (list.length ? [Math.min(...list), mean(list).toFixed(0), Math.max(...list)] : ['-', '-', '-']);
  cells([fit.name, ...row(cost(fights.filter((f) => f.won))), ...row(cost(fights.filter((f) => f.end === 'Windfall beaten')))]);
}

// The odds the meeting card shows for the same two ships (src/lib/uncharted/raiders.ts, `answers`):
// her hull and guns against theirs by the rule itself, and then the crew's points
// (src/lib/uncharted/crew.ts, `fightPoints`): nobody at Tactical -15, her first officer of skill 2 +10.
// "off by" is the fight less the card with that officer, the card a new captain sees.
console.log('\nThe card against the fight');
cells(['Fit', 'us', 'them', 'card bare', 'no Tact.', 'Tact. 2', 'fight', 'off by']);
for (const { fit, rate } of results) {
  const us = fit.hull + 25 * 2 + (fit.mounts - 2) * 18,
    them = raider.hull + raider.guns * 30,
    bare = fightBase(us, them);
  const clamp = (p: number) => Math.max(5, Math.min(95, p));
  cells([fit.name, us, them, clamp(bare) + '%', clamp(bare - 15) + '%', clamp(bare + 10) + '%', percent(rate), Math.round(100 * rate) - clamp(bare + 10)]);
}

table('2. The pirate crew of the battle page left alone: she never finds a round worth firing', { belt: BELT, gunner: false });

// What makes it a risk: how much she can throw before her belts are empty.
console.log('\n3. Win rate by the rounds in each of her belts');
cells(['Rounds a belt', 'starting', 'well']);
for (const belt of [30, 45, 60, 90, 120])
  cells([
    belt,
    ...fits.map((fit) => percent(Array.from({ length: FIGHTS }, (_, i) => fightOnce(fit, i + 1, { belt, gunner: true })).filter((f) => f.won).length / FIGHTS)),
  ]);

console.log(open ? `\n${open} fights did not end in ${LONGEST / 3600} hours.` : '\nEvery fight came to an end.');
if (open) process.exitCode = 1;
