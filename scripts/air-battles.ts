// Plays the exercises of combat air control many times without a screen and
// prints how the fighters fare. Run it after a change to a fighter, a module
// of the weapons bays or the rules of release:
//   node --import tsx scripts/air-battles.ts [battles each] [exercise ...]
//
// Nobody leaves the fight to the pickets, and a flight sends four Eagles to them.
// A gunner has Aurora's own weapons, as in `battle-scenarios.ts`. The wing
// flies as the pilots see fit, or as the controller says: HANDS=Free,Hold,patient.
// CAPTAIN, FROM (the first seed), LONGEST (seconds) and RESULTS=1 narrow it down,
// so that parts can run beside each other.
import { castOf, exerciseById } from '../src/engine/battle-scenarios';
import { practice } from '../src/engine/battle-trials';
import { practiceArmor } from '../src/engine/practice-orbit';
import { mindOf } from '../src/engine/raid-command';
import type { VesselBattle } from '../src/engine/vessel-battle';

type Captain = 'nobody' | 'flight' | 'gunner';
/** Who releases the weapons. The first three only set the rule for the wing. A
 * patient controller holds, and launches each round by hand when the shot is
 * good. An eager one launches as soon as there is any chance at all. */
type Hands = 'Free' | 'Tight' | 'Hold' | 'patient' | 'eager';
const BATTLES = Number(process.argv[2] ?? 20);
const wanted = process.argv.slice(3);
const ids = wanted.length ? wanted : ['scramble', 'falcon-screen', 'carrier-strike'];
const longest = Number(process.env.LONGEST ?? 4 * 3600);
const from = Number(process.env.FROM ?? 1);
const captains = process.env.CAPTAIN ? [process.env.CAPTAIN as Captain] : (['nobody', 'gunner'] as Captain[]);

const hands = (process.env.HANDS ?? 'Free').split(',') as Hands[];

/** One look of a controller who launches by hand, as the card lets him. */
function tap(game: VesselBattle, floor: number) {
  const ours = game.units.filter((u) => u.friendly && u.kind === 'Fighter' && u.hp > 0);
  const foes = game.contacts.filter((u) => !u.friendly && u.kind === 'Fighter' && u.hp > 0);
  for (const u of ours)
    for (const module of new Set((u.stores ?? []).map((s) => s.module))) {
      const shots = foes
        .filter((foe) => game.units.filter((r) => r.shot && r.target === foe.id).length < Math.ceil(foe.hp / 12))
        .map((foe) => ({ foe, aim: game.air.best([u.id], foe, module).aim }))
        .filter(({ aim }) => !aim.why && aim.chance >= floor)
        .sort((a, b) => b.aim.chance - a.aim.chance);
      if (shots[0]) game.air.launch([u.id], shots[0].foe.id, module);
    }
}

function fly(id: string, seed: number, captain: Captain, hand: Hands) {
  const exercise = exerciseById(id)!;
  const { game, session } = practice(exercise.location);
  const wear = practiceArmor(game, session);
  game.scenario = castOf(exercise);
  game.assemble();
  game.engage(exercise.start, seed);
  if (captain === 'gunner') game.flag.mind = mindOf('fleet', game.time);
  if (captain === 'flight') game.deck?.launch('eagles', false, 0);
  game.air.tell({ rule: hand === 'patient' || hand === 'eager' ? 'Hold' : hand });
  const seen = { ours: new Set<number>(), theirs: new Set<number>() };
  const count = (g: VesselBattle, friendly: boolean) =>
    g.units.filter((u) => u.kind === 'Fighter' && u.friendly === friendly && u.hp > 0);
  let first: number | undefined, last: number | undefined;
  let fell = 0;
  let missing = 0;
  let launched = 0;
  const shots = new Set<number>();
  let before = { ours: count(game, true), theirs: count(game, false) };
  for (const u of before.ours) seen.ours.add(u.id);
  for (const u of before.theirs) seen.theirs.add(u.id);
  const ships = game.units.filter((u) => u.kind === 'Ship' && u.friendly).length;
  while (!game.result && game.battleTime < longest) {
    const near = game.units.some((u) => !u.friendly && u.kind === 'Fighter');
    const step = near ? 1 : 10;
    if (near && (hand === 'patient' || hand === 'eager')) tap(game, hand === 'patient' ? 0.6 : 0.1);
    game.advance(step);
    wear(step);
    for (const u of game.units)
      if (u.kind !== 'Fighter' && u.launcher && !shots.has(u.id) && seen.ours.has(u.launcher)) {
        shots.add(u.id);
        launched++;
      }
    if (game.result) break;
    const now = { ours: count(game, true), theirs: count(game, false) };
    for (const u of now.ours) seen.ours.add(u.id);
    for (const u of now.theirs) seen.theirs.add(u.id);
    const gone = before.theirs.filter((u) => !now.theirs.some((n) => n.id === u.id)).length;
    missing += before.ours.filter(
      (u) => !now.ours.some((n) => n.id === u.id) && !game.deck?.slots.some((s) => s.rig.name === u.name && s.hp),
    ).length;
    if (gone) {
      first ??= game.battleTime;
      last = game.battleTime;
      fell += gone;
    }
    before = now;
    if (captain === 'gunner' && game.ammo.Wing && now.theirs.length) game.deck?.launch('eagles', true);
  }
  return {
    result: game.result || 'Unfinished',
    won: +(game.result === 'Sector clear'),
    held: +(game.flag.hp > 0),
    seconds: game.battleTime,
    ours: seen.ours.size,
    lost: missing,
    theirs: seen.theirs.size,
    fell,
    first,
    last,
    launched,
    ships: ships - game.units.filter((u) => u.kind === 'Ship' && u.friendly && u.hp > 0).length,
  };
}

const row = (cells: (string | number)[]) =>
  console.log(cells.map((c, i) => String(c)[i ? 'padStart' : 'padEnd'](i ? 9 : 16)).join(''));
row([
  'Exercise',
  'captain',
  'hands',
  'won',
  'held',
  'seconds',
  'shortest',
  'longest',
  'ours',
  'lost',
  'theirs',
  'fell',
  'first',
  'last',
  'rounds',
  'ships',
  'open',
]);
for (const id of ids)
  for (const [captain, hand] of captains.flatMap((c) => hands.map((h) => [c, h] as const))) {
    const list = Array.from({ length: BATTLES }, (_, i) => fly(id, from + i, captain, hand));
    const mean = (of: (t: (typeof list)[number]) => number | undefined) => {
      const known = list.map(of).filter((n) => n !== undefined);
      return known.length ? known.reduce((a, b) => a + b, 0) / known.length : NaN;
    };
    row([
      id,
      captain,
      hand,
      Math.round(100 * mean((t) => t.won)) + '%',
      Math.round(100 * mean((t) => t.held)) + '%',
      mean((t) => t.seconds).toFixed(0),
      Math.min(...list.map((t) => t.seconds)).toFixed(0),
      Math.max(...list.map((t) => t.seconds)).toFixed(0),
      mean((t) => t.ours).toFixed(1),
      mean((t) => t.lost).toFixed(1),
      mean((t) => t.theirs).toFixed(1),
      mean((t) => t.fell).toFixed(1),
      mean((t) => t.first).toFixed(0),
      mean((t) => t.last).toFixed(0),
      mean((t) => t.launched).toFixed(1),
      mean((t) => t.ships).toFixed(1),
      list.filter((t) => t.result === 'Unfinished').length,
    ]);
    if (process.env.RESULTS) console.log('  ' + list.map((t) => t.result + ' ' + t.seconds.toFixed(0)).join(' | '));
  }
