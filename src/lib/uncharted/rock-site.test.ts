import { describe, expect, it } from 'vitest';
import { cutRoom, raiseRig } from './bases';
import { dig } from './claims';
import { tick } from './game';
import { stow } from './goods';
import { payBerth } from './harbour';
import { core, findsAt, survey } from './prospecting';
import { siteAlt, siteLook, siteShot, siteWords, visitHold } from './rock-site';
import { rockOf, rocksIn } from './rocks';
import { RIG, RIG_HOURS, rooms, type Kit } from './rooms';
import { facts, lying, ok } from './test-kit';
import { goodsIds, HOUR, type Game } from './types';

const stock = (game: Game, kit: Kit): Game => ({ ...game, hold: goodsIds.reduce((hold, goods) => (kit[goods] ? stow(hold, goods, kit[goods]!, 0) : hold), game.hold) });
const run = (game: Game, hours: number) => tick(game, facts(game.at + hours * HOUR, game.world!, 'parked'));
const berthed = (): Game => ({ ...ok(payBerth({ ...lying('occator', 7), purse: 30_000 })), craft: [{ kind: 'wren', name: 'Wren One', pack: 'drill' }] });
const id = rocksIn({ seed: 7 }, 'shallows').find((rock) => rockOf(rock)!.n === 1)!;
const owner = (): Game => ({ ...berthed(), deeds: [{ site: id, day: 0, price: 800, taken: 0, state: 'held' }] });
const look = (game: Game, now?: number) => siteLook(game, id, now)!;

describe('a rock in the main view', () => {
  it('is seen from the berth over its own world, once it is on the plot or filed', () => {
    expect(visitHold(owner(), id)).toBeUndefined();
    expect(visitHold(berthed(), id)).toMatch(/Nobody has surveyed/);
    expect(visitHold({ ...owner(), inPort: false }, id)).toMatch(/too far off/);
    expect(visitHold(lying('shackleton'), id)).toMatch(/too far off/);
    expect(visitHold(owner(), 'haulani-rim')).toMatch(/no rock/);
    expect(siteLook(owner(), 'haulani-rim')).toBeUndefined();
  });
  it('shows a craft on its way through a core, and then says what the core found', () => {
    let game = ok(survey(berthed(), 'shallows'));
    game = tick(game, facts(game.craft[0].away!.until + 1, 'ceres', 'parked'));
    const find = findsAt(game, 'ceres')[0];
    expect(visitHold(game, find.id)).toBeUndefined();
    expect(siteWords(game, siteLook(game, find.id)!)).toMatch(/solid piece|rubble/);
    game = ok(core(game, find.id));
    const { since, until } = game.craft[0].away!;
    const half = siteLook(game, find.id, (since + until) / 2)!;
    expect(half.craft).toMatchObject({ name: 'Wren One', task: 'core', hours: 4 });
    expect(half.craft!.share).toBeCloseTo(0.5);
    expect(siteShot(half)).toBe('works');
    expect(siteWords(game, half)).toMatch(/takes a core · back in/);
    game = tick(game, facts(until + 1, 'ceres', 'parked'));
    expect(siteLook(game, find.id)!.craft).toBeUndefined();
    expect(siteWords(game, siteLook(game, find.id)!)).toMatch(/pods · |Nothing in it/);
  });
  it('shows the rig rise, and then the drill and what it has dug', () => {
    expect(look(owner())).toMatchObject({ rig: 0, drilling: false, pods: 0, open: [] });
    expect(siteShot(look(owner()))).toBe('rock');
    const game = ok(raiseRig(stock(owner(), RIG), id));
    // Bare ground stays bare until the first piece is down, but the work has begun.
    expect(look(game).rig).toBeGreaterThan(0);
    expect(look(game).rig).toBeLessThan(0.01);
    expect(look(game, game.at + (RIG_HOURS * HOUR) / 2).rig).toBeCloseTo(0.5);
    expect(siteWords(game, look(game))).toMatch(/The rig goes up · stands in/);
    const up = run(run(game, RIG_HOURS), 30);
    expect(look(up)).toMatchObject({ rig: 1, drilling: true });
    expect(look(up).pods).toBeGreaterThan(0);
    expect(siteWords(up, look(up))).toMatch(/The drill is running · \d+ of 24 pods/);
    const full = { ...up, deeds: [{ ...up.deeds[0], outpost: { ...up.deeds[0].outpost!, pods: 24 } }] };
    expect(look(full).drilling).toBe(false);
    expect(siteWords(full, look(full))).toMatch(/store is full/);
  });
  it('turns to the room under the drill, and lights it only when it is open', () => {
    let game = run(ok(raiseRig(stock(owner(), RIG), id)), RIG_HOURS);
    game = ok(cutRoom(stock(game, rooms.shaft.kit), id, 'shaft'));
    expect(look(game)).toMatchObject({ cutting: { id: 'shaft' }, open: [], drilling: true });
    expect(siteShot(look(game))).toBe('shaft');
    expect(siteWords(game, look(game))).toMatch(/The drill is on the shaft · opens in/);
    expect(siteAlt(look(game))).not.toMatch(/Lights/);
    game = run(game, rooms.shaft.hours + 1);
    expect(look(game).cutting).toBeUndefined();
    expect(look(game).open).toEqual(['shaft']);
    expect(siteShot(look(game))).toBe('works');
    expect(siteAlt(look(game))).toMatch(/A rig stands on it\. Lights are on in the shaft\./);
  });
  it('sends a craft that digs to the rig, or to the dock once there is one', () => {
    const game = ok(dig(owner(), 0, id));
    expect(look(game).craft).toMatchObject({ task: 'dig' });
    expect(look(game).craft!.hours).toBeGreaterThan(0);
    expect(siteShot(look(game))).toBe('works');
    expect(siteWords(game, look(game))).toMatch(/Wren One digs here · back in/);
    expect(siteAlt(look(game))).toMatch(/Wren One is at work/);
    const room = (id: 'shaft' | 'dock') => ({ id, since: 0, ready: 1 });
    const docked = { ...game, deeds: [{ ...game.deeds[0], base: { rooms: [room('shaft'), room('dock')], cut: 2 } }] };
    expect(siteShot(look(docked))).toBe('dock');
  });
});
