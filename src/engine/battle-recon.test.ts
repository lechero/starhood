import { describe, expect, it } from 'vitest';
import { partById } from '../lib/fitting/components';
import { gunReach, QUIET_RANGE, tacticalReach } from '../lib/flight/ranges';
import { fleetPositions } from './capitals';
import { battleEscort, battleRings, plateText } from './battle-chart';
import { batteryFor } from './battle-loadout';
import { CloseDefense } from './close-defense';
import { command, mindOf } from './raid-command';
import { duel, openSpace, park, patrol } from './battle-trials';
import { isRound, rangeTo, ratedG, VesselBattle } from './vessel-battle';

describe('the battery that actually bears', () => {
  it('scales each family by muzzle speed and damage inside passive detection', () => {
    const families: [string, number[]][] = [
      ['rail-xs rail-s rail-m rail-l rail-xl', [4000, 5500, 7500, 9700, 13000]],
      ['mac-mini mac mac-heavy mac-mega mac-spinal', [6400, 11000, 17000, 25000, 28000]],
      ['plasma-xs plasma-m plasma-l', [2800, 5300, 6900]],
      ['pulse-xs pulse-s chain-gun chain-gun-twin autocannon-50', [1900, 2700, 610, 720, 140]],
    ];
    for (const [ids, distances] of families) {
      expect(ids.split(' ').map(id => {
        const e = partById(id)!.effect;
        return e.kind === 'gun' ? gunReach(e) : undefined;
      })).toEqual(distances);
    }
    expect(tacticalReach).toEqual({ missile: 78000, torpedo: 51000, drone: 41000, rail: 7500 });
    expect(Math.max(...Object.values(tacticalReach))).toBeLessThan(QUIET_RANGE);
    expect(batteryFor('jung-striker').tubes).toBe(true);
    expect(batteryFor('vigil', { vigil: { fit: { keel: 'rail-m' } } }).gun.km).toBe(7500);
  });

  it('uses the selected escort, with no phantom tubes or flagship ammunition', () => {
    const { game, session } = patrol();
    game.assemble();
    const escort = game.units.find(u => u.model === 'vigil')!;
    const sky = { ...session.snapshot(true), ...battleEscort(game) };
    const position = fleetPositions(sky, sky.orbitFor('earth')).find(p => p.ship.hull === 'vigil')!;
    expect(position.offset).toEqual(game.space.about(escort.position, game.origin).at);
    game.engage('Close pass', 1);
    const target = game.hostiles[0];
    park(game, target, [4e6, 0, 0]);
    game.lock = target.id;
    game.tracks.acquire(target, ratedG);
    expect(game.blocked(game.flag, target, 'Slugs')).toBe('');
    expect(game.blocked(target, game.flag, 'Torpedoes')).toBe('No torpedo tubes');
    game.commands.select([escort.id]);
    const labels = battleRings(game).map(r => r.short);
    expect(labels).toContain('Pulse gun');
    expect(labels).not.toContain('Torpedoes');
    expect(game.blocked(escort, target, 'Slugs')).toBe('Past 2,700 km');
    expect(game.order('Slugs')).toBeUndefined();
    park(game, target, [2e6, 0, 0]);
    game.tracks.acquire(target, ratedG);
    const left = game.ammo.Slugs;
    const shot = game.order('Slugs')!;
    expect(shot.launcher).toBe(escort.id);
    expect(game.ammo.Slugs).toBe(left);
    expect(game.quote(escort, target, 'Slugs').seconds).toBeCloseTo(2000 / 180, 0);
  });
});

describe('recon on the fleet plot', () => {
  it('quotes without launching, flies and brakes before returning stock, including after resume', () => {
    const { game } = duel(openSpace(), [100e6, 0, 0]);
    const order = { kind: 'Move', deploy: 'Sensor', point: [2e6, 0, 0] } as const;
    const move = { ...order, point: [...order.point] as [number, number, number] };
    const quote = game.commands.quote(move);
    expect(quote.blocked).toBe('');
    expect(game.recon.available).toBe(4);
    expect(game.commands.issue(move)).toBe(true);
    const drone = game.commands.members[0];
    expect(drone.name).toBe('Sentry 1');
    expect(isRound(drone)).toBe(false);
    expect(drone.posture).toBe('link');
    expect(rangeTo(drone, game.flag)).toBe(0);
    const duration = quote.rows[0].seconds!;
    game.advance(duration + 2);
    expect(game.recon.available).toBe(3);
    expect(drone.deltaV).toBeLessThan(64000);
    expect(drone.posture).toBe('radar');
    expect(rangeTo(drone, game.flag)).toBeGreaterThan(1.9e6);
    const next = new VesselBattle('eagle', openSpace());
    next.resume(game.checkpoint());
    expect(next.recon.available).toBe(3);
    expect(next.commands.members[0].recon?.order).toBe('Patrol');
    expect(next.commands.issue({ kind: 'Form up' })).toBe(true);
    expect(next.recon.available).toBe(3);
    next.advance(duration * 2);
    expect(next.recon.available).toBe(4);
    expect(next.get(drone.id)).toBeUndefined();
  });

  it('reports the observing drone and loses its solution when either leg is masked', () => {
    const { game, rook } = duel(openSpace(), [100e6, 0, 0]);
    game.flag.posture = 'silent';
    rook.posture = 'silent';
    rook.length = 700;
    const eye = game.create('Sentry 1', 'Drones', 'Sensor', true, [0,0,0], [0,0,0], 4);
    park(game, eye, [80e6, 0, 0]);
    eye.posture = 'radar';
    expect(game.tracks.coverage(eye).radar).toBe(24000);
    const observe = () => game.tracks.observe(game.units, 1, ratedG);
    observe();
    expect(plateText(game, rook).join(' ')).toContain('Solution · Radar · Sentry 1');
    expect(game.tracks.heldBy(eye)?.source).toBe('Signals');
    game.tracks.sight = { masked: (a, b) => a === game.flag.position && b === eye.position };
    observe();
    expect(game.tracks.linkedEyes.has(eye.id)).toBe(false);
    expect(game.tracks.of(rook)?.source).toBe('Lost');
    game.tracks.sight = { masked: (a, b) => a === eye.position && b === rook.position };
    observe();
    expect(game.tracks.linkedEyes.has(eye.id)).toBe(true);
    expect(game.tracks.of(rook)?.source).toBe('Lost');
    expect(game.blocked(game.flag, rook, 'Missiles')).toBe('Track lost');
  });

  it('shadows on the raider’s orbit and relays around Earth to a silent flagship', () => {
    const { game } = patrol();
    game.engage('Far side', 3);
    const [foe] = game.hostiles;
    game.units = [game.flag, foe];
    foe.mind = undefined;
    foe.docked = 0;
    foe.posture = 'silent';
    game.flag.posture = 'silent';
    game.tracks.acquire(foe, ratedG);
    expect(game.commands.issue({ kind: 'Attack', target: foe.id, deploy: 'Scout' })).toBe(true);
    const scout = game.commands.members[0];
    game.advance(4000);
    expect(game.space.occluded(game.flag.position, foe.position, game.origin)).toBe(true);
    expect(game.tracks.of(foe)).toMatchObject({ source: 'Radar', by: scout.id });
    expect(game.blocked(game.flag, foe, 'Missiles')).toBe('Behind Earth');
    const fuel = scout.deltaV;
    game.advance(1000);
    expect(scout.deltaV).toBe(fuel);
    expect(game.commands.issue({ kind: 'Hold' })).toBe(true);
    expect(scout.recon?.order).toBe('Hold');
  });

  it('lets a raider spend one missile on a visible picket and shoot it down at close quarters', () => {
    const { game, rook } = duel(openSpace(), [20e6, 0, 0]);
    expect(game.commands.issue({ kind: 'Move', deploy: 'Scout', point: [14e6, 0, 0] })).toBe(true);
    const scout = game.commands.members[0];
    park(game, scout, [14e6, 0, 0]);
    rook.posture = 'radar';
    rook.mind = mindOf('jung', game.time);
    game.tracks.observe(game.units, 1, ratedG);
    expect(game.tracks.heldBy(scout)?.source).toBe('Signals');
    expect(game.blocked(rook, scout, 'Missiles')).toContain('needs');
    park(game, scout, [16e6, 0, 0]);
    game.tracks.observe(game.units, 1, ratedG);
    expect(game.tracks.heldBy(scout)?.source).toBe('Radar');
    const before = rook.rack!.ammo.Missiles;
    command(game, rook);
    expect(rook.rack!.ammo.Missiles).toBe(before - 1);
    expect(game.units.find(u => u.kind === 'Missile')?.target).toBe(scout.id);
    park(game, scout, [19.9e6, 0, 0]);
    const defense = new CloseDefense();
    const defend = (visible: boolean) => defense.step([rook, scout], game.time, () => 0, () => true, () => visible);
    expect(defend(false)).toHaveLength(0);
    expect(defend(true)[0]).toMatchObject({ layer: 'guns', hit: true });
    expect(scout.hp).toBe(0);
    expect(game.recon.available).toBe(3);
  });

  it('debits a live rack only on a successful launch and never refunds a loss', () => {
    const { game, session } = patrol();
    game.assemble();
    game.recon.rack = { count: () => session.industry.drones, change: recover => session.reconDrone(recover) };
    const order = { kind: 'Move' as const, deploy: 'Scout' as const, point: [0, 0, 0] as [number, number, number] };
    expect(game.commands.issue(order)).toBe(false);
    expect(game.commands.warning).toBe('Recon rack empty');
    session.industry = { ...session.industry, drones: 1 };
    const { host, at } = game.space.about(game.flag.position, game.origin);
    order.point = game.space.from(host!, [at[0] * 1.04, at[1] * 1.04, at[2] * 1.04], game.origin);
    expect(game.commands.issue(order)).toBe(true);
    expect(session.industry.drones).toBe(0);
    const scout = game.commands.members[0];
    expect(scout.name).toBe('Recon 1');
    expect(scout.posture).toBe('radar');
    const resumed = patrol().game;
    resumed.resume(JSON.parse(JSON.stringify(game.checkpoint())));
    expect(resumed.patrolling).toBe(true);
    expect(resumed.fighting).toBe(false);
    expect(resumed.commands.members[0].name).toBe(scout.name);
    expect(resumed.standDown()).toBe(false);
    scout.hp = 0;
    game.advance(1);
    expect(game.recon.available).toBe(0);
  });
});
