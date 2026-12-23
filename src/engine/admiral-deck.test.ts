import { AdmiralClock } from './admiral-clock';
import { ShipSession } from './ship-session';
import { J2000 } from '../lib/astro/constants';
import { deckLoad } from './aurora/sortie';
import { describe, expect, it } from 'vitest';
import { BattleField } from './battle-field';
import { VesselBattle, battleStep } from './vessel-battle';
import { subtract } from '../lib/flight/propagator';
import { craftDrive } from './aurora/flight-physics';

function exercise() {
  const game = new VesselBattle(
    'eagle',
    new BattleField({
      name: 'Earth',
      mu: 3.986e14,
      radius: 6371000,
      position: [7000000, 0, 0],
      velocity: [0, 7546, 0],
    }),
    true,
  );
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
    expect(game.flag.velocity[0]).toBeLessThan(5);
    expect(game.flag.deltaV).toBeLessThan(budget);
    game.advance(180);
    expect(game.time).toBe(181);
    expect(game.result).toBe('');
    expect(game.targets).toHaveLength(0);
    expect(game.flag.position[0]).toBeCloseTo(-3000, 0);
    expect(escort.deltaV).toBe(initial);
    expect(Math.hypot(...escort.velocity)).toBeGreaterThan(0.1);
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
    expect(subtract(game.targets[0].position, game.flag.position)[0]).toBeCloseTo(12650);
  });

  it('recovers the commanded wing without stopping a peaceful formation', () => {
    const { game, deck, fleet } = exercise();
    game.assemble();
    const craft = [deck.launch('eagles', false)!, deck.launch('petrels', false)!];
    fleet.select(craft.map((u) => u.id));
    fleet.issue({ kind: 'Move', point: [-4500, 600, 0] });
    game.advance(50);
    expect(deck.recall(fleet.members)).toBe(true);
    game.advance(240);
    expect(deck.active).toHaveLength(0);
    expect(game.operating).toBe(true);
    expect(game.time).toBe(290);
    expect(fleet.summary.roster.map((u) => u.name)).toEqual(['Aurora', 'Vigil']);
  });

  it('passes the live wing and shuttles into combat without a second roster or clock', () => {
    const { game, deck, fleet } = exercise();
    const fighter = deck.launch('eagles', true)!;
    const transport = deck.launch('petrels', true)!;
    game.advance(38);
    const snapshot = structuredClone([fighter.position, fighter.velocity, fighter.deltaV]);
    const primary = [...game.field!.primary!.position];
    game.engage();
    expect(game.get(fighter.id)).toBe(fighter);
    expect([fighter.position, fighter.velocity, fighter.deltaV]).toEqual(snapshot);
    expect(game.units.filter((u) => u.friendly && u.kind === 'Fighter')).toHaveLength(4);
    expect(game.order('Wing')).toBeUndefined();
    expect(deck.flights(false).petrels.live!.members[0]).toBe(transport.deck);
    expect(game.battleTime).toBe(0);
    fleet.select([fighter.id, transport.id]);
    expect(fleet.issue({ kind: 'Attack', target: game.lock })).toBe(false);
    expect(fleet.issue({ kind: 'Move', point: [-3100, 1200, 0] })).toBe(true);
    game.advance(1);
    expect(transport.load).toBeLessThanOrEqual(craftDrive.petrels.g + 1e-6);
    expect(transport.deck!.position).toEqual(subtract(transport.position, game.flag.position));
    expect(game.field!.primary!.position).not.toEqual(primary);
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
    const fighter = deck.launch('eagles', true)!;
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
    expect(deckLoad(deck.flights(false)).eagles).toBe(7);
    deck.launch('eagles', true);
    deck.launch('petrels', true);
    game.flag.hp = 1000;
    game.advance(400);
    expect(game.result).toBeTruthy();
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
    u.deltaV = 500;
    game.advance(battleStep);
    expect(deck.returning(u)).toBe(true);
    expect(fleet.tasks.has(u.id)).toBe(false);
    game.advance(250);
    expect(u.deck!.stage).toBe('Secured');
    expect(deck.available('petrels')).toHaveLength(1);
    deck.refuel();
    expect(deck.available('petrels')).toHaveLength(2);
  });
  it('shields aircraft inside the hull but keeps the approach exposed', () => {
    const { game, deck } = exercise();
    const fighter = deck.launch('eagles', false)!;
    game.engage();
    const viper = game.units.find((u) => !u.friendly && u.kind === 'Fighter')!;
    viper.position = [...fighter.position];
    game.advance(battleStep);
    expect(fighter.hp).toBe(fighter.maxHp);
    expect(viper.target).toBe(game.flag.id);
    game.advance(20);
    viper.position = [...fighter.position];
    viper.nextFire = 0;
    game.advance(battleStep);
    expect(viper.target).toBe(fighter.id);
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
      return task.goal[0];
    });
    expect(goals[0]).toBe(0);
    expect(goals[1]).toBeGreaterThan(0);
    expect(goals[2]).toBeLessThan(0);
    fleet.formation = 'Line';
    expect(fleet.issue({ kind: 'Move', point })).toBe(true);
    expect(new Set(fleet.summary.roster.filter((u) => u.selected).map((u) => u.eta)).size).toBe(1);
  });
});
