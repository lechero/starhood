import { describe, expect, it } from 'vitest';
import { castOf, exerciseById } from '../battle-scenarios';
import { practice, stationSpace } from '../battle-trials';
import { deckBoard } from '../deck-board';
import { transfer } from '../aurora/live-sortie';
import { releaseTime } from '../aurora/catapult';
import { craftPlans, isCraftId } from '../craft/plans';
import { VesselBattle } from '../vessel-battle';
import { mouth, simurghGear } from './flight-gear';
import { measured } from './measure';
import { bow, fitsMouth, fitsTube, lane, lift, muzzle, tubes } from './ship';

const { seats, squadrons } = simurghGear.plan;
function patrol() {
  const game = new VesselBattle('eagle', stationSpace(), 'simurgh');
  game.assemble();
  return { game, deck: game.deck! };
}
function fight() {
  const exercise = exerciseById('simurgh')!;
  const { game } = practice(exercise.location, exercise.carrier);
  game.scenario = castOf(exercise);
  game.assemble();
  game.engage(exercise.start, 3);
  return { game, deck: game.deck! };
}
const away = ({ deck }: ReturnType<typeof patrol>) => !deck.active.some((s) => s.rig.launching);
function until(game: VesselBattle, done: () => boolean, most = 600) {
  const start = game.time;
  while (!done() && game.time - start < most) game.advance(0.5);
  expect(done()).toBe(true);
  return game.time - start;
}

describe('her wing', () => {
  it('is no larger than the one of Aurora, and every craft fits the way she leaves by', () => {
    expect(seats).toHaveLength(44);
    expect(new Set(seats.map((s) => s.name)).size).toBe(seats.length);
    expect(new Set(seats.map((s) => s.stand)).size).toBe(seats.length);
    for (const { seats: wing } of squadrons) {
      const model = simurghGear.model(wing[0]);
      const hull = typeof model === 'string' ? model : model.hull;
      if (!isCraftId(hull)) throw new Error(hull);
      expect(craftPlans[hull].ready).toBe(true);
      const size = measured(hull);
      expect(fitsTube(size), hull).toBe(wing[0].lane !== mouth);
      expect(fitsMouth(size), hull).toBe(true);
    }
  });
  it('gives each craft of a squadron a tube of her own, and the next squadron other ones', () => {
    for (const { seats: wing } of squadrons.slice(0, 3))
      expect(new Set(wing.map((s) => s.side + ':' + s.lane)).size).toBe(wing.length);
    const pair = [...squadrons[0].seats, ...squadrons[1].seats];
    expect(new Set(pair.map((s) => s.side + ':' + s.lane)).size).toBe(pair.length);
    expect(Math.max(...seats.map((s) => s.lane))).toBe(mouth);
  });
  it('has a place of her own for each of them, in the stack and on station', () => {
    const { deck } = patrol();
    for (const place of ['station', 'stack'] as const) {
      const at = deck.slots.map((s) => s.rig[place]);
      for (const [i, a] of at.entries())
        for (const b of at.slice(i + 1)) expect(Math.hypot(...a.map((x, k) => x - b[k])), place).toBeGreaterThan(20);
    }
  });
});

describe('her deck', () => {
  it('throws a squadron out at once, from the muzzles of the tubes', () => {
    const { game, deck } = patrol();
    deck.launch('eagles', true, 0);
    const delays = deck.active.map((s) => s.rig.delay);
    expect(Math.max(...delays)).toBeLessThan(1.1);
    for (const { rig, seat } of deck.active) {
      const [x, y] = muzzle(seat!.lane);
      const shot = { at: undefined as number[] | undefined };
      while (!shot.at && game.time < 20) {
        if (rig.stage === 'Clear bow') shot.at = [...rig.position];
        else game.advance(1 / 60);
      }
      expect(shot.at![1]).toBeCloseTo(seat!.side * y, -1);
      expect(shot.at![0] - x).toBeLessThan(80);
      expect(Math.abs(rig.position[1])).toBeGreaterThan(lane.width / 2);
    }
    expect(until(game, () => away({ game, deck }))).toBeLessThan(12);
  });
  it('sends the Super Falcons from the mouth, two at a time', () => {
    const { game, deck } = patrol();
    deck.launch('eagles', true, 3);
    const delays = deck.active.map((s) => s.rig.delay).sort((a, b) => a - b);
    expect(delays).toEqual([0, 0, 5, 5, 10, 10, 15, 15]);
    game.advance(transfer + releaseTime + 0.1);
    const first = deck.active.filter((s) => s.rig.position[0] > bow);
    expect(first).toHaveLength(2);
    expect(first.every((s) => Math.abs(s.rig.position[1]) < 42)).toBe(true);
  });
  it('takes them in over the stern and down the lift, when the board says so', () => {
    const { game, deck } = patrol();
    for (const squadron of [0, 1]) deck.launch('eagles', true, squadron);
    until(game, () => away({ game, deck }));
    game.advance(40);
    deck.recall(deck.active.map((s) => s.unit!));
    const said = Math.max(...deckBoard(deck, game.now).landings.map((l) => l.seconds));
    const slots = [...deck.active];
    let low = 0;
    const took = until(game, () => {
      for (const { rig, unit } of slots) {
        if (!unit || rig.stage !== 'Descent') continue;
        low++;
        // Over the lane all the way, and never into the deck.
        expect(Math.abs(rig.position[1])).toBeLessThan(lane.width / 2);
        expect(rig.position[2]).toBeGreaterThan(20);
        expect(rig.position[0]).toBeLessThan(lift.x + lift.length / 2);
      }
      return !deck.active.length;
    });
    expect(low).toBeGreaterThan(100);
    expect(Math.abs(took - said)).toBeLessThan(8);
  });
  it('has no apron, so there is nothing to clear', () => {
    const { deck, game } = patrol();
    expect(deckBoard(deck, game.now)).toMatchObject({ apron: false, saves: 0, tubes: { length: 2 * tubes.side + 2 } });
    expect(deck.apronOpen()).toBe(false);
    expect(deck.launch('petrels', true)).toBeUndefined();
  });
});

describe('the exercise', () => {
  it('puts her in the place of Aurora, with rail guns and no missiles', () => {
    const { game } = fight();
    expect(game.flag).toMatchObject({ name: 'Simurgh', model: 'simurgh', length: 1920, hp: 240, driveG: 0.55 });
    expect(game.units.some((u) => u.model === 'aurora')).toBe(false);
    expect(game.ammo).toMatchObject({ Missiles: 0, Torpedoes: 0, Slugs: 160 });
    expect(game.battery(game.flag).gun.km).toBeGreaterThan(0);
  });
  it('turns a squadron round while the fight goes on', () => {
    const { game, deck } = fight();
    deck.launch('eagles', true, 1);
    until(game, () => away({ game, deck }));
    game.advance(20);
    deck.recall(deck.active.map((s) => s.unit!));
    until(game, () => !deck.active.length);
    // Eight crews a side: the whole squadron is in hand.
    expect(deckBoard(deck, game.now).crews).toEqual({ busy: 12, waiting: 0 });
    until(game, () => !deck.turn.size);
    expect(deck.launch('eagles', true, 1)).toBeDefined();
    expect(deck.active).toHaveLength(12);
    expect(game.fighting).toBe(true);
  });
  it('comes back from a save, and only on her own deck', () => {
    const exercise = exerciseById('simurgh')!;
    const { game, deck } = patrol();
    game.scenario = castOf(exercise);
    game.engage(exercise.start, 3);
    deck.launch('eagles', false, 2);
    game.advance(10);
    const save = JSON.parse(JSON.stringify(game.checkpoint()));
    const same = new VesselBattle('eagle', stationSpace(), 'simurgh');
    same.resume(save);
    expect(same.flag.name).toBe('Simurgh');
    expect(same.deck!.active.map((s) => s.unit!.name)).toEqual(deck.active.map((s) => s.unit!.name));
    expect(() => new VesselBattle('eagle', stationSpace(), true).resume(save)).toThrow();
  });
});
