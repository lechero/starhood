import { expect, it } from 'vitest';
import type { Vec3 } from '../../lib/astro/kepler';
import { CRAFT_TRACK, KNIFE_RANGE, UMBRELLA_RANGE } from '../../lib/flight/ranges';
import { castOf, exerciseById } from '../battle-scenarios';
import { duel, openSpace, practice } from '../battle-trials';
import { FIRE } from '../craft/bays/timeline';
import { ratedG, type Unit, type VesselBattle } from '../vessel-battle';
import { moduleOf } from './stores';
import { burst, cold, oddsWords, secondsFor, tenths, weaponRings } from './weapons';

const km = 1000;
/** Far from every ship, so that only what the craft do counts. */
function field() {
  const { game, rook } = duel(openSpace(), [9e6, 0, 0]);
  const middle = game.flag.position.map((x, i) => x + (i === 1 ? 4e6 : 0)) as Vec3;
  const craft = (name: string, friendly: boolean, at: Vec3, modules: string[], velocity: Vec3 = [0, 0, 0]) => {
    const unit = game.create(
      name,
      friendly ? 'eagle' : ({ hull: 'jung', span: 14 } as never),
      'Fighter',
      friendly,
      middle.map((x, i) => x + at[i]) as Vec3,
      game.flag.velocity.map((x, i) => x + velocity[i]) as Vec3,
      24,
    );
    unit.deltaV = 5000;
    unit.stores = modules.map((module, i) => ({
      bay: 'bay-' + i,
      module,
      left: moduleOf(module)!.holds,
      ready: 0,
    }));
    unit.nextFire = Infinity;
    if (!friendly) game.tracks.acquire(unit, ratedG);
    return unit;
  };
  /** Put the ship of theirs somewhere off the middle of the field. */
  const place = (at: Vec3) => {
    game.commit();
    rook.position = middle.map((x, i) => x + at[i]) as Vec3;
    rook.velocity = [...game.flag.velocity];
    rook.hp = rook.maxHp = 5000;
    game.tracks.acquire(rook, ratedG);
  };
  game.tracks.observe(game.units, 0, ratedG);
  return { game, rook, craft, middle, place };
}
const rounds = (game: VesselBattle, by?: Unit) => game.units.filter((u) => u.shot && (!by || u.launcher === by.id));
function run(game: VesselBattle, seconds: number, until: () => boolean = () => false) {
  for (let t = 0; t < seconds && !until(); t += 0.5) {
    // Guns stay quiet here. These tests are about what is in the bays.
    for (const u of game.units) if (u.kind === 'Fighter') u.nextFire = Infinity;
    game.advance(0.5);
  }
}

// ── The eight modules ──────────────────────────────────────────────────────

it('opens the doors, drops a missile, lights it and hits with it', () => {
  const { game, craft } = field();
  const eagle = craft('Eagle', true, [0, 0, 0], ['bay-rack']);
  const jung = craft('Jung', false, [60 * km, 0, 0], []);
  game.air.rule = 'Hold';
  const start = game.time;
  expect(game.air.launch([eagle.id], jung.id, 'bay-rack')).toBe('');
  const [store] = eagle.stores!;
  expect(store.opened).toBeCloseTo(start, 1);
  expect(store.left).toBe(2);
  expect(rounds(game)).toHaveLength(0);
  run(game, 10, () => rounds(game).length > 0);
  const [missile] = rounds(game);
  expect(store.fired! - store.opened!).toBeCloseTo(FIRE, 1);
  expect(store.left).toBe(1);
  expect(missile.launcher).toBe(eagle.id);
  expect(missile.ignition).toBe(cold.missile);
  expect(missile.shot).toMatchObject({ bay: 'bay-0', module: 'bay-rack', count: 1, called: true });
  run(game, 60, () => !rounds(game).length);
  expect(game.log.some((e) => e.text.includes(missile.name))).toBe(true);
});
it('sends two from a rotary launcher in one opening', () => {
  const { game, craft } = field();
  const eagle = craft('Eagle', true, [0, 0, 0], ['bay-rotary']);
  craft('Jung', false, [60 * km, 0, 0], []);
  run(game, 4);
  expect(rounds(game, eagle)).toHaveLength(2);
  expect(eagle.stores![0].left).toBe(moduleOf('bay-rotary')!.holds - 2);
});
it('throws darts as one wave, for close work', () => {
  const { game, craft } = field();
  const eagle = craft('Eagle', true, [0, 0, 0], ['bay-swarm']);
  const jung = craft('Jung', false, [25 * km, 0, 0], []);
  const swarm = moduleOf('bay-swarm')!;
  run(game, 4);
  const [wave, ...more] = rounds(game, eagle);
  expect(more).toHaveLength(0);
  expect(wave.shot!.count).toBe(swarm.each);
  expect(eagle.stores![0].left).toBe(swarm.holds - swarm.each);
  const far = game.air.aim(eagle, swarm, craft('Far', false, [150 * km, 0, 0], []));
  const near = game.air.aim(eagle, swarm, jung);
  expect(near.chance).toBeGreaterThan(far.chance);
});
it('lets a torpedo go cold, close to a ship, and only at a ship', () => {
  const { game, rook, craft, place } = field();
  const torpedo = moduleOf('bay-torpedo')!;
  place([15 * km, 0, 0]);
  const bomber = craft('Eagle', true, [0, 0, 0], ['bay-torpedo'], [1300, 0, 0]);
  const close = game.air.aim(bomber, torpedo, rook);
  expect(close.why).toBeUndefined();
  expect(close.chance).toBeGreaterThan(0.3);
  game.air.launch([bomber.id], rook.id, 'bay-torpedo');
  run(game, 4, () => rounds(game).length > 0);
  const [round] = rounds(game);
  expect(round.kind).toBe('Torpedo');
  expect(round.ignition).toBe(cold.torpedo);
  expect(round.shot!.seen).toBeLessThan(1);
  place([40_000 * km, 0, 0]);
  expect(game.air.aim(bomber, torpedo, rook).why).toBe('Too far');
});
it('fires a rail pod and a lance again and again, without a round in the air', () => {
  const { game, rook, craft, place } = field();
  place([30 * km, 0, 0]);
  game.air.rule = 'Hold';
  for (const module of ['bay-railpod', 'bay-lance']) {
    const eagle = craft('Eagle ' + module, true, [0, 0, 0], [module]);
    const before = rook.hp;
    const m = moduleOf(module)!;
    let shots = 0;
    for (let i = 0; i < 6; i++) {
      if (!game.air.launch([eagle.id], rook.id, module)) shots++;
      run(game, m.cycle + 9);
    }
    expect(shots, module).toBeGreaterThan(3);
    expect(rook.hp, module).toBeLessThan(before);
    expect(eagle.stores![0].left, module).toBe(1);
    expect(rounds(game), module).toHaveLength(0);
    eagle.hp = 0;
  }
});
it('turns a missile away with a flare and blunts others with a jammer', () => {
  const { game, craft } = field();
  const jung = craft('Jung', false, [0, 0, 0], ['bay-rack']);
  const eagle = craft('Eagle', true, [60 * km, 0, 0], ['bay-decoy']);
  const plain = craft('Plain', true, [60 * km, 5 * km, 0], []);
  const rack = moduleOf('bay-rack')!;
  run(game, 1, () => game.tracks.held(eagle) && game.tracks.held(plain));
  expect(game.air.aim(jung, rack, eagle).chance).toBeLessThan(game.air.aim(jung, rack, plain).chance);
  plain.hp = 0;
  run(game, 90, () => game.log.some((e) => e.text.includes('throws a flare')));
  expect(rounds(game).some((r) => r.shot!.lured)).toBe(true);
  expect(eagle.stores![0].left).toBe(moduleOf('bay-decoy')!.holds - 1);
  const hp = eagle.hp;
  run(game, 12, () => !rounds(game).some((r) => r.shot!.lured));
  expect(eagle.hp).toBe(hp);
});
it('sees farther and aims better with a sensor pod', () => {
  const { game, craft } = field();
  const jung = craft('Jung', false, [60 * km, 0, 0], []);
  const plain = craft('Plain', true, [0, 0, 0], ['bay-rack']);
  const scout = craft('Scout', true, [0, 0, 0], ['bay-rack', 'bay-recon']);
  const rack = moduleOf('bay-rack')!;
  expect(game.air.aim(scout, rack, jung).chance).toBeGreaterThan(game.air.aim(plain, rack, jung).chance);
  expect(burst(scout, jung)).toBeGreaterThan(burst(plain, jung));
});

// ── What the controller says ───────────────────────────────────────────────

it('shoots on Free, waits for a reason on Tight and for the controller on Hold', () => {
  const fired = (rule: 'Free' | 'Tight' | 'Hold', attack = false, shotAtUs = false) => {
    const { game, craft } = field();
    const eagle = craft('Eagle', true, [0, 0, 0], ['bay-rack']);
    const jung = craft('Jung', false, [60 * km, 0, 0], []);
    game.air.tell({ rule });
    if (attack) {
      game.commands.select([eagle.id]);
      expect(game.commands.issue({ kind: 'Attack', target: jung.id })).toBeTruthy();
    }
    if (shotAtUs) game.air.shotAt(jung, eagle);
    run(game, 6);
    return rounds(game, eagle).length > 0;
  };
  expect([fired('Free'), fired('Tight'), fired('Hold')]).toEqual([true, false, false]);
  expect([fired('Tight', true), fired('Tight', false, true)]).toEqual([true, true]);
  expect([fired('Hold', true), fired('Hold', false, true)]).toEqual([false, false]);
});
it('stops a pilot who has the doors open when the controller says hold', () => {
  const { game, craft } = field();
  const eagle = craft('Eagle', true, [0, 0, 0], ['bay-rack']);
  craft('Jung', false, [60 * km, 0, 0], []);
  run(game, 3, () => eagle.stores![0].opened !== undefined);
  game.air.tell({ rule: 'Hold' });
  run(game, 6);
  expect(eagle.stores![0].left).toBe(2);
});
it('lets a flight depart from the wing until the wing is told again', () => {
  const { game, craft } = field();
  const one = craft('One', true, [0, 0, 0], ['bay-rack']);
  const two = craft('Two', true, [0, 9 * km, 0], ['bay-rack']);
  const { air } = game;
  air.tell({ rule: 'Hold', keep: true }, [one.id]);
  expect([air.ruleOf(one), air.ruleOf(two), air.keeps(one), air.keeps(two)]).toEqual(['Hold', 'Free', true, false]);
  // The same as the wing is no departure.
  air.tell({ rule: 'Free' }, [one.id]);
  expect(one.leash).toEqual({ rule: undefined, keep: true });
  air.tell({ rule: 'Tight' }, [one.id]);
  air.tell({ rule: 'Hold' });
  expect([air.ruleOf(one), air.ruleOf(two), air.keeps(one)]).toEqual(['Hold', 'Hold', true]);
  air.tell({ keep: false });
  expect(one.leash?.keep).toBeUndefined();
});
it('keeps half back when told to, and a launch by hand still takes the rest', () => {
  const { game, craft } = field();
  const eagle = craft('Eagle', true, [0, 0, 0], ['bay-rack', 'bay-rack']);
  for (let i = 0; i < 5; i++) craft('Jung ' + i, false, [(50 + 4 * i) * km, 3 * km * i, 0], []);
  game.air.tell({ keep: true });
  run(game, 45);
  expect(eagle.stores!.reduce((sum, s) => sum + s.left, 0)).toBe(2);
  const jung = game.hostiles.find((u) => u.kind === 'Fighter' && u.hp)!;
  game.air.launch([eagle.id], jung.id, 'bay-rack');
  run(game, 4);
  expect(eagle.stores!.reduce((sum, s) => sum + s.left, 0)).toBe(1);
});
it('says in plain words why it does not launch', () => {
  const { game, craft } = field();
  const eagle = craft('Eagle', true, [0, 0, 0], ['bay-rack']);
  const jung = craft('Jung', false, [60 * km, 0, 0], []);
  game.air.rule = 'Hold';
  const launch = (module = 'bay-rack', target = jung.id) => game.air.launch([eagle.id], target, module);
  expect(launch('bay-torpedo')).toBe('Nobody carries it');
  expect(launch('bay-rack', eagle.id)).toBe('No contact');
  expect(launch()).toBe('');
  expect(launch()).toBe('Bay at work');
  run(game, 12);
  eagle.stores![0].left = 0;
  expect(launch()).toBe('None left');
});

// ── What the pilots do ─────────────────────────────────────────────────────

it('never sends a whole load or a crowd of rounds after one contact', () => {
  const { game, craft } = field();
  const wing = Array.from({ length: 8 }, (_, i) =>
    craft('Eagle ' + i, true, [0, 2 * km * i, 0], ['bay-rack', 'bay-rack']),
  );
  const jung = craft('Jung', false, [90 * km, 0, 0], []);
  jung.hp = 400;
  let most = 0;
  run(game, 30, () => {
    most = Math.max(most, rounds(game).filter((r) => r.target === jung.id).length);
    return false;
  });
  expect(most).toBeGreaterThan(0);
  expect(most).toBeLessThanOrEqual(3);
  for (const u of wing) expect(u.stores!.reduce((sum, s) => sum + s.left, 0)).toBeGreaterThanOrEqual(2);
});
it('keeps missiles for craft unless it is ordered at a ship', () => {
  const { game, rook, craft, place } = field();
  place([3000 * km, 0, 0]);
  const wing = Array.from({ length: 12 }, (_, i) => craft('Eagle ' + i, true, [0, 2 * km * i, 0], ['bay-rack']));
  run(game, 6);
  expect(rounds(game)).toHaveLength(0);
  game.commands.select(wing.map((u) => u.id));
  expect(game.commands.issue({ kind: 'Attack', target: rook.id })).toBeTruthy();
  run(game, 6);
  expect(rounds(game).length).toBeGreaterThan(6);
});
it('finishes off a ship that is nearly out of the fight without being told', () => {
  const { game, rook, craft, place } = field();
  place([3000 * km, 0, 0]);
  Array.from({ length: 12 }, (_, i) => craft('Eagle ' + i, true, [0, 2 * km * i, 0], ['bay-rack']));
  rook.hp = 20;
  run(game, 6);
  expect(rounds(game).length).toBeGreaterThan(0);
});
it('meets a missile that is on its way to a ship, and only such a one', () => {
  const { game, craft, middle } = field();
  const eagle = craft('Eagle', true, [0, 0, 0], ['bay-rack']);
  const inbound = (target: Unit) => {
    const from: Vec3 = [middle[0] + 3000 * km, middle[1], middle[2]];
    const v = game.flag.velocity;
    const m = game.create('M77', 'Missiles', 'Missile', false, from, [v[0] - 20 * km, v[1] - 20 * km, v[2]], 1);
    m.target = target.id;
    m.age = 30;
    game.tracks.acquire(m, ratedG);
    return m;
  };
  const rack = moduleOf('bay-rack')!;
  const atShip = inbound(game.flag);
  const aim = game.air.aim(eagle, rack, atShip);
  expect(aim.why ?? '').toBe('');
  expect(aim.chance).toBeGreaterThan(0.3);
  run(game, 40, () => rounds(game).length > 0);
  expect(rounds(game)[0].target).toBe(atShip.id);
  // One is enough.
  run(game, 10);
  expect(rounds(game)).toHaveLength(1);
});
it('breaks hard just before a missile arrives, and has no eye for her guns', () => {
  const { game, craft } = field();
  craft('Jung', false, [0, 0, 0], ['bay-rack']);
  const eagle = craft('Eagle', true, [60 * km, 0, 0], []);
  expect(game.air.evade(eagle)).toBeUndefined();
  run(game, 90, () => !!game.air.breaking(eagle));
  const round = game.air.breaking(eagle)!;
  expect(round.target).toBe(eagle.id);
  const push = game.air.evade(eagle)!;
  const line = eagle.position.map((x, i) => x - round.position[i]);
  const along = push.reduce((sum, x, i) => sum + x * line[i], 0) / Math.hypot(...push) / Math.hypot(...line);
  expect(Math.abs(along)).toBeLessThan(1e-6);
  expect(Math.hypot(...push)).toBeGreaterThan(9);
});

// ── How good a shot is ─────────────────────────────────────────────────────

it('has better odds close in, against a slower craft and with a good track', () => {
  const { game, craft } = field();
  const eagle = craft('Eagle', true, [0, 0, 0], ['bay-rack']);
  const rack = moduleOf('bay-rack')!;
  const odds = [40, 120, 240].map(
    (d, i) => game.air.aim(eagle, rack, craft('Jung ' + i, false, [d * km, 0, 0], [])).chance,
  );
  expect(odds[0]).toBeGreaterThan(odds[1]);
  expect(odds[1]).toBeGreaterThan(odds[2]);
  const jung = game.hostiles.find((u) => u.name === 'Jung 0')!;
  const fix = game.fixOn(eagle, jung)!;
  expect(fix.spread).toBeLessThan(1000 * CRAFT_TRACK);
  game.fixOn = () => ({ ...fix, spread: 1001 * CRAFT_TRACK });
  expect(game.air.aim(eagle, rack, jung).why).toBe('Track too loose');
});
it('is a poor shot at a craft under the guns of her own ship', () => {
  const { game, craft, place } = field();
  const eagle = craft('Eagle', true, [0, 0, 0], ['bay-rack']);
  const jung = craft('Jung', false, [60 * km, 0, 0], []);
  const rack = moduleOf('bay-rack')!;
  const open = game.air.aim(eagle, rack, jung).chance;
  place([60 * km, 2 * km, 0]);
  const covered = game.air.aim(eagle, rack, jung).chance;
  expect(covered).toBeLessThan(0.6 * open);
  place([60 * km, 1.1 * km * UMBRELLA_RANGE, 0]);
  expect(game.air.aim(eagle, rack, jung).chance).toBeCloseTo(open, 5);
});
it('lets the guns of a fighter tell close in', () => {
  const { craft } = field();
  const a = craft('A', true, [0, 0, 0], []);
  const b = craft('B', false, [1, 0, 0], []);
  expect(burst(a, b, 0.5 * km * KNIFE_RANGE)).toBe(0.5);
  expect(burst(a, b, 2 * km * KNIFE_RANGE)).toBeCloseTo(0.125, 6);
});
it('says the chance in honest words', () => {
  expect(tenths(0.62)).toBe('6 in 10');
  expect(tenths(0.02)).toBe('less than 1 in 10');
  // Nothing is sure.
  expect(tenths(0.99)).toBe('9 in 10');
  expect(oddsWords(0.7).word).toBe('Good shot');
  expect(oddsWords(0.4).word).toBe('Even odds');
  expect(oddsWords(0.1).word).toBe('Long shot');
  expect(oddsWords(0.01).word).toBe('Hopeless');
  expect(oddsWords(0.4, 12)).toEqual({ word: 'Good shot', text: 'About 5 of 12 darts hit' });
});
it('draws the ring of a good shot inside that of a long one, and both wider for one that comes closer', () => {
  for (const module of ['bay-rack', 'bay-swarm']) {
    const [good, long] = weaponRings(module);
    expect(good.metres).toBeGreaterThan(0);
    expect(long.metres).toBeGreaterThan(good.metres);
    expect(weaponRings(module, false, 700)[0].metres).toBeGreaterThan(good.metres);
  }
  expect(weaponRings('bay-decoy')).toEqual([]);
  expect(weaponRings('bay-lance')).toHaveLength(1);
  expect(secondsFor('missile', 0.35)).toBeGreaterThan(secondsFor('missile', 0.6));
});

// ── Saves ──────────────────────────────────────────────────────────────────

function scramble() {
  const exercise = exerciseById('scramble')!;
  const { game } = practice(exercise.location);
  game.scenario = castOf(exercise);
  game.assemble();
  game.engage(exercise.start, 3);
  return { game, exercise };
}
function opened(exercise: ReturnType<typeof scramble>['exercise'], saved: ReturnType<VesselBattle['checkpoint']>) {
  const { game } = practice(exercise.location);
  game.scenario = castOf(exercise);
  // The voyage about the fight is not what this is about.
  game.orbit!.resume = (orbit) => game.space.load(orbit);
  game.resume(saved);
  return game;
}
it('flies on from a save as if nothing had happened', () => {
  const { game, exercise } = scramble();
  game.air.tell({ rule: 'Tight', keep: true });
  game.air.tell({ rule: 'Free' }, [game.units.find((u) => u.name === 'Picket 1')!.id]);
  // With a bay open and rounds on the way.
  for (let i = 0; i < 24 && !(rounds(game).length && Number.isFinite(game.air.due)); i++) game.advance(0.5);
  expect(rounds(game).length).toBeGreaterThan(0);
  const saved = JSON.parse(JSON.stringify(game.checkpoint()));
  const other = opened(exercise, saved);
  expect([other.air.rule, other.air.keep]).toEqual(['Tight', true]);
  for (const g of [game, other]) for (let i = 0; i < 30; i++) g.advance(1);
  const state = (g: VesselBattle) => g.units.map((u) => [u.name, u.hp, u.stores?.map((s) => s.left), u.shot?.count]);
  expect(state(other)).toEqual(state(game));
});
it('opens a save from before there were bays with every craft full', () => {
  const { game, exercise } = scramble();
  const saved = JSON.parse(JSON.stringify(game.checkpoint()));
  delete saved.air;
  for (const u of saved.units) for (const key of ['stores', 'leash', 'keen', 'shot', 'turrets']) delete u[key];
  const other = opened(exercise, saved);
  expect(other.air.rule).toBe('Free');
  const pickets = other.units.filter((u) => u.kind === 'Fighter');
  expect(pickets.length).toBeGreaterThan(0);
  for (const u of pickets) expect(u.stores!.every((s) => s.left === moduleOf(s.module)!.holds)).toBe(true);
  for (let i = 0; i < 12; i++) other.advance(1);
  expect(rounds(other).length).toBeGreaterThan(0);
});
