import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../lib/astro/kepler';
import { flyRaid } from './air-raid-trials';
import { battleMission } from './battle-mission';
import { castOf, exerciseById, exercises } from './battle-scenarios';
import { practice } from './battle-trials';
import { debrief } from './cac/debrief';
import { airPicture, airReport } from './cac/picture';
import { VesselBattle } from './vessel-battle';

const raids = exercises.filter((e) => e.raid);
function opened(id: string, seed = 1) {
  const exercise = exerciseById(id)!;
  const { game, orbit } = practice(exercise.location) as ReturnType<typeof practice> & { orbit: never };
  game.scenario = castOf(exercise);
  game.assemble();
  game.engage(exercise.start, seed);
  return { game, orbit, exercise };
}
const raiders = (game: VesselBattle, wave?: number) =>
  game.units.filter((u) => u.raid && u.hp && (wave === undefined || u.raid.wave === wave));
const from = (game: VesselBattle, at: Vec3) => at.map((x, i) => x - game.flag.position[i]) as Vec3;
const turn = (a: Vec3, b: Vec3) =>
  (180 / Math.PI) * Math.acos((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b)));
/** The least and the most of the angle between two halves of a wave, seen from the carrier. */
const middle = (game: VesselBattle, side: number, wave = 0) => {
  const half = raiders(game, wave).filter((u) => u.raid!.side === side);
  return [0, 1, 2].map((i) => half.reduce((s, u) => s + from(game, u.position)[i], 0) / half.length) as Vec3;
};

describe('the raids on the air wing', () => {
  it.each(raids)(
    '$name opens with every wave on its way, and the ships that sent them out of sight',
    ({ id, raid }) => {
      const { game } = opened(id);
      expect(raiders(game)).toHaveLength(raid!.waves.reduce((sum, w) => sum + w.craft, 0));
      for (const u of game.hostiles.filter((u) => u.kind === 'Ship')) {
        expect(Math.hypot(...from(game, u.position))).toBeGreaterThan(1e7);
        expect(game.tracks.known(u)).toBe(false);
      }
      expect(airPicture(game).groups.every((g) => g.kind === 'Craft')).toBe(true);
      expect(raid!.goal).toMatch(/\.$/);
    },
  );
  it('come from another side with another seed, but not in the lesson', () => {
    const at = (id: string, seed: number) => from(opened(id, seed).game, raiders(opened(id, seed).game, 0)[0].position);
    expect(turn(at('two-sides', 1), at('two-sides', 2))).toBeGreaterThan(10);
    expect(turn(at('first-watch', 1), at('first-watch', 2))).toBeLessThan(5);
  });

  it('first-watch is won by whoever does what Lt. Park says, and lost by whoever does nothing', () => {
    const { game } = opened('first-watch');
    const attack = (name: string, group: string) => {
      const air = airPicture(game);
      game.commands.select(air.flights.find((f) => f.name === name)!.members.map((t) => t.id));
      const target = air.groups.find((g) => g.name === group)!.members[0].id;
      expect(game.commands.issue({ kind: 'Attack', target })).toBe(true);
    };
    attack('Picket pair 1', 'Lead group');
    game.deck!.launch('eagles', false, 0);
    game.advance(60);
    attack('Alpha 1', 'Second group');
    while (!game.result && game.battleTime < 1500) game.advance(5);
    expect(game.raid!.won).toBe(true);
    expect(battleMission(game)).toMatchObject({ won: true, after: '0 of 6 raiders got through' });
    expect(debrief(airReport(game)).title).toBe('Clean sweep');
    expect(flyRaid('first-watch', 1, 'Nobody').trial.won).toBe(false);
  }, 60_000);

  it('a feint draws the wing to one side while the strike goes for the other ship', () => {
    const { trial, game } = flyRaid('feint', 1, 'Nobody');
    expect(trial.won).toBe(false);
    // The fighters turned back without a shot at Aurora.
    expect(trial.turned).toBeGreaterThanOrEqual(6);
    expect(game.flag.hp).toBe(game.flag.maxHp);
    expect(flyRaid('feint', 1, 'Controller').trial.won).toBe(true);
  }, 60_000);

  it('a wave that splits comes in from two sides, and one goes high and low', () => {
    for (const tactic of ['Split', 'High and low'] as const) {
      const exercise = exerciseById('two-sides')!;
      const { game } = practice(exercise.location);
      const wave = { craft: 8, kind: 'Bombers', from: 0, km: 700, speed: 1200, missiles: 2, tactic } as const;
      game.scenario = castOf({ ...exercise, pickets: 0, raid: { ...exercise.raid!, waves: [wave] } });
      game.assemble();
      game.engage(exercise.start, 1);
      expect(turn(middle(game, 1), middle(game, -1))).toBeLessThan(8);
      let most = 0;
      for (let t = 0; t < 400; t += 10) {
        game.advance(10);
        if (raiders(game).length > 4) most = Math.max(most, turn(middle(game, 1), middle(game, -1)));
      }
      expect(most, tactic).toBeGreaterThan(25);
    }
  }, 60_000);

  it('goes on after a save just as it would have without one', () => {
    const { game, orbit, exercise } = opened('two-sides');
    game.advance(200);
    const next = new VesselBattle('eagle', orbit, true);
    next.scenario = castOf(exercise);
    next.resume(JSON.parse(JSON.stringify(game.checkpoint())));
    expect(next.raid?.plan).toEqual(game.raid!.plan);
    expect(next.ledger.raiders).toEqual(game.ledger.raiders);
    expect(raiders(next).map((u) => u.raid)).toEqual(raiders(game).map((u) => u.raid));
    next.advance(60);
    expect(next.ledger.raiders.all).toBe(16);
  }, 30_000);
});
