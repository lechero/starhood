import { describe, expect, it } from 'vitest';
import { castOf, exerciseById } from './battle-scenarios';
import { practice, stationSpace } from './battle-trials';
import { deckBoard, lowSpare, timeHome, type AirDeck } from './deck-board';
import { turnRound } from './aurora/turn-round';
import { craftDrive } from './aurora/flight-physics';
import { laneStagger, tubeCycle } from './aurora/squadrons';
import { transfer } from './aurora/live-sortie';
import { releaseTime } from './aurora/catapult';
import { brief, refusal } from './deck-orders';
import { VesselBattle, type Unit } from './vessel-battle';

const full = craftDrive.eagles.deltaV;
function patrol() {
  const game = new VesselBattle('eagle', stationSpace(), true);
  game.assemble();
  return { game, deck: game.deck! };
}
// The raiders of this exercise stay thousands of kilometres away for hours.
function fight(id = 'carrier-strike') {
  const exercise = exerciseById(id)!;
  const { game } = practice(exercise.location, exercise.carrier);
  game.scenario = castOf(exercise);
  game.assemble();
  game.engage(exercise.start, 3);
  return { game, deck: game.deck! };
}
const board = (game: VesselBattle): AirDeck => deckBoard(game.deck!, game.now);
const flight = (game: VesselBattle, name: string) => board(game).flights.find((f) => f.name === name)!;
const units = (game: VesselBattle) => game.deck!.active.map((s) => s.unit!);
// The screen looks a little ahead of the last whole step. Settle that first.
function drain(game: VesselBattle, deltaV: number) {
  game.commit();
  for (const unit of units(game)) unit.deltaV = deltaV;
}
function until(game: VesselBattle, done: () => boolean, most = 900) {
  const start = game.time;
  while (!done() && game.time - start < most) game.advance(1);
  expect(done()).toBe(true);
  return game.time - start;
}

describe('the turn-round', () => {
  it('sends a flight out, home, through the hangar and out again while the fight goes on', () => {
    const { game, deck } = fight();
    deck.launch('eagles', false);
    game.advance(60);
    expect(flight(game, 'Alpha 1')).toMatchObject({ out: 4, ready: 0, state: 'Out' });
    drain(game, 2500);
    units(game)[1].hp = 20;
    const quoted = flight(game, 'Alpha 1');
    const called = game.time;
    deck.recall(units(game));
    until(game, () => !deck.active.length);
    const landed = game.time;
    expect(Math.abs(landed - called - quoted.home!)).toBeLessThan(6);
    const down = flight(game, 'Alpha 1');
    expect(down).toMatchObject({ out: 0, ready: 0, state: 'Turn-round' });
    expect(deck.launch('eagles', false, 0, { flight: 0 })).toBeUndefined();
    // Two hoses a side, so the whole flight is in hand at once.
    expect(board(game).crews).toEqual({ busy: 4, waiting: 0 });
    until(game, () => flight(game, 'Alpha 1').ready === 4);
    expect(Math.abs(game.time - called - quoted.again!)).toBeLessThan(15);
    expect(game.time - landed).toBeGreaterThan(turnRound.stow + 60);
    for (const slot of deck.flight({ squadron: 0, flight: 0 })) expect(slot).toMatchObject({ hp: 24, fuel: full });
    expect(game.fighting).toBe(true);
    const first = deck.launch('eagles', false, 0, { flight: 0 })!;
    expect(first.deltaV).toBe(full);
    // Her pilots have to be called first.
    expect(first.ignition).toBeCloseTo(turnRound.man + transfer + releaseTime, 6);
    until(game, () => units(game).every((u) => !u.deck!.launching));
  });

  it('lets a third flight wait for a crew', () => {
    const { game, deck } = fight();
    deck.launch('eagles', true);
    game.advance(60);
    drain(game, 2500);
    deck.recall(units(game));
    until(game, () => !deck.active.length);
    expect(board(game).crews).toEqual({ busy: 8, waiting: 4 });
    const times = ['Alpha 1', 'Alpha 2', 'Alpha 3'].map((name) => flight(game, name).seconds!);
    expect(Math.max(...times)).toBeGreaterThan(1.5 * Math.min(...times));
  });

  it('sends her early with what is in the tank', () => {
    const { game, deck } = fight();
    deck.launch('eagles', false);
    game.advance(60);
    drain(game, 1500);
    deck.recall(units(game));
    until(game, () => !deck.active.length);
    expect(flight(game, 'Alpha 1').early).toBeUndefined();
    game.advance(turnRound.stow + 50);
    const { early } = flight(game, 'Alpha 1');
    expect(early!.craft).toBe(4);
    expect(early!.fuel).toBeGreaterThan(0.3);
    expect(early!.fuel).toBeLessThan(0.9);
    const first = deck.launch('eagles', false, 0, { flight: 0, early: true })!;
    expect(units(game)).toHaveLength(4);
    expect(Math.min(...units(game).map((u) => u.deltaV)) / full).toBeCloseTo(early!.fuel, 6);
    expect(Math.max(...units(game).map((u) => u.ignition))).toBeCloseTo(early!.away, 6);
    expect(first.ignition).toBeGreaterThan(turnRound.man);
    expect(board(game).crews).toEqual({ busy: 0, waiting: 0 });
  });

  it('leaves a patrol the fuel it has burnt, and starts on the low ones when a fight begins', () => {
    const { game, deck } = patrol();
    deck.launch('eagles', false);
    game.advance(30);
    drain(game, 2500);
    const [hurt, fresh] = units(game);
    hurt.hp = 10;
    fresh.deltaV = 4900;
    deck.recall(units(game));
    until(game, () => !deck.active.length);
    const [a, b, c] = deck.flight({ squadron: 0, flight: 0 });
    expect(deck.turn.size).toBe(0);
    expect(a.hp).toBe(10);
    expect(c.fuel).toBeLessThan(2500);
    expect(b.fuel).toBeGreaterThan(4000);
    game.engage('Inbound', 3);
    // The clock takes long strides while the raiders are far away.
    until(game, () => deck.turn.size > 0, 60);
    expect([a, b, c].map((slot) => deck.turn.has(slot.index))).toEqual([true, false, true]);
    // She is on her stand already, so the hose goes on at once and she may leave early.
    expect(deck.available('eagles', true)).toContain(c);
    until(game, () => !deck.turn.size);
    expect(a).toMatchObject({ hp: 24, fuel: full });
    expect(c.fuel).toBe(full);
  });

  it('comes back from a save, and an older save still loads', () => {
    const { game, deck } = patrol();
    deck.launch('eagles', false);
    game.advance(60);
    drain(game, 2500);
    deck.recall(units(game));
    deck.standTo({ squadron: 1, flight: 2 });
    until(game, () => !deck.active.length);
    deck.clear(true);
    game.advance(5);
    const save = JSON.parse(JSON.stringify(game.checkpoint())) as ReturnType<VesselBattle['checkpoint']>;
    const before = board(game);
    const load = (from: typeof save) => {
      const again = new VesselBattle('eagle', stationSpace(), true);
      again.resume(from);
      return again;
    };
    expect(board(load(save))).toEqual(before);
    const old = structuredClone(save);
    const tubes = [['-1:0', 12]];
    old.deck = {
      combat: false,
      tubes,
      slots: old.deck!.slots.map((slot) => ({ ...slot, flown: undefined })),
    } as unknown as typeof old.deck;
    const aged = load(old);
    expect(board(aged).crews).toEqual({ busy: 0, waiting: 0 });
    expect(aged.deck!.alert).toBeUndefined();
    expect(aged.deck!.clearing).toBeUndefined();
    expect(flight(aged, 'Bravo 1').ready).toBe(4);
  });
});

describe('the tubes', () => {
  it('fires each tube once a cycle and says so before the order', () => {
    const { game, deck } = patrol();
    const away = transfer + releaseTime;
    expect(flight(game, 'Alpha 1').away).toBeCloseTo(away + laneStagger, 6);
    deck.launch('eagles', false);
    expect(flight(game, 'Alpha 2').away).toBeCloseTo(away + laneStagger + tubeCycle, 6);
    expect(board(game)).toMatchObject({ launching: 4 });
    expect(board(game).tubes[0]).toBeCloseTo(tubeCycle, 6);
    game.advance(3);
    expect(board(game).tubes[0]).toBeCloseTo(tubeCycle - 3, 6);
  });

  it('rolls the flight on alert back to let another one by', () => {
    const { game, deck } = fight();
    deck.standTo({ squadron: 2, flight: 0 });
    expect(flight(game, 'Charlie 1')).toMatchObject({ state: 'On alert', seconds: turnRound.swap });
    const plain = flight(game, 'Alpha 1').away!;
    game.advance(turnRound.swap + 1);
    expect(flight(game, 'Alpha 1').away).toBeCloseTo(plain + turnRound.swap, 6);
    expect(flight(game, 'Charlie 1').away).toBeCloseTo(plain, 6);
    deck.standTo();
    expect(flight(game, 'Alpha 1').away).toBeCloseTo(plain, 6);
  });
});

describe('the alert', () => {
  it('launches her at what closes on the carrier and leaves the admiral’s selection alone', () => {
    const { game, deck } = fight('scramble');
    game.commands.select([game.units.find((u) => u.name === 'Picket 1')!.id]);
    const selected = [...game.commands.selected];
    deck.standTo({ squadron: 1, flight: 1 });
    game.advance(turnRound.swap - 1);
    expect(deck.active).toHaveLength(0);
    game.advance(2);
    expect(units(game).map((u) => u.deck!.seat!.flight)).toEqual([1, 1, 1, 1]);
    expect(units(game).every((u) => game.commands.tasks.get(u.id)?.kind === 'Patrol')).toBe(true);
    expect([...game.commands.selected]).toEqual(selected);
    expect(game.log.some((e) => e.text.startsWith('Bravo 2 · Alert launch'))).toBe(true);
    // She is still on alert, for when she is home and ready again.
    expect(flight(game, 'Bravo 2').alert).toBe(true);
  });

  it('stays aboard while nothing comes near', () => {
    const { game, deck } = fight();
    deck.standTo({ squadron: 0, flight: 0 });
    game.advance(60);
    expect(deck.active).toHaveLength(0);
  });
});

describe('a cleared deck', () => {
  it('sends back whoever has not rolled, and takes the Petrels off the apron', () => {
    const { game, deck } = patrol();
    deck.launch('eagles', true);
    game.advance(1);
    deck.clear(true);
    // The first pair is on the rails by now and goes.
    expect(deck.active.length).toBeLessThan(12);
    expect(units(game).every((u) => u.deck!.stage !== 'Standby')).toBe(true);
    expect(deck.launch('eagles', false)).toBeUndefined();
    expect(deck.launch('petrels', false)).toBeUndefined();
    expect(deck.lanes).toEqual(['standing', 'open', 'standing']);
    game.advance(turnRound.clear + 0.1);
    expect(deck.lanes).toEqual(['open', 'open', 'open']);
    expect(deck.below(-1)).toBe(true);
    deck.clear(false);
    expect(deck.lanes).toEqual(['inbound', 'open', 'inbound']);
    expect(deck.available('petrels')).toHaveLength(0);
    game.advance(turnRound.clear + 0.1);
    expect(deck.lanes).toEqual(['standing', 'open', 'standing']);
    expect(deck.available('petrels')).toHaveLength(2);
  });

  it('brings a squadron down sooner, and opens again when the last is below', () => {
    const land = (clear: boolean) => {
      const { game, deck } = patrol();
      deck.launch('eagles', true);
      deck.launch('eagles', true);
      game.advance(60);
      if (clear) deck.clear(true);
      game.advance(turnRound.clear + 1);
      deck.recall(units(game));
      game.advance(1);
      // Cleared only now, the Petrels are out of the way for the last of them.
      if (!clear) expect(board(game).saves).toBeGreaterThan(5);
      const last = board(game).landings.at(-1)!.seconds;
      const took = until(game, () => !deck.active.length);
      expect(Math.abs(took - last)).toBeLessThan(0.15 * took);
      expect(deck.clearing).toBeUndefined();
      return took;
    };
    expect(land(false) - land(true)).toBeGreaterThan(20);
  });
});

describe('low on fuel', () => {
  it('names those who should go home, before they have to', () => {
    const { game, deck } = fight();
    deck.launch('eagles', false);
    game.advance(60);
    game.commit();
    const [low, most, full] = units(game);
    low.deltaV = deck.bingo(low) + 50;
    most.deltaV = deck.bingo(most) + lowSpare - 50;
    full.deltaV = deck.bingo(full) + lowSpare + 50;
    const { low: named, lowHome } = board(game);
    expect(named).toEqual([low.id, most.id]);
    deck.recall(game.units.filter((u) => named.includes(u.id)));
    expect(board(game)).toMatchObject({ low: [], landings: { length: 2 } });
    const took = until(game, () => deck.active.length === 2);
    expect(Math.abs(took - lowHome!)).toBeLessThan(6);
  });

  it('lines them up by when they come, not by how far they are', () => {
    const { game, deck } = fight();
    deck.launch('eagles', false);
    game.advance(60);
    game.commit();
    // The nearest two have to save their fuel. The others overtake them.
    for (const [i, unit] of units(game).entries()) {
      unit.position = unit.position.map((x, axis) => x + (axis ? 0 : 1000 * (300 + 20 * i))) as typeof unit.position;
      unit.deltaV = i < 2 ? 1000 : 5000;
    }
    deck.track();
    deck.recall(units(game));
    const { landings, flights } = board(game);
    const times = landings.map((l) => l.seconds);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(landings.slice(-2).map((l) => l.id)).toEqual(
      units(game)
        .slice(0, 2)
        .map((u) => u.id),
    );
    expect(flights[0].seconds).toBe(Math.max(...times));
  });
});

describe('a sortie with an order', () => {
  it('goes straight for a hostile and keeps what the admiral has selected', () => {
    const { game, deck } = fight('scramble');
    const foe = game.targets.find((u) => u.kind === 'Fighter')!;
    const selected = [...game.commands.selected];
    expect(refusal(game, { kind: 'Attack', target: foe.id })).toBe('');
    deck.launch('eagles', false, 2, { flight: 1 });
    expect(brief(game, units(game), { kind: 'Attack', target: foe.id })).toBe(true);
    expect([...game.commands.selected]).toEqual(selected);
    expect(units(game).map((u) => game.commands.tasks.get(u.id))).toEqual(
      units(game).map(() => expect.objectContaining({ kind: 'Attack', target: foe.id })),
    );
    until(game, () => units(game).every((u) => u.deck!.stage === 'Under orders'), 30);
  });

  it('is refused on deck for the same reasons as in the air', () => {
    const { game, deck } = fight();
    const far = game.units.find((u) => !u.friendly && u.kind === 'Ship')!;
    const orders = [
      { kind: 'Attack', target: far.id },
      { kind: 'Attack', target: game.flag.id },
      { kind: 'Defend', target: game.flag.id, priority: 'Any' },
      { kind: 'Defend', target: far.id, priority: 'Any' },
    ] as const;
    const before = orders.map((order) => refusal(game, order));
    deck.launch('eagles', false);
    game.advance(20);
    const ids = units(game).map((u: Unit) => u.id);
    expect(before.map(Boolean)).toEqual(orders.map((order) => !!game.commands.quote(order, ids).blocked));
    expect(before.map(Boolean)).toEqual([true, true, false, true]);
  });
});

it.each([20, 50, 100, 300, 1000])('knows the way home from %i km', (km) => {
  const { game, deck } = patrol();
  deck.launch('eagles', false);
  game.advance(40);
  game.commit();
  const [x, y, z] = game.flag.position;
  units(game).forEach((u, i) => {
    u.position = [x + 1000 * km, y + 200 * i, z + 300];
    u.velocity = [...game.flag.velocity];
  });
  game.advance(0.1);
  const { home } = flight(game, 'Alpha 1');
  deck.recall(units(game));
  const took = until(game, () => !deck.active.length, 2000);
  expect(Math.abs(took - home!)).toBeLessThan(5 + 0.04 * took);
  expect(timeHome(1000 * km)).toBeLessThan(took);
});
