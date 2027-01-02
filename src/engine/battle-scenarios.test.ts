import { describe, expect, it } from 'vitest';
import { subtract } from '../lib/flight/propagator';
import { hostileThrust, hullDrives } from '../lib/flight/ranges';
import { castOf, exerciseById, exerciseOf, exercises, listShips } from './battle-scenarios';
import { park, patrol, patrolAt, practice } from './battle-trials';
import { capitals } from './capital-table';
import { fighterGroups } from './fighter-command';
import { posts } from './fleet-orders';
import { mindOf } from './raid-command';
import { raidStarts } from './raid-start';
import { ratedG, type Unit, type VesselBattle } from './vessel-battle';

const ships = (game: VesselBattle, friendly: boolean) =>
  game.units.filter((u) => u.kind === 'Ship' && u.friendly === friendly);
function joined(id: string) {
  const exercise = exerciseById(id)!;
  const { game } = practice(exercise.location, exercise.carrier);
  game.scenario = castOf(exercise);
  game.assemble();
  game.engage(exercise.start, 3);
  return game;
}

/** Bring a ship to this many metres off Aurora's bow, at rest beside her. */
const ahead = (game: VesselBattle, unit: Unit, metres: number) => park(game, unit, [metres, 0, 0]);

describe('the scenarios', () => {
  it('have names of their own and only ships the charts know', () => {
    expect(new Set(exercises.map((e) => e.id)).size).toBe(exercises.length);
    expect(new Set(exercises.map((e) => e.name)).size).toBe(exercises.length);
    const hulls = capitals.map((c) => c.hull as string);
    for (const { name, hostiles, allies, start } of exercises) {
      expect(raidStarts.map((r) => r.start), name).toContain(start);
      expect(hostiles.length, name).toBeGreaterThan(0);
      expect(allies.length, name).toBeLessThan(posts.length);
      const all = [...hostiles, ...allies];
      for (const { hull } of all) expect(hulls, name).toContain(hull);
      // Two ships of one name could not be told apart on the plot, and the
      // fleet about Earth is on it too. There is only one Ton-Emora.
      expect(new Set(all.map((s) => s.name)).size, name).toBe(all.length);
      const taken = capitals.map((c) => c.name).filter((n) => n !== 'Ton-Emora');
      for (const s of all) expect(taken, name).not.toContain(s.name);
    }
  });

  it('put different ships against her, and different ships beside her', () => {
    const sides = exercises.map((e) => listShips(e.hostiles) + ' / ' + listShips(e.allies));
    expect(new Set(sides).size).toBe(exercises.length);
    // The Simurgh only ever leads: she is in no list beside or against another carrier.
    expect(new Set(exercises.flatMap((e) => [...e.hostiles, ...e.allies].map((s) => s.hull)))).toEqual(
      new Set(capitals.map((c) => c.hull).filter((hull) => hull !== 'simurgh')),
    );
    expect(exercises.filter((e) => e.carrier && !e.location)).toEqual([]);
    expect(listShips(exerciseById('torpedo-run')!.hostiles)).toBe('2 Jung strike destroyers, 2 Jung corvettes');
  });

  it.each(exercises)('$name brings everybody it promises', (exercise) => {
    const game = joined(exercise.id);
    expect(ships(game, false).map((u) => u.name)).toEqual(exercise.hostiles.map((s) => s.name));
    expect(ships(game, true).map((u) => u.name)).toEqual([
      exercise.carrier ? 'Simurgh' : 'Aurora',
      'Vigil',
      ...exercise.allies.map((s) => s.name),
    ]);
    expect(game.units.filter((u) => u.friendly && u.wingNumber)).toHaveLength(2 * exercise.pickets);
    expect(exerciseOf(game.cast)?.id).toBe(exercise.id === 'standard' ? undefined : exercise.id);
    // Nobody starts inside anybody else.
    const all = [...ships(game, true), ...ships(game, false)];
    for (const [i, a] of all.entries())
      for (const b of all.slice(i + 1))
        expect(Math.hypot(...a.position.map((x, k) => x - b.position[k])), a.name + ' and ' + b.name).toBeGreaterThan(
          (a.length + b.length) / 2,
        );
  });

  it('is kept through a save with every ship and her load', () => {
    const game = joined('battle-line');
    const again = patrol().game;
    again.resume(JSON.parse(JSON.stringify(game.checkpoint())));
    expect(exerciseOf(again.cast)?.name).toBe('Battle line');
    const load = (g: VesselBattle) => g.units.map((u) => [u.name, u.model, u.driveG, u.rack]);
    expect(load(again)).toEqual(load(game));
  });
});

describe('location drills', () => {
  it('brings two frigates up on opposite quarters as Aurora approaches Ceres', () => {
    const game = joined('ceres-pursuit');
    const { flag, space, origin } = game;
    const inbound = () => space.about(flag.position, origin);
    const start = space.state(flag, origin);
    const velocity = subtract(start.velocity, space.world('ceres', space.elapsed).velocity);
    expect(inbound().host).toBe('ceres');
    expect(Math.hypot(...inbound().at)).toBeCloseTo(6000);
    expect(velocity[0]).toBeCloseTo(-1.4);
    const frigates = ships(game, false);
    expect(frigates.map((u) => u.model)).toEqual(['jung-frigate', 'jung-frigate']);
    expect(game.targets).toEqual(frigates);
    const range = (ship: Unit) => Math.hypot(...subtract(ship.position, flag.position));
    const ranges = frigates.map(range);
    for (const ship of frigates) {
      const offset = subtract(space.state(ship, origin).position, start.position);
      expect(offset.reduce((sum, d, i) => sum + d * velocity[i], 0)).toBeLessThan(0);
    }
    const [a, b] = frigates.map((ship) => ship.position[1] - flag.position[1]);
    expect(a * b).toBeLessThan(0);
    expect(ranges[1] - ranges[0]).toBeGreaterThan(1e6);
    game.advance(20);
    expect(Math.hypot(...inbound().at)).toBeLessThan(5980);
    frigates.forEach((ship, i) => expect(range(ship)).toBeLessThan(ranges[i] - 40_000));
  });

  it('starts in lunar orbit with missiles aimed at the damaged scout', () => {
    const game = joined('lunar-rescue');
    expect(game.space.about(game.flag.position, game.origin).host).toBe('moon');
    const scout = game.units.find((u) => u.name === 'Kepler')!;
    expect(scout.hp / scout.maxHp).toBeCloseTo(0.65);
    expect(game.units.filter((u) => u.model === 'falcon')).toHaveLength(4);
    expect(game.targets.filter((u) => u.model === 'jung-bomber')).toHaveLength(4);
    expect(game.units.filter((u) => u.kind === 'Missile').map((u) => u.target)).toEqual([scout.id, scout.id]);
  });

  it('starts a high speed flyby at Mars with a cruiser and a picket pair', () => {
    const game = joined('mars-crossing');
    const { space, flag, origin } = game;
    const here = space.about(flag.position, origin);
    expect(here.host).toBe('mars');
    expect(Math.hypot(...here.at)).toBeCloseTo(5100);
    expect(game.start).toBe('Flyby');
    expect(ships(game, true).map((u) => u.model)).toContain('cruiser');
    expect(game.units.filter((u) => u.friendly && u.wingNumber)).toHaveLength(2);
    expect(Math.hypot(...subtract(game.hostiles[0].velocity, flag.velocity))).toBeGreaterThan(14_000);
  });
});

describe('a ship fights as what she is', () => {
  it('starts Falcon screen with a bomber wing, paired Falcons and real missiles inbound on Haven', () => {
    const game = joined('falcon-screen');
    const haven = game.units.find((u) => u.model === 'karuzara')!;
    const falcons = game.units.filter((u) => u.model === 'falcon');
    expect(haven.length).toBe(60_000);
    expect(falcons).toHaveLength(4);
    expect(fighterGroups(game, falcons[3].id)?.pair).toEqual([falcons[3], falcons[2]]);
    expect(game.targets.filter((u) => u.model === 'jung-bomber')).toHaveLength(6);
    const missiles = game.units.filter((u) => u.kind === 'Missile');
    expect(missiles.map((u) => u.target)).toEqual([haven.id, haven.id, haven.id]);
    expect(game.ammo.Missiles).toBe(12);
    expect(game.order('Wing')?.model).toBe('eagle');
    const again = patrol().game;
    again.resume(JSON.parse(JSON.stringify(game.checkpoint())));
    expect(again.units.map((u) => u.model)).toEqual(game.units.map((u) => u.model));
    expect(again.start).toBe('Scramble');
  });

  it('keeps the yard in free fall and gives the unarmed hulls no weapons', () => {
    const game = joined('yard-raid');
    const station = game.units.find((u) => u.model === 'jung-station')!;
    expect(ratedG(station)).toBe(0);
    expect(station.deltaV).toBe(0);
    for (const model of ['jung-station', 'jung-tug', 'scout']) {
      const unit = game.units.find((u) => u.model === model)!;
      expect(unit.rack?.guns).toBe(0);
      expect(unit.rack?.ammo).toMatchObject({ Missiles: 0, Torpedoes: 0, Slugs: 0, Drones: 0 });
    }
    game.advance(10);
    expect(station.course).toBeUndefined();
  });

  it('flies on the engines of her class', () => {
    const [battleship] = ships(joined('battle-line'), false);
    const [gunboat] = ships(joined('gunboat-pack'), false);
    expect(ratedG(battleship)).toBe(hostileThrust['jung-battleship']);
    expect(ratedG(gunboat)).toBe(hostileThrust['jung-gunboat']);
    const defender = ships(joined('battle-line'), true).find((u) => u.model === 'defender')!;
    expect(ratedG(defender)).toBe(hullDrives.defender.g);
  });

  it('fires more slugs from more guns', () => {
    const game = joined('battle-line');
    const [target] = ships(game, false);
    for (const unit of [...ships(game, true), ...ships(game, false)]) unit.mind = undefined;
    // Inside both Vigil’s pulse turret and the battleship’s rail battery.
    ahead(game, target, 2e6);
    game.tracks.acquire(target, ratedG);
    game.tracks.observe(game.units, 0, ratedG);
    const [battleship, vigil] = ['White Shield', 'Vigil'].map((name) => {
      const ship = ships(game, true).find((u) => u.name === name)!;
      const before = ship.rack!.ammo.Slugs;
      game.salvo(ship, target, 'Slugs', 20);
      return { fired: () => before - ship.rack!.ammo.Slugs, guns: ship.rack!.guns ?? 1 };
    });
    game.advance(35);
    expect(vigil.fired()).toBeGreaterThan(3);
    expect(battleship.guns).toBe(3);
    expect(battleship.fired() / vigil.fired()).toBeCloseTo(3, 0);
  });

  it('sends Jung fighters from a Jung carrier and Vipers from a raider', () => {
    const launched = (id: string) => {
      const game = joined(id);
      const [ship] = ships(game, false);
      ahead(game, ship, 2e6);
      game.tracks.observe(game.units, 60, ratedG);
      game.advance(30);
      return game.units.filter((u) => !u.friendly && u.kind === 'Fighter').map((u) => u.model + '/' + u.name);
    };
    const jung = launched('carrier-strike');
    expect(jung).toHaveLength(8);
    expect(jung[0]).toBe('jung/Jung fighter 1');
    expect(launched('standard')[0]).toBe('takaran/Viper 1');
  });
});

describe('a battle nobody can finish', () => {
  // Hurt, out of fuel and on a round orbit over Ceres for ever.
  const stranded = () => {
    const { game } = patrolAt('ceres', 1010);
    game.scenario = { hostiles: [{ name: 'Rust Heron', hull: 'vigil', hp: 70 }], tag: 'test' };
    game.engage('High orbit', 1);
    const [heron] = game.hostiles;
    heron.mind = { ...mindOf('pirate', game.time), stance: 'Break off' };
    heron.deltaV = 50;
    heron.docked = 0;
    heron.rack!.ammo = { ...heron.rack!.ammo, Missiles: 0, Torpedoes: 0, Slugs: 0, Drones: 0 };
    for (const unit of ships(game, true)) unit.mind = undefined;
    return { game, heron };
  };
  it('ends once it has been quiet for six hours', { timeout: 60_000 }, () => {
    const { game } = stranded();
    game.advance(5 * 3600);
    expect(game.result).toBe('');
    game.advance(2 * 3600);
    expect(game.result).toBe('Aurora defended');
  });
  it('goes on while one of ours is out to finish her', { timeout: 60_000 }, () => {
    const { game, heron } = stranded();
    const vigil = ships(game, true).find((u) => u.name === 'Vigil')!;
    game.commands.tasks.set(vigil.id, { kind: 'Attack', target: heron.id, offset: [0, 0, 0], planned: 1e9 });
    vigil.rack!.ammo = { ...vigil.rack!.ammo, Missiles: 0, Torpedoes: 0, Slugs: 0, Drones: 0 };
    game.advance(8 * 3600);
    expect(game.result).toBe('');
  });
});
