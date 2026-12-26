import { AdmiralClock } from './admiral-clock';
import { ShipSession } from './ship-session';
import { J2000 } from '../lib/astro/constants';
import { deckLoad, securedFlights } from './aurora/sortie';
import { describe, expect, it, vi } from 'vitest';
import { gather, park, stationSpace } from './battle-trials';
import { VesselBattle, battleStep } from './vessel-battle';
import { subtract } from '../lib/flight/propagator';
import { craftDrive } from './aurora/flight-physics';
import { apron, lengthM } from './aurora/airframes';
import { metresPerUnit } from './aurora/profile';
import { laneStagger, mannedStands, musterRoll, spotName, tubeCycle } from './aurora/squadrons';
import { liftClear, transfer } from './aurora/live-sortie';
import { makeFlightDeck } from './aurora/flight-deck';
import { MeshBasicMaterial, Texture } from 'three';
import { releaseTime } from './aurora/catapult';
import { squadronPlates } from './vessel-battle-overlay';
import type { AdmiralDeck } from './admiral-deck';

function exercise() {
  const game = new VesselBattle('eagle', stationSpace(), true);
  return { game, deck: game.deck!, fleet: game.commands! };
}
describe('Admiral carrier operations', () => {
  it('flies the ships indefinitely without hostiles and coasts under orbital gravity without spending fuel', () => {
    const { game, fleet } = exercise();
    game.assemble();
    game.assemble();
    expect(game.units.map((u) => u.name)).toEqual(['Aurora', 'Vigil']);
    expect(game.operating).toBe(true);
    expect(game.targets).toHaveLength(0);
    expect(fleet.issue({ kind: 'Attack', target: game.flag.id })).toBe(false);
    expect(game.order('Missiles')).toBeUndefined();
    const escort = game.units[1];
    fleet.select([escort.id]);
    expect(fleet.issue({ kind: 'Coast' })).toBe(true);
    const initial = escort.deltaV;
    fleet.select([game.flag.id]);
    expect(fleet.issue({ kind: 'Move', point: [-3000, -500, 0] })).toBe(true);
    const budget = game.flag.deltaV;
    game.advance(1);
    expect(game.flag.velocity[0]).toBeGreaterThan(0);
    // At one g, and no more.
    expect(game.flag.velocity[0]).toBeLessThan(9.81);
    expect(game.flag.deltaV).toBeLessThan(budget);
    game.advance(180);
    expect(game.now).toBeCloseTo(181, 6);
    expect(game.result).toBe('');
    expect(game.targets).toHaveLength(0);
    // On her mark to a few metres, which is what gravity moves her between two looks.
    expect(Math.abs(game.flag.position[0] + 3000)).toBeLessThan(10);
    expect(escort.deltaV).toBe(initial);
    expect(Math.hypot(...escort.velocity)).toBeGreaterThan(0.05);
    fleet.select([escort.id]);
    fleet.issue({ kind: 'Auto' });
    game.advance(1);
    expect(escort.deltaV).toBeLessThan(initial);
  });

  it('commands a mixed formation from launch and retains every order, hull and fuel state when combat begins', () => {
    const { game, deck, fleet } = exercise();
    const fighter = deck.launch('eagles', false)!;
    game.advance(4);
    game.assemble();
    const shuttle = deck.launch('petrels', false)!;
    const allies = [...game.units];
    fleet.select(allies.map((u) => u.id));
    fleet.formation = 'Line';
    expect(fleet.issue({ kind: 'Move', point: [-3500, 200, 0] })).toBe(true);
    game.advance(48);
    expect(fighter.deck!.stage).toBe('Under orders');
    expect(shuttle.deck!.stage).toBe('Under orders');
    const before = allies.map((u) => [...u.position, ...u.velocity, u.deltaV]);
    const plans = [...fleet.tasks];
    const epoch = game.time;
    game.engage();
    expect(game.patrolling).toBe(false);
    expect(game.battleTime).toBe(0);
    expect(game.time).toBe(epoch);
    expect(game.units.filter((u) => u.friendly && u.kind === 'Ship')).toHaveLength(2);
    expect([...fleet.tasks]).toEqual(plans);
    for (const u of allies) expect(game.get(u.id)).toBe(u);
    expect(allies.map((u) => [...u.position, ...u.velocity, u.deltaV])).toEqual(before);
    // The raiders are where their own orbit has them, and nobody has seen them.
    expect(game.hostiles).toHaveLength(2);
    expect(Math.hypot(...subtract(game.hostiles[0].position, game.flag.position))).toBeGreaterThan(90e6);
    expect(game.targets).toHaveLength(0);
  });

  it('recovers the commanded wing without stopping a peaceful formation', () => {
    const { game, deck, fleet } = exercise();
    game.assemble();
    const craft = [deck.launch('eagles', false)!, deck.launch('petrels', false)!];
    fleet.select(craft.map((u) => u.id));
    fleet.issue({ kind: 'Move', point: [-4500, 600, 0] });
    game.advance(50);
    // The order went to the flight leader and the shuttle. All four come home.
    expect(deck.recall(game.units)).toBe(true);
    game.advance(240);
    expect(deck.active).toHaveLength(0);
    expect(game.operating).toBe(true);
    expect(game.now).toBeCloseTo(290, 6);
    expect(fleet.summary.roster.map((u) => u.name)).toEqual(['Aurora', 'Vigil']);
  });

  it('passes the live wing and shuttles into combat without a second roster or clock', () => {
    const { game, deck, fleet } = exercise();
    const fighter = deck.launch('eagles', true)!;
    const transport = deck.launch('petrels', true)!;
    game.advance(38);
    const snapshot = structuredClone([fighter.position, fighter.velocity, fighter.deltaV]);
    const primary = [...game.space.primary!.position];
    game.engage();
    gather(game);
    expect(game.get(fighter.id)).toBe(fighter);
    expect([fighter.position, fighter.velocity, fighter.deltaV]).toEqual(snapshot);
    expect(game.units.filter((u) => u.friendly && u.kind === 'Fighter')).toHaveLength(12);
    expect(game.ammo.Wing).toBe(3);
    expect(deck.flights(false).petrels.live!.members[0]).toBe(transport.deck);
    expect(game.battleTime).toBe(0);
    fleet.select([fighter.id, transport.id]);
    expect(fleet.issue({ kind: 'Attack', target: game.lock })).toBe(false);
    expect(fleet.issue({ kind: 'Move', point: [-3100, 1200, 0] })).toBe(true);
    game.advance(1);
    expect(transport.load).toBeLessThanOrEqual(craftDrive.petrels.g + 1e-6);
    expect(transport.deck!.position).toEqual(subtract(transport.position, game.flag.position));
    expect(game.space.primary!.position).not.toEqual(primary);
    expect(game.battleTime).toBe(1);
    expect(game.time).toBe(39);
    expect(transport.age).toBeCloseTo(game.time);
    fleet.select([fighter.id]);
    expect(fleet.issue({ kind: 'Attack', target: game.lock })).toBe(true);
    expect(deck.recall([transport])).toBe(true);
    expect(fleet.tasks.has(transport.id)).toBe(false);
    expect(fleet.tasks.has(fighter.id)).toBe(true);
    game.advance(65);
    expect(transport.deck!.stage).toBe('Secured');
    expect(game.get(transport.id)).toBeUndefined();
  });
  it('queues recalls through launch and serializes each lift while the carrier coasts', () => {
    const { game, deck } = exercise();
    game.flag.velocity = [76, -35, 15];
    const fighter = deck.launch('eagles', false)!;
    deck.launch('petrels', true);
    fighter.hp = 14;
    game.advance(4);
    expect(deck.recall(game.units)).toBe(true);
    const lifts = new Set<string>();
    for (let i = 0; i < 115 / battleStep && deck.active.length; i++) {
      game.advance(battleStep);
      const lowering = deck.active.filter((s) => s.rig.stage === 'Lift down');
      if (new Set(lowering.map((s) => s.rig.side)).size !== lowering.length) throw Error('Lift conflict');
      for (const s of lowering) lifts.add(s.rig.name);
    }
    expect(deck.active.map((s) => [s.rig.name, s.rig.stage, s.rig.position, s.rig.deltaV])).toEqual([]);
    expect(lifts.size).toBe(4);
    expect(game.units).toEqual([game.flag]);
    expect(game.ammo.Wing).toBe(4);
    const relaunched = deck.launch('eagles', false)!;
    expect(relaunched.hp).toBe(14);
    expect(relaunched.deltaV).toBe(fighter.deltaV);
    expect(relaunched.deltaV).toBeLessThan(craftDrive.eagles.deltaV);
  });
  it('uses the same berth for battle launch and never returns a casualty to inventory', () => {
    const { game, deck } = exercise();
    game.engage();
    const fighter = game.order('Wing')!;
    expect(fighter.deck).toBe(deck.flights(false).eagles.live?.members[0]);
    fighter.hp = 0;
    game.advance(battleStep);
    expect(game.ammo.Wing).toBe(3);
    expect(deck.flights(false).eagles.lost).toContain(fighter.name);
    expect(deck.launch('eagles', false)!.name).not.toBe(fighter.name);
  });
  it('advances the voyage by the exact completed ticks even with a fast stored voyage rate', () => {
    const session = new ShipSession(() => {}, J2000);
    const clock = new AdmiralClock();
    const { game, deck } = exercise();
    session.ship.clock.rate = 3600;
    const initial = session.ship.clock.elapsed;
    const first = deck.launch('petrels', false)!;
    for (const seconds of [0.008, 0.011, 0.08, 0.3, 1.3, 0, 9.75]) {
      const before = game.time;
      game.advance(seconds);
      clock.step(session, game.time - before);
      expect(first.age).toBeCloseTo(session.ship.clock.elapsed - initial, 8);
    }
    expect(session.nav.planning).toBe(false);
    expect(session.ship.clock.paused).toBe(true);
    deck.recall([first]);
    const before = game.time;
    game.advance(180);
    clock.step(session, game.time - before);
    clock.release(session);
    expect(game.time - before).toBeLessThan(180);
    expect(session.ship.clock.elapsed - initial).toBeCloseTo(game.time, 8);
    expect(session.ship.clock.rate).toBe(3600);
    expect(session.nav.planning).toBe(true);
    expect(session.nav.target).toBe('moon');
    session.nav.stopWorker();
  });
  it('recovers the entire surviving flight after the battle ends without losing the last landing', () => {
    const { game, deck } = exercise();
    game.engage();
    const first = deck.launch('eagles', false)!;
    game.advance(5);
    // One flight of four is off its stands, counted against the eight duty stands.
    expect(deckLoad(deck.flights(false)).eagles).toBe(4);
    deck.launch('eagles', true);
    deck.launch('petrels', true);
    game.advance(60);
    for (const raider of game.hostiles) raider.hp = 0;
    game.advance(400);
    expect(game.result).toBe('Sector clear');
    expect(game.battleTime).toBeLessThanOrEqual(150);
    expect(first.hp === 0 || first.deck!.stage === 'Secured').toBe(true);
    expect(deck.active.map((s) => [s.rig.name, s.rig.stage, s.rig.deltaV])).toEqual([]);
    expect(game.units).toEqual([game.flag]);
  });
  it('coasts under tides with no engine flare, then protects the landing reserve', () => {
    const { game, deck, fleet } = exercise();
    const u = deck.launch('petrels', false)!;
    game.advance(20);
    game.engage();
    fleet.select([u.id]);
    fleet.issue({ kind: 'Coast' });
    const before = u.deltaV;
    game.advance(1);
    expect(u.deltaV).toBe(before);
    expect(u.deck!.acceleration).toEqual([0, 0, 0]);
    game.commit();
    u.deltaV = 500;
    game.advance(1);
    expect(deck.returning(u)).toBe(true);
    expect(fleet.tasks.has(u.id)).toBe(false);
    game.advance(250);
    expect(u.deck!.stage).toBe('Secured');
    expect(deck.available('petrels')).toHaveLength(1);
    // Nobody pumps fuel while there is a raid on.
    deck.refuel();
    expect(deck.available('petrels')).toHaveLength(1);
    for (const raider of game.hostiles) raider.hp = 0;
    game.advance(60);
    deck.refuel();
    expect(deck.available('petrels')).toHaveLength(2);
  });
  it('shields aircraft inside the hull but keeps the approach exposed', () => {
    const { game, deck } = exercise();
    const fighter = deck.launch('eagles', false)!;
    game.engage();
    const { rook } = gather(game);
    rook.docked = 2;
    game.advance(battleStep);
    const viper = game.units.find((u) => !u.friendly && u.kind === 'Fighter')!;
    viper.position = [...fighter.position];
    game.advance(battleStep);
    expect(fighter.hp).toBe(fighter.maxHp);
    expect(viper.target).toBe(game.flag.id);
    game.advance(transfer + releaseTime + 1);
    // Clear of the bow she is a target, and she shoots back before she is free to hunt.
    expect(fighter.deck!.stage).toBe('Clear bow');
    for (let i = 0; i < 20 && viper.hp === viper.maxHp; i++) game.advance(1);
    expect(viper.hp).toBeLessThan(viper.maxHp);
    const next = game.units.find((u) => !u.friendly && u.kind === 'Fighter' && u.hp === u.maxHp)!;
    next.position = [...fighter.position];
    next.nextFire = 0;
    game.advance(battleStep);
    expect(next.target).toBe(fighter.id);
    expect(fighter.hp).toBeLessThan(fighter.maxHp);
  });

  it('clears the strike group from the roster after a combat recall', () => {
    const { game, deck } = exercise();
    deck.launch('eagles', true);
    game.advance(6);
    game.engage();
    deck.launch('petrels', false);
    deck.recall(game.units);
    game.advance(90);
    expect(deck.active.map((s) => s.rig.stage)).toEqual([]);
    expect(deck.available('eagles').length).toBeGreaterThan(0);
    expect(deck.available('petrels').length).toBe(2);
  });
  it('screens a transport behind the carrier and synchronizes a mixed line', () => {
    const { game, deck, fleet } = exercise();
    const fighter = deck.launch('eagles', false)!;
    const transport = deck.launch('petrels', false)!;
    game.advance(40);
    game.engage();
    const point: [number, number, number] = [0, game.flag.position[1], 0];
    const ships = [game.flag, fighter, transport];
    fleet.select(ships.map((u) => u.id));
    fleet.formation = 'Screen';
    expect(fleet.issue({ kind: 'Move', point })).toBe(true);
    const goals = ships.map((u) => {
      const task = fleet.tasks.get(u.id)!;
      if (task.kind !== 'Move') throw Error('Missing move');
      return task.goal[0] + task.frame.position[0];
    });
    expect(goals[0]).toBeCloseTo(0, 6);
    expect(goals[1]).toBeGreaterThan(0);
    expect(goals[2]).toBeLessThan(0);
    fleet.formation = 'Line';
    expect(fleet.issue({ kind: 'Move', point })).toBe(true);
    expect(new Set(fleet.summary.roster.filter((u) => u.selected).map((u) => u.eta)).size).toBe(1);
  });
});

// Step the encounter and look at the deck after every tick.
function watch(game: VesselBattle, seconds: number, each: () => void | boolean) {
  for (let i = 0; i < seconds / battleStep; i++) {
    game.advance(battleStep);
    if (each() === false) return;
  }
}
const call = (name: string) => name.replace('Eagle ', '');
const onStation = (deck: AdmiralDeck) => deck.active.every((s) => s.rig.stage === 'On station');
// Launch one squadron, let it form up, then order it home.
function sortie(prepare?: (deck: AdmiralDeck, game: VesselBattle) => void) {
  const { game, deck } = exercise();
  prepare?.(deck, game);
  deck.launch('eagles', true);
  watch(game, 200, () => !onStation(deck));
  expect(onStation(deck)).toBe(true);
  deck.recall(deck.squadron(0));
  return { game, deck };
}
// Follow a recovery to the end and record how each fighter came down.
function recover(game: VesselBattle, deck: AdmiralDeck, seconds = 600, each?: () => void) {
  const routes = new Map<string, string>();
  watch(game, seconds, () => {
    const fighters = deck.active.filter((s) => s.rig.fighter);
    for (const { rig } of fighters) {
      if (rig.stage === 'Lift down') routes.set(call(rig.name), 'lift');
      if (rig.stage === 'Strike below') routes.set(call(rig.name), 'apron ' + rig.spot!.lane + rig.spot!.row);
    }
    // One fighter on a lift at a time, and never two within a hull length on the apron.
    const lowering = fighters.filter((s) => s.rig.stage === 'Lift down').map((s) => s.rig.side);
    if (new Set(lowering).size !== lowering.length) throw Error('Lift conflict');
    const parked = deck.active.filter(
      (s) =>
        (s.rig.fighter &&
          s.rig.route === 'apron' &&
          ['Descent', 'Strike below'].includes(s.rig.stage) &&
          !s.rig.below) ||
        (!s.rig.fighter && ['Standby', 'Lift off', 'Descent'].includes(s.rig.stage)),
    );
    for (const [i, a] of parked.entries())
      for (const b of parked.slice(i + 1)) {
        const gap = Math.hypot(...subtract(a.rig.position, b.rig.position));
        if (gap < lengthM.eagle) throw Error(a.rig.name + ' fouls ' + b.rig.name + ' on the apron');
      }
    each?.();
    return fighters.length > 0;
  });
  return routes;
}
const count = (routes: Map<string, string>, prefix: string) =>
  [...routes.values()].filter((r) => r.startsWith(prefix)).length;

describe('Admiral squadron operations', () => {
  it('launches a squadron a flight at a time, one fighter to each of the four tubes', () => {
    const { game, deck } = exercise();
    const leader = deck.launch('eagles', true)!;
    expect(leader.name).toBe('Eagle Alpha 1');
    expect(deck.active).toHaveLength(12);
    expect(game.ammo.Wing).toBe(3);
    expect(deck.squadrons[0]).toMatchObject({ name: 'Alpha Squadron', out: 12, ready: 0, stage: 'Launching' });
    const shots = new Map<string, number>();
    watch(game, 200, () => {
      const tubes = new Set<string>();
      for (const { rig } of deck.active) {
        if (rig.stage !== 'Transfer rail' && rig.stage !== 'Catapult') continue;
        const tube = rig.side + ':' + rig.second;
        if (tubes.has(tube)) throw Error('Two fighters in tube ' + tube);
        tubes.add(tube);
        if (rig.stage === 'Catapult' && !shots.has(rig.name)) shots.set(rig.name, game.time);
      }
      return !onStation(deck);
    });
    const order = [...shots].sort((a, b) => a[1] - b[1]);
    // Flights leave in order: 1 to 4, then 5 to 8, then 9 to 12.
    expect(order.map(([name]) => Math.ceil(Number(name.split(' ')[2]) / 4))).toEqual([
      1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3,
    ]);
    const at = (n: number) => shots.get('Eagle Alpha ' + n)!;
    // The pair on the inner lanes goes together, the outer pair half a cycle later.
    expect(at(2)).toBeCloseTo(at(1), 5);
    expect(at(3) - at(1)).toBeCloseTo(laneStagger, 1);
    expect(at(5) - at(1)).toBeCloseTo(tubeCycle, 1);
    expect(at(12) - at(4)).toBeCloseTo(2 * tubeCycle, 1);
    expect(onStation(deck)).toBe(true);
    expect(deck.squadrons[0].stage).toBe('On station');
    expect(deck.flights(false).eagles.wing!.aboard.filter(Boolean)).toHaveLength(36);
    expect(deckLoad(deck.flights(false)).eagles + 40).toBe(36);
  });

  it('queues a second squadron behind the first on every tube', () => {
    const { game, deck } = exercise();
    deck.launch('eagles', true);
    expect(deck.launch('eagles', true)!.name).toBe('Eagle Bravo 1');
    expect(deck.active).toHaveLength(24);
    expect(game.ammo.Wing).toBe(2);
    const delays = (squadron: number) =>
      deck.active.filter((s) => s.seat!.squadron === squadron).map((s) => s.rig.delay);
    expect(Math.min(...delays(1))).toBeGreaterThanOrEqual(Math.max(...delays(0)) - laneStagger + tubeCycle);
    const tubes = new Map<string, number[]>();
    for (const { rig } of deck.active) {
      const key = rig.side + ':' + rig.second;
      tubes.set(key, [...(tubes.get(key) ?? []), rig.delay]);
    }
    expect(tubes.size).toBe(4);
    for (const times of tubes.values())
      expect(times.sort((a, b) => a - b).map((t, i) => t - times[0] - i * tubeCycle)).toEqual(Array(6).fill(0));
  });

  it('launches a single flight on request and leaves the rest of the squadron ready', () => {
    const { game, deck } = exercise();
    deck.launch('eagles', false);
    expect(deck.active.map((s) => call(s.rig.name))).toEqual(['Alpha 1', 'Alpha 2', 'Alpha 3', 'Alpha 4']);
    expect(game.ammo.Wing).toBe(4);
    expect(deck.squadrons[0]).toMatchObject({ out: 4, ready: 8 });
    // A named squadron can be sent while Alpha is still partly aboard.
    expect(deck.launch('eagles', true, 2)!.name).toBe('Eagle Charlie 1');
    expect(deck.squadrons[2]).toMatchObject({ out: 12, ready: 0 });
  });

  it('brings a squadron home on both lifts and the centre lane, never onto a standing Petrel', () => {
    const { game, deck } = sortie();
    expect(deck.lanes).toEqual(['standing', 'open', 'standing']);
    expect(deck.apronOpen()).toBe(true);
    const routes = recover(game, deck);
    expect(deck.active).toHaveLength(0);
    expect(routes.size).toBe(12);
    expect(count(routes, 'lift')).toBeGreaterThanOrEqual(6);
    expect(count(routes, 'apron')).toBeGreaterThanOrEqual(2);
    expect(count(routes, 'apron 1')).toBe(count(routes, 'apron'));
    expect(deck.squadrons[0]).toMatchObject({ out: 0, ready: 12, stage: 'Ready' });
    expect(game.ammo.Wing).toBe(4);
  });

  it('keeps the apron for the shuttles while one flight can come down on the lifts', () => {
    const { game, deck } = exercise();
    deck.launch('eagles', false);
    watch(game, 200, () => !onStation(deck));
    deck.recall(game.units);
    expect(deck.pattern).toBe(4);
    expect(deck.apronOpen()).toBe(false);
    // The lock doors stay up: this is no combat recovery.
    const routes = recover(game, deck, 600, () => expect(deck.combat).toBe(false));
    expect([...routes.values()]).toEqual(['lift', 'lift', 'lift', 'lift']);
  });

  const loading = ['Standby', 'Transfer rail', 'Catapult'];
  it('has a squadron away inside twenty seconds and back aboard inside ninety', () => {
    const { game, deck } = exercise();
    deck.launch('eagles', true);
    let away = 0,
      hardest = 0;
    watch(game, 200, () => {
      for (const { rig } of deck.active) if (rig.stage === 'Catapult') hardest = Math.max(hardest, rig.load);
      if (!away && deck.active.every((s) => !loading.includes(s.rig.stage))) away = game.time;
      return !onStation(deck);
    });
    expect(away).toBeGreaterThan(tubeCycle * 2);
    expect(away).toBeLessThan(20);
    // A hard stroke, but one a pilot rides: under nine g.
    expect(hardest).toBeGreaterThan(5);
    expect(hardest).toBeLessThan(9);
    deck.recall(deck.squadron(0));
    const recalled = game.time;
    let followed = false,
      doors = false;
    const routes = recover(game, deck, 600, () => {
      doors ||= deck.combat;
      for (const side of [-1, 1]) {
        const users = deck.active.filter((s) => s.rig.fighter && s.rig.route === 'lift' && s.rig.side === side);
        const below = users.find((s) => s.rig.stage === 'Lift down');
        const coming = users.filter((s) => s.rig.stage === 'Descent');
        if (coming.length > 1) throw Error('Two fighters coming down over one lift');
        if (!below || !coming.length) continue;
        // The next starts down only once the lift has taken the first below.
        if (below.rig.phase < liftClear) throw Error(coming[0].rig.name + ' came down over a lift still at the deck');
        followed = true;
      }
    });
    expect(routes.size).toBe(12);
    expect(game.time - recalled).toBeLessThan(90);
    expect(followed).toBe(true);
    // More than a flight came home, so the lock doors went down, and came up after.
    expect(doors).toBe(true);
    expect(deck.combat).toBe(false);
    expect(deck.flights(false).eagles.wing!.combat).toBe(false);
  });

  it('holds each tube door back through a salvo and lowers the lock doors for a combat recovery', () => {
    const { game, deck } = exercise();
    const view = makeFlightDeck(new MeshBasicMaterial(), new Texture());
    const leaves = [1, 2, 3].map((n) => view.root.getObjectByName('Lock door ' + n)!);
    deck.launch('eagles', true);
    let held = 0;
    watch(game, 200, () => {
      view.update(deck.flights(false), 1, 'eagle');
      for (const { door, side, lead } of view.fighters) {
        const lane = deck.active.filter((s) => s.rig.side === side && s.rig.second === !lead);
        const due = lane.filter((s) => loading.includes(s.rig.stage)).length;
        // Between a tube's first shot and its last the door never starts to close.
        if (!due || due === lane.length) continue;
        held++;
        expect(door.door.position.x).toBeLessThan(-6);
      }
      return !onStation(deck);
    });
    expect(held).toBeGreaterThan(4 * 2 * tubeCycle * 30);
    view.update(deck.flights(false), 1, 'eagle');
    for (const { door } of view.fighters) expect(door.door.position.x).toBeCloseTo(0);
    for (const leaf of leaves) expect(leaf.scale.z).toBe(1);
    deck.recall(deck.squadron(0));
    let lowered = 0;
    recover(game, deck, 600, () => {
      view.update(deck.flights(false), 1, 'eagle');
      if (!deck.combat) return;
      lowered++;
      for (const leaf of leaves) expect(leaf.scale.z).toBeLessThan(0.1);
    });
    expect(lowered).toBeGreaterThan(0);
    view.update(deck.flights(false), 1, 'eagle');
    for (const leaf of leaves) expect(leaf.scale.z).toBe(1);
    view.dispose();
  });

  it('lets a damaged fighter take the apron at once, ahead of the queue for her lift', () => {
    const { game, deck } = exercise();
    deck.launch('eagles', false);
    watch(game, 200, () => !onStation(deck));
    const hurt = deck.active[2].unit!;
    hurt.hp = 6;
    deck.recall(game.units);
    const routes = recover(game, deck);
    expect(routes.get(call(hurt.name))).toBe('apron 1fore');
    expect(count(routes, 'lift')).toBe(3);
  });

  it('opens a Petrel lane only while she is away, and holds her off until the fighters have left it', () => {
    const { game, deck } = sortie((deck) => deck.launch('petrels', false));
    const petrel = deck.active.find((s) => !s.rig.fighter)!;
    expect(petrel.rig.name).toBe('Petrel 01');
    expect(deck.lanes).toEqual(['open', 'open', 'standing']);
    let called = false,
      waited = 0;
    const late: string[] = [];
    const routes = recover(game, deck, 600, () => {
      if (!called && deck.apron.busy(0)) {
        // A fighter is on her stand. Call the shuttle home now.
        called = deck.recall([petrel.unit!]);
        expect(deck.lanes[0]).toBe('inbound');
        for (const s of deck.active) if (s.rig.spot?.lane === 0) late.push(s.rig.name);
      } else if (called && petrel.unit) {
        if (deck.apron.busy(0)) {
          waited++;
          if (petrel.rig.stage === 'Descent') throw Error('Petrel 01 came down onto a fighter');
        }
        // Once she is due back no other fighter is sent to her lane.
        for (const s of deck.active)
          if (s.rig.fighter && s.rig.spot?.lane === 0 && !late.includes(s.rig.name)) throw Error('Lane given away');
      }
    });
    expect(called).toBe(true);
    expect(waited).toBeGreaterThan(0);
    expect(count(routes, 'apron 0')).toBeGreaterThanOrEqual(1);
    expect(count(routes, 'apron 2')).toBe(0);
    watch(game, 200, () => deck.active.length > 0);
    expect(deck.active).toHaveLength(0);
    expect(deck.available('petrels')).toHaveLength(2);
  });

  it('never gives fighters a stand the freight desk holds for a shuttle or a cargo rig', () => {
    const { game, deck } = sortie((deck) => {
      // Both Petrels are off the deck, but freight keeps both stands.
      deck.launch('petrels', true);
      deck.freight = [true, true];
    });
    expect(deck.lanes).toEqual(['held', 'open', 'held']);
    const routes = recover(game, deck);
    expect(routes.size).toBe(12);
    expect(count(routes, 'apron 1')).toBe(count(routes, 'apron'));
  });
});

describe('Admiral recovery power', () => {
  it('recovers the whole squadron on the apron when the fighter lifts are dark', () => {
    const { game, deck } = sortie((deck) => (deck.power.lifts = false));
    expect(deck.recoveryHold).toContain('Recovering on the apron');
    const routes = recover(game, deck, 900);
    expect(deck.active).toHaveLength(0);
    expect(count(routes, 'apron')).toBe(12);
  });

  it('keeps fighters off the apron while the shuttle locks are dark', () => {
    const { game, deck } = sortie((deck) => (deck.power.locks = false));
    expect(deck.apronOpen()).toBe(false);
    expect(deck.recoveryHold).toBeUndefined();
    const routes = recover(game, deck, 900);
    expect(deck.active).toHaveLength(0);
    expect(count(routes, 'lift')).toBe(12);
  });

  it('holds the wing in the stack with neither circuit, and lands it when one returns', () => {
    const { game, deck } = sortie((deck) => (deck.power = { lifts: false, locks: false }));
    expect(deck.recoveryHold).toContain('Wing holding');
    const routes = recover(game, deck, 150);
    expect(routes.size).toBe(0);
    expect(deck.active).toHaveLength(12);
    expect(deck.active.every((s) => s.rig.stage === 'Holding')).toBe(true);
    deck.power.lifts = true;
    recover(game, deck, 900).forEach((route, name) => routes.set(name, route));
    expect(deck.active).toHaveLength(0);
    expect(count(routes, 'lift')).toBe(12);
  });

  it('waves a fighter off a lift that loses power and brings her down on the apron', () => {
    const { game, deck } = exercise();
    deck.launch('eagles', false);
    watch(game, 200, () => !onStation(deck));
    deck.recall(game.units);
    let waved: string | undefined;
    const routes = recover(game, deck, 600, () => {
      const bound = deck.active.find((s) => s.rig.stage === 'Descent');
      if (!waved && bound) {
        waved = call(bound.rig.name);
        deck.power.lifts = false;
        game.advance(battleStep);
        expect(bound.rig.stage).toBe('Holding');
      }
    });
    expect(waved).toBeDefined();
    expect(routes.get(waved!)).toContain('apron');
    expect(count(routes, 'apron')).toBe(4);
  });

  it('leaves a fighter on her spot while the locks are dark and tows her below when they return', () => {
    const { game, deck } = sortie((deck) => (deck.power.lifts = false));
    let down: (typeof deck.active)[number] | undefined;
    watch(game, 300, () => !(down = deck.active.find((s) => s.rig.stage === 'Strike below')));
    deck.power.locks = false;
    const at = [...down!.rig.position];
    game.advance(40);
    expect(down!.rig.stage).toBe('Strike below');
    expect(down!.rig.position[0]).toBeCloseTo(at[0], 0);
    expect(down!.rig.below).toBe(false);
    deck.power.locks = true;
    watch(game, 60, () => down!.rig.stage !== 'Secured');
    expect(down!.rig.stage).toBe('Secured');
    expect(down!.rig.position[0]).toBeGreaterThan(apron.fore * metresPerUnit);
  });
});

describe('Admiral squadrons in battle', () => {
  it('launches the next ready squadron on a Wing order and counts squadrons, not fighters', () => {
    const { game, deck } = exercise();
    game.engage();
    expect(game.ammo.Wing).toBe(4);
    // The raiders bring a flight of four Vipers between them against a carrier
    // deck, and keep them aboard until there is something in their reach.
    expect(game.hostiles.map((u) => u.docked)).toEqual([game.escortFlight, game.escortFlight]);
    expect(game.units.some((u) => !u.friendly && u.kind === 'Fighter')).toBe(false);
    expect(game.escortFlight).toBe(2);
    expect(game.order('Wing')!.name).toBe('Eagle Alpha 1');
    expect(game.ammo.Wing).toBe(3);
    expect(game.order('Wing')).toBeUndefined();
    game.advance(7);
    expect(game.order('Wing')!.name).toBe('Eagle Bravo 1');
    expect(deck.active).toHaveLength(24);
  });

  it('wins the sector with a squadron launched as the raiders close, and brings most of it home', () => {
    const { game, deck } = exercise();
    game.engage();
    for (const raider of Object.values(gather(game))) raider.docked = game.escortFlight;
    game.order('Wing');
    watch(game, 300, () => !game.result);
    expect(game.result).toBe('Sector clear');
    expect(deck.squadrons[0].lost).toBeLessThan(6);
    deck.recall(game.units);
    recover(game, deck);
    expect(deck.active).toHaveLength(0);
    expect(deck.squadrons[0].ready + deck.squadrons[0].lost).toBeLessThanOrEqual(12);
  });

  it('sends a flight after one target at a time, behind its leader', () => {
    const { game, deck } = exercise();
    game.engage();
    game.order('Wing');
    game.flag.hp = 1000;
    let together = 0,
      checked = 0;
    watch(game, 70, () => {
      for (const flight of [0, 1, 2]) {
        const mates = deck.active.filter(
          (s) => s.seat?.flight === flight && s.rig.stage === 'Under orders' && s.unit!.hp,
        );
        if (mates.length < 2 || !game.fighting) continue;
        checked++;
        if (new Set(mates.map((s) => s.unit!.target)).size === 1) together++;
      }
    });
    expect(checked).toBeGreaterThan(100);
    expect(together / checked).toBeGreaterThan(0.95);
  });

  it('carries losses, damage and fuel into the next exercise by call sign', () => {
    const { game, deck } = exercise();
    deck.launch('eagles', false);
    game.advance(30);
    const [lost, hurt] = deck.active.map((s) => s.unit!);
    lost.hp = 0;
    hurt.hp = 9;
    game.engage();
    // Clear the raiders' escort so nothing else is lost on the way home.
    for (const viper of game.units) if (!viper.friendly && viper.kind === 'Fighter') viper.hp = 0;
    game.advance(battleStep);
    deck.recall(game.units);
    game.flag.hp = 1000;
    watch(game, 500, () => deck.active.length > 0);
    expect(deck.squadrons[0]).toMatchObject({ lost: 1, out: 0 });
    const next = exercise();
    next.deck.restore(deck);
    expect(next.deck.squadrons[0]).toMatchObject({ lost: 1, ready: 11 });
    expect(next.deck.flights(false).eagles.lost).toEqual([lost.name]);
    expect(next.deck.flights(false).eagles.wing!.aboard.filter(Boolean)).toHaveLength(47);
    const relaunched = next.deck.launch('eagles', false)!;
    expect(relaunched.name).toBe(hurt.name);
    expect(relaunched.hp).toBeLessThanOrEqual(9);
  });
});

describe('A wing of so many fighters', () => {
  const aboard = (deck: AdmiralDeck) => deck.flights(false).eagles.wing!.aboard.filter(Boolean).length;
  it('leaves the last seats empty when she is short, and fills them when the bays send more', () => {
    const { game, deck } = exercise();
    deck.provision(38);
    expect(aboard(deck)).toBe(38);
    expect(deck.squadrons.map((s) => s.ready)).toEqual([12, 12, 12, 2]);
    expect(deck.squadrons).toEqual(musterRoll('eagle', 38));
    expect(game.ammo.Wing).toBe(4);
    deck.provision(36);
    expect(deck.squadrons[3]).toMatchObject({ stage: 'Lost', ready: 0, lost: 12 });
    expect(game.ammo.Wing).toBe(3);
    // Spares stay folded behind the bays.
    deck.provision(55);
    expect(aboard(deck)).toBe(48);
    expect(deck.squadrons).toEqual(musterRoll('eagle', 55));
  });

  it('empties the same stands as the hangar draws before there is a deck, and calls none of them away', () => {
    const { deck } = exercise();
    for (const strength of [55, 48, 43, 38, 7, 0]) {
      deck.provision(strength);
      const flights = deck.flights(false);
      expect(mannedStands('eagle', strength)).toEqual(flights.eagles.wing!.aboard);
      const resting = deckLoad({ ...securedFlights, stands: mannedStands('eagle', strength) });
      expect(resting).toMatchObject({ eagles: deckLoad(flights).eagles, out: 0 });
      expect(deckLoad(flights).out).toBe(0);
    }
  });

  it('reports each fighter that is lost once, and gives her seat to a new one', () => {
    const { game, deck } = exercise();
    let strength = 49;
    deck.onLoss = () => strength--;
    deck.provision(strength);
    deck.launch('eagles', false);
    game.advance(30);
    const [lost, hurt] = deck.active.map((s) => s.unit!);
    lost.hp = 0;
    hurt.hp = 9;
    deck.prune();
    deck.prune();
    expect(strength).toBe(48);
    expect(deck.squadrons[0].lost).toBe(1);
    // The spare takes the empty seat. Nobody touches the fighters that are out.
    deck.provision(strength);
    expect(deck.squadrons[0]).toMatchObject({ lost: 0, out: 3 });
    expect(hurt.hp).toBe(9);
    const slot = deck.slots.find((s) => s.rig.name === lost.name)!;
    expect(slot).toMatchObject({ hp: 24, fuel: craftDrive.eagles.deltaV });
    expect(slot.rig.lost).toBe(false);
  });

  it('counts no shuttle as a fighter', () => {
    const { game, deck } = exercise();
    const lose = vi.fn();
    deck.onLoss = lose;
    const petrel = deck.launch('petrels', false)!;
    game.advance(20);
    petrel.hp = 0;
    game.advance(1);
    expect(lose).not.toHaveBeenCalled();
    deck.provision(0);
    expect(deck.available('eagles')).toHaveLength(0);
    expect(deck.slots.filter((s) => !s.seat && s.hp)).toHaveLength(1);
  });
});

describe('Admiral squadrons on the bridge', () => {
  it('reads an unlaunched wing the same from the muster roll and from the deck', () => {
    const { deck } = exercise();
    expect(deck.squadrons).toEqual(musterRoll('eagle'));
    expect(deck.flights(false).eagles.wing!.squadrons).toEqual(musterRoll('eagle'));
    expect(musterRoll('takaran').map((s) => s.total)).toEqual([12, 12, 8, 8]);
  });

  it('reports each squadron as she launches, fights, comes home and stands down', () => {
    const { game, deck } = exercise();
    deck.launch('eagles', false, 1);
    expect(deck.squadrons[1]).toMatchObject({ name: 'Bravo Squadron', stage: 'Launching', out: 4, ready: 8 });
    expect(deck.squadrons[0]).toMatchObject({ stage: 'Ready', out: 0, ready: 12 });
    watch(game, 200, () => !onStation(deck));
    expect(deck.squadrons[1]).toMatchObject({ stage: 'On station', leader: 'Eagle Bravo 1' });
    deck.recall(deck.squadron(1));
    expect(deck.squadrons[1]).toMatchObject({ stage: 'Recovering', returning: 4 });
    recover(game, deck);
    expect(deck.squadrons[1]).toMatchObject({ stage: 'Ready', out: 0, lost: 0 });
  });

  it('draws a squadron as one plate on her lowest number in sight, and names the fighter followed', () => {
    const { game, deck } = exercise();
    deck.launch('eagles', true);
    deck.launch('petrels', false);
    const alpha = deck.squadron(0);
    const all = squadronPlates(game.units, game.units);
    expect([...all.text]).toEqual([[alpha[0].id, 'Alpha × 12']]);
    expect(all.marks.size).toBe(11);
    // Her leader out of the frame: the next number carries the plate.
    const part = squadronPlates(game.units, alpha.slice(3, 6));
    expect([...part.text]).toEqual([[alpha[3].id, 'Alpha × 12']]);
    expect([...part.marks]).toEqual([alpha[4].id, alpha[5].id]);
    // The one the camera follows keeps her own name beside the squadron's plate.
    const followed = squadronPlates(game.units, game.units, alpha[5]);
    expect(followed.marks.has(alpha[5].id)).toBe(false);
    expect(followed.text.has(alpha[5].id)).toBe(false);
    expect(followed.marks.size).toBe(10);
  });

  it('names the apron spots the way flight control calls them', () => {
    const { deck } = exercise();
    expect(deck.apron.spots.map(spotName)).toEqual([
      'Apron port fore',
      'Apron port aft',
      'Apron centre fore',
      'Apron centre aft',
      'Apron starboard fore',
      'Apron starboard aft',
    ]);
  });
});

describe('Fighters far from home', () => {
  it('brings a fighter back over a thousand kilometres on her own tank, without a step a tick', () => {
    const { game, deck } = exercise();
    const lead = deck.launch('eagles', false)!;
    watch(game, 200, () => !onStation(deck));
    game.engage();
    game.commit();
    const flight = deck.squadron(0);
    flight.forEach((u, i) => park(game, u, [1_200_000, 300 * i, 0], [150, 0, 0]));
    deck.track();
    deck.recall(flight);
    const from = game.now;
    const steps = vi.spyOn(game.space, 'advance');
    game.advance(300);
    // Under way at a speed the tank allows, and not yet in the pattern.
    expect(Math.hypot(...subtract(lead.velocity, game.flag.velocity))).toBeGreaterThan(900);
    while (deck.active.length && game.now - from < 7200) game.advance(30);
    expect(deck.active).toHaveLength(0);
    expect(deck.squadrons[0].lost).toBe(0);
    expect(game.now - from).toBeLessThan(2400);
    expect(steps.mock.calls.length).toBeLessThan((60 * (game.now - from)) / 5);
    for (const slot of deck.slots.slice(0, 4)) expect(slot.fuel).toBeGreaterThan(300);
  });

  it('stays on station without swinging about it when the clock takes long strides', () => {
    const { game, deck } = exercise();
    deck.launch('eagles', false);
    watch(game, 200, () => !onStation(deck));
    game.assemble();
    const fuel = deck.active.map((s) => s.unit!.deltaV);
    game.advance(1800);
    for (const [i, { rig, unit }] of deck.active.entries()) {
      expect(Math.hypot(...subtract(rig.position, rig.station))).toBeLessThan(20);
      expect(fuel[i] - unit!.deltaV).toBeLessThan(20);
    }
  });
});
