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

describe('a base in the main view', () => {
  const DAY = 24 * HOUR;
  const based = (gallery: NonNullable<Game['deeds'][number]['gallery']>): Game => {
    const game = owner();
    return { ...game, deeds: game.deeds.map((deed) => ({ ...deed, gallery })) };
  };
  it('is nothing before the first bay, and the camera goes to it after that', () => {
    expect(look(owner()).base).toBeUndefined();
    expect(look(based({ bays: [], store: {} })).base).toBeUndefined();
    const game = based({ bays: [{ id: 'sun', since: -9, ready: -1 }], store: {} });
    expect(look(game).base).toMatchObject({ bays: [{ id: 'sun', state: 'runs' }], town: false });
    expect(siteAlt(look(game))).toMatch(/the sun field/);
  });
  it('shows what waits, what goes up, what runs and what stands still', () => {
    const { at } = owner(), game = based({
      bays: [{ id: 'sun', since: 0, ready: at - DAY, ran: 1 }, { id: 'smelter', since: 0, ready: at - DAY, rest: true }, { id: 'kiln', since: at, ready: at + DAY }, { id: 'habitat', since: at }, { id: 'still', since: 0, ready: at - DAY, ran: 0 }],
      store: {},
    });
    const { base } = look(game);
    expect(base!.bays.map((b) => b.state)).toEqual(['runs', 'still', 'cut', 'waits', 'still']);
    // Three days of four.
    expect(base!.bays[2].share).toBeCloseTo(0.75);
    expect(new Set(base!.bays.map((b) => b.plot)).size).toBe(5);
    expect(siteWords(game, look(game))).toBe('The kiln goes up · open in 24h');
    expect(look(game, at + 2 * DAY).base!.bays[2].state).toBe('runs');
    expect(siteAlt(look(game))).toMatch(/Dark and still: the smelter, the still\./);
  });
  it('is a town with twelve people, and a hull on its slip grows by the day', () => {
    const { at } = owner(), game = based({
      bays: [{ id: 'habitat', since: -9, ready: -3 }, { id: 'habitat', since: -9, ready: -2 }, { id: 'slip', since: -9, ready: -1 }], store: {}, name: 'Anvil Row', hull: { name: 'Firstborn', ready: at + 10 * DAY },
    });
    const { base } = look(game);
    expect(base).toMatchObject({ name: 'Anvil Row', town: true, people: 12, hull: { name: 'Firstborn', kind: 'ox' } });
    expect(base!.hull!.share).toBeCloseTo(0.75);
    expect(look(game, at + 20 * DAY).base!.hull!.share).toBe(1);
    expect(siteWords(game, look(game))).toBe('Firstborn is on the slip · 75% of her, done in 10d');
    expect(siteAlt(look(game))).toMatch(/2 of habitat|Anvil Row stands over it in lights/);
  });
  it('takes a bay nobody has heard of for a bay like any other', () => {
    const game = based({ bays: [{ id: 'perfumery' as never, since: -9, ready: -1 }], store: {} });
    expect(look(game).base!.bays[0]).toMatchObject({ id: 'perfumery', state: 'runs' });
    expect(siteAlt(look(game))).toMatch(/the bay/);
  });
});
