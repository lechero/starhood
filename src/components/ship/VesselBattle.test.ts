import { flush } from 'solid-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { gather, openSpace, park, patrol } from '~/engine/battle-trials';
import { PracticeOrbit } from '~/engine/practice-orbit';
import type { OrbitField } from '~/engine/orbit-field';
import type { BattleScenario } from '~/engine/vessel-battle';
import { createBattleControls } from './VesselBattle';
import { createFlightDraft } from './BattleBridge';

// A fight in open space at arm's length, or at Aurora's own station.
const station = () => patrol().orbit;
function startBattle(field: () => OrbitField = openSpace) {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const frame = vi.fn();
  const hold = vi.fn();
  const battle = createBattleControls(
    () => {},
    frame,
    () => 'eagle',
    hold,
    field,
  );
  battle.show();
  gather(battle.game()!);
  // At a real station a fight opens paused.
  if (!battle.running()) battle.toggle();
  flush();
  return { battle, frame, hold };
}

afterEach(() => vi.unstubAllGlobals());

it('advances the same physics at the selected speed across local and orbital camera changes', () => {
  const { battle } = startBattle();
  const local = startBattle().battle;
  for (const one of [battle, local]) {
    one.setCareful(false);
    one.setSpeed(10);
  }
  flush();
  for (let i = 1; i <= 80; i++) {
    battle.tick(i * 125, 0.025, i <= 4 || i > 76);
    local.tick(i * 125, 0.025, true);
    flush();
    if (i === 40) {
      expect(battle.running()).toBe(true);
      expect(battle.status()).toBe('0:10');
    }
  }
  expect(battle.hud()).toEqual(local.hud());
  expect(battle.hud().time).toBeCloseTo(20);
});

it('keeps the orbital camera in place when a followed missile expires and the battle ends', () => {
  const { battle, frame } = startBattle();
  battle.setCareful(false);
  battle.order('Missiles');
  flush();
  const shot = battle.launch()!;
  battle.focus(shot);
  flush();
  frame.mockClear();
  const layer = battle.tick(20000, 20, false)!;
  flush();
  expect(layer.game.get(shot)).toBeUndefined();
  expect(layer.focus).toBe(layer.game.flag);
  expect(battle.hud().focus.id).toBe(layer.game.flag.id);
  layer.game.commit();
  for (const raider of layer.game.targets) raider.hp = 0;
  battle.tick(120000, 100, false);
  flush();
  expect(frame).not.toHaveBeenCalled();
  expect(battle.hud().result).toBeTruthy();
  expect(battle.running()).toBe(false);
  expect(battle.status()).toBe('Won');
});

it('keeps explicit pause and hide independent of zoom, and resumes without catch-up', () => {
  const { battle } = startBattle();
  battle.tick(1000, 1, true);
  battle.toggle();
  flush();
  battle.tick(11000, 10, false);
  battle.tick(12000, 1, true);
  flush();
  expect(battle.hud().time).toBeCloseTo(1);
  expect(battle.status()).toBe('Paused');
  battle.toggle();
  flush();
  battle.tick(13000, 1, false);
  battle.hide();
  flush();
  expect(battle.running()).toBe(false);
  expect(battle.tick(18000, 5, true)).toBeUndefined();
  battle.show();
  flush();
  battle.tick(19000, 1, false);
  flush();
  expect(battle.hud().time).toBeCloseTo(3);
});

it('slows down by itself for an impact, and says why', () => {
  const { battle } = startBattle();
  const game = battle.game()!;
  const [rook] = game.targets;
  battle.setSpeed(60);
  flush();
  game.launch(rook, game.flag, 'Missiles');
  // It has to be seen before anybody can be told of it.
  battle.tick(16, 0.002, false);
  battle.tick(100, 0.1, false);
  flush();
  expect(battle.notice()).toMatch(/^1× · .*M01|^1× · .*issile/);
  // A tenth of a second for the viewer, and no more for the battle.
  expect(game.now).toBeCloseTo(0.22, 1);
  // The new contact took the clock down to 10×, and left it there.
  expect(battle.speed()).toBe(10);
  battle.setCareful(false);
  battle.tick(200, 0.1, false);
  expect(game.now).toBeCloseTo(1.2, 1);
});

it('zooms from an orbital contact to its live model without changing the firing order', () => {
  const { battle, frame } = startBattle();
  battle.order('Missiles');
  battle.tick(3000, 3, false);
  battle.panel('contacts');
  flush();
  const target = battle.hud().target!.id;
  const ship = battle.hud().contacts.find((c) => c.kind === 'Ship' && !c.friendly && c.id !== target)!;
  const missile = battle.hud().contacts.find((c) => c.kind === 'Missile')!;
  for (const unit of [ship, missile]) {
    battle.focus(unit.id, false);
    flush();
    expect(battle.drawer()).toBeUndefined();
    expect(frame).toHaveBeenLastCalledWith(false);
    expect(battle.hud().target!.id).toBe(target);
    expect(battle.tick(3000, 0, true)?.focus.id).toBe(unit.id);
    expect(battle.hud().time).toBe(3);
  }
  battle.tick(25000, 22, false);
  flush();
  frame.mockClear();
  battle.focus(missile.id, false);
  expect(frame).not.toHaveBeenCalled();
});

it('follows ships, fighters and live rounds in place and only fits the model on a close-up', () => {
  const { battle, frame, hold } = startBattle();
  battle.order('Missiles');
  battle.order('Torpedoes');
  battle.order('Wing');
  battle.panel('contacts');
  flush();
  const lock = battle.hud().target?.id;
  for (const kind of ['Ship', 'Fighter', 'Missile', 'Torpedo']) {
    const ship = battle.hud().contacts.find((c) => c.kind === kind && c.name !== 'Aurora')!;
    battle.focus(ship.id, false, 'browse');
    flush();
    // One of our own fighters asks for her orders, over the list.
    expect(!!battle.flight()).toBe(kind === 'Fighter');
    if (battle.flight()) {
      battle.dismissFlight();
      battle.panel('contacts');
      flush();
    }
    expect(battle.drawer()).toBe('contacts');
    expect(battle.tick(0, 0, false)?.focus.id).toBe(ship.id);
    expect(battle.hud().target?.id).toBe(lock);
    expect(frame).not.toHaveBeenCalled();
  }
  const id = battle.hud().focus.id;
  battle.focus(id, false, 'follow');
  flush();
  expect(battle.drawer()).toBeUndefined();
  expect(hold).toHaveBeenCalledTimes(5);
  expect(frame).not.toHaveBeenCalled();
  battle.focus(id, false, 'close');
  flush();
  expect(frame).toHaveBeenCalledExactlyOnceWith(false);
  expect(battle.hud().focus.id).toBe(id);
  battle.home(false);
  flush();
  expect(battle.hud().focus.name).toBe('Aurora');
  expect(frame).toHaveBeenCalledTimes(1);
});

it('accepts fleet orders while paused without changing the followed contact or losing orders at chart scale', () => {
  const { battle, frame } = startBattle(station);
  vi.stubGlobal('confirm', () => true);
  expect(battle.hud().fleet!.roster.map((u) => u.name)).toEqual(['Aurora', 'Vigil']);
  battle.deploy('eagles');
  battle.toggle();
  flush();
  const layer = battle.tick(100, 0.1, true)!;
  const fighters = layer.game.units.filter((u) => u.kind === 'Fighter' && u.friendly).map((u) => u.id);
  // A fighter order sends a squadron: twelve Eagles.
  expect(fighters).toHaveLength(12);
  layer.control!.select(fighters);
  battle.arm('Move');
  flush();
  expect(layer.control!.armed).toBe('Move');
  battle.formation('Line');
  layer.control!.issue({ kind: 'Move', point: [-1000, 0, 0] });
  flush();
  expect(layer.control!.armed).toBeUndefined();
  expect(battle.hud().focus.name).toBe('Aurora');
  const selected = battle.hud().fleet!.roster.filter((u) => u.selected);
  expect(selected.map((u) => u.id)).toEqual(fighters);
  expect(selected[0].eta).toBeGreaterThan(0);
  expect(selected[0].eta).toBe(selected[1].eta);
  expect(battle.tick(2000, 2, true)!.game.now).toBe(0);
  battle.toggle();
  flush();
  battle.tick(3000, 1, false);
  flush();
  expect(battle.hud().fleet!.roster.find((u) => u.selected)!.eta).toBeCloseTo(selected[0].eta! - 1);
  expect(frame).not.toHaveBeenCalled();
  battle.restart();
  flush();
  expect(
    battle
      .hud()
      .fleet!.roster.filter((u) => u.selected)
      .map((u) => u.name),
  ).toEqual(['Aurora']);
  expect(battle.hud().fleet!.roster.every((u) => u.action === 'Auto')).toBe(true);
});

it('carries deck focus, orders, clock and recovery through a hidden battle', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const controls = createBattleControls(
    () => {},
    () => {},
    () => 'eagle',
    undefined,
    station,
  );
  controls.deploy('petrels');
  controls.setCareful(false);
  controls.toggle();
  controls.setSpeed(10);
  flush();
  expect(controls.tick(500, 0.5, false)).toBeUndefined();
  const game = controls.game()!;
  const shuttle = game.deck!.active[0].unit!;
  expect(game.now).toBeCloseTo(5);
  controls.toggle();
  flush();
  controls.show(shuttle.name);
  flush();
  expect(controls.tick(3000, 0.5, true)!.focus).toBe(shuttle);
  expect(controls.hud().elapsed).toBe(0);
  expect(controls.hud().time).toBeCloseTo(5);
  controls.issue({ kind: 'Coast' });
  controls.hide();
  flush();
  expect(controls.tick(4000, 1, false)).toBeUndefined();
  expect(game.now).toBeCloseTo(5);
  controls.toggle();
  flush();
  controls.tick(5900, 1.9, false);
  expect(game.now).toBeCloseTo(24);
  expect(shuttle.age).toBeCloseTo(game.time);
  expect(game.commands!.tasks.get(shuttle.id)?.kind).toBe('Coast');
  controls.show(shuttle.name);
  flush();
  expect(controls.hud().focus.name).toBe(shuttle.name);
  controls.recall('selected');
  controls.hide();
  flush();
  controls.tick(13500, 7.6, false);
  expect(shuttle.deck!.stage).toBe('Secured');
  expect(game.get(shuttle.id)).toBeUndefined();
  expect(game.deck!.active).toHaveLength(1);
  controls.recall();
  flush();
  controls.tick(38500, 25, false);
  flush();
  expect(game.deck!.active).toHaveLength(0);
  // The raid is still hours out, so the clock goes on without the deck.
  expect(game.fighting).toBe(true);
  expect(controls.sharedClock()).toBe(true);
});

it('opens Orders on a live shuttle without starting battle, changing view or resetting the clock', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const frame = vi.fn();
  const controls = createBattleControls(
    () => {},
    frame,
    () => 'eagle',
    undefined,
    station,
  );
  controls.deploy('petrels', false);
  controls.setCareful(false);
  controls.toggle();
  controls.setSpeed(10);
  flush();
  controls.tick(400, 0.4, false);
  const game = controls.game()!;
  const shuttle = game.deck!.active[0].unit!;
  controls.toggle();
  flush();
  controls.command(shuttle.name);
  flush();
  expect(controls.patrol()).toBe(true);
  expect(controls.inBattle()).toBe(false);
  expect(controls.sharedClock()).toBe(true);
  expect(controls.running()).toBe(false);
  const layer = controls.tick(4000, 2, true)!;
  expect(layer.focus).toBe(shuttle);
  expect(game.now).toBeCloseTo(4);
  expect(controls.standDown()).toBe(false);
  layer.control!.issue({ kind: 'Move', point: [-2300, 1600, 0] });
  controls.toggle();
  flush();
  controls.tick(4200, 0.2, true);
  controls.command();
  flush();
  expect(controls.hud().raiders).toBe(0);
  expect(controls.hud().time).toBeCloseTo(6);
  controls.show();
  flush();
  expect(controls.tick(5000, 0, true)!.focus).toBe(shuttle);
  // Warned of a raid that nobody has on the sensors yet.
  expect(controls.hud().raiders).toBe(0);
  expect(controls.hud().unseen).toBeTruthy();
  expect(game.commands!.tasks.get(shuttle.id)?.kind).toBe('Move');
  expect(frame).not.toHaveBeenCalled();
});

it('releases a station visit only while its new formation is untouched', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const controls = createBattleControls(() => {}, vi.fn(), () => 'eagle', undefined, station);
  const idle = controls.visitStation()!;
  flush();
  expect(idle()).toBe(true);
  expect(controls.standDown()).toBe(true);
  flush();
  expect(controls.sharedClock()).toBe(false);

  const next = controls.visitStation()!;
  flush();
  expect(idle()).toBe(false);
  expect(next()).toBe(true);
  expect(controls.visitStation()).toBeUndefined();
  controls.issue({ kind: 'Coast' });
  flush();
  expect(next()).toBe(false);
  expect(controls.sharedClock()).toBe(true);
});

it('keeps the watch when the clock has advanced or aircraft have launched', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const controls = createBattleControls(() => {}, vi.fn(), () => 'eagle', undefined, station);
  const idle = controls.visitStation()!;
  controls.toggle();
  flush();
  controls.tick(1000, 1, true);
  controls.toggle();
  flush();
  expect(idle()).toBe(false);
  expect(controls.standDown()).toBe(true);
  flush();
  const next = controls.visitStation()!;
  controls.deploy('petrels', false);
  flush();
  expect(next()).toBe(false);
});

it('can stand down with the deck secured and release voyage time', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const controls = createBattleControls(
    () => {},
    vi.fn(),
    () => 'eagle',
    undefined,
    station,
  );
  controls.command();
  controls.toggle();
  flush();
  expect(controls.tick(1000, 1, true)!.game.now).toBeCloseTo(1);
  expect(controls.standDown()).toBe(true);
  flush();
  expect(controls.running()).toBe(false);
  expect(controls.sharedClock()).toBe(false);
  expect(controls.enabled()).toBe(false);
  expect(controls.tick(2000, 1, false)).toBeUndefined();
});

it('returns from a successful patrol battle to the surviving ships without a fresh clock or fuel load', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const controls = createBattleControls(
    () => {},
    vi.fn(),
    () => 'eagle',
    undefined,
    station,
  );
  controls.command();
  controls.setCareful(false);
  controls.toggle();
  flush();
  const game = controls.game()!;
  const vigil = game.units[1];
  controls.select([vigil.id]);
  controls.issue({ kind: 'Move', point: [-3000, 300, 0] });
  controls.tick(5000, 5, true);
  controls.show();
  flush();
  expect(controls.canMuster()).toBe(false);
  game.commit();
  for (const enemy of game.hostiles) enemy.hp = 0;
  controls.tick(95000, 90, true);
  flush();
  expect(controls.hud().result).toBe('Sector clear');
  expect(controls.canMuster()).toBe(true);
  const state = [game.now, ...vigil.position, ...vigil.velocity, vigil.deltaV];
  controls.command();
  flush();
  expect(controls.patrol()).toBe(true);
  expect(controls.hud().result).toBe('');
  expect(controls.game()).toBe(game);
  expect(game.get(vigil.id)).toBe(vigil);
  expect(game.commands!.tasks.get(vigil.id)?.kind).toBe('Move');
  expect([game.now, ...vigil.position, ...vigil.velocity, vigil.deltaV]).toEqual(state);
  controls.issue({ kind: 'Coast' });
  expect(game.commands!.tasks.get(vigil.id)?.kind).toBe('Coast');
  controls.show();
  flush();
  expect(game.battleTime).toBe(0);
  expect(game.units.filter((u) => u.model === 'vigil' && u.friendly)).toEqual([vigil]);
});

it('watches either fleet without taking the main camera, weapons lock or command group', () => {
  const { battle, frame, hold } = startBattle(station);
  battle.toggle();
  flush();
  const { game } = battle.tick(0, 0, true)!;
  const fighters = game.units.filter((u) => u.kind === 'Fighter' && u.friendly).map((u) => u.id);
  battle.select(fighters);
  battle.arm('Move');
  flush();
  const lock = game.lock;
  for (const unit of game.units) {
    battle.watch(unit.id);
    flush();
    const layer = battle.tick(1000, 1, true)!;
    const watched = unit.kind === 'Ship' || unit.kind === 'Fighter' ? unit : game.flag;
    expect(layer.spectator).toBe(watched);
    expect(battle.watched()?.id).toBe(watched.id);
    expect(layer.focus).toBe(game.flag);
    expect(layer.control!.armed).toBe('Move');
    expect(game.lock).toBe(lock);
    expect(game.now).toBeCloseTo(0);
    expect([...game.commands!.selected]).toEqual(fighters);
  }
  battle.watch(undefined);
  flush();
  expect(battle.tick(1000, 0, true)!.spectator).toBeUndefined();
  expect(frame).not.toHaveBeenCalled();
  expect(hold).not.toHaveBeenCalled();
});

it('follows new fighters at battle speed and drops a destroyed subject without reframing the main view', () => {
  const { battle, frame } = startBattle(station);
  // The rest of her squadron is still out when the exercise restarts.
  vi.stubGlobal('confirm', () => true);
  battle.order('Wing');
  battle.setSpeed(10);
  flush();
  const id = battle.launch()!;
  battle.watch(id);
  flush();
  const layer = battle.tick(50, 0.05, true)!;
  // With a field the reinforcement is one of Aurora's own deck fighters.
  expect(layer.spectator?.deck?.fighter).toBe(true);
  expect(layer.spectator?.age).toBeCloseTo(0.5);
  layer.spectator!.hp = 0;
  battle.tick(100, 0.05, true);
  flush();
  expect(layer.game.get(id)).toBeUndefined();
  expect(battle.watched()?.id).toBe(layer.game.flag.id);
  expect(frame).not.toHaveBeenCalled();
  battle.restart();
  flush();
  expect(battle.tick(750, 0, true)!.spectator).toBeUndefined();
});

it('cycles battle locks without moving the camera or losing the selected unit', () => {
  const { battle, frame, hold } = startBattle();
  const game = battle.game()!;
  const [first, second] = game.targets.filter((u) => u.kind === 'Ship');
  const focus = battle.hud().focus.id;
  battle.lock(first.id);
  flush();
  battle.nextTarget();
  flush();
  expect(battle.hud().target?.id).toBe(second.id);
  expect(battle.hud().focus.id).toBe(focus);
  expect(frame).not.toHaveBeenCalled();
  expect(hold).not.toHaveBeenCalled();
  second.hp = 0;
  battle.nextTarget();
  flush();
  expect(battle.hud().target?.id).toBe(first.id);
});

it('runs on to the next event and stops short of it, never after', () => {
  const { battle } = startBattle(station);
  const game = battle.game()!;
  game.commit();
  const [rook] = game.targets;
  battle.toggle();
  flush();
  // One missile a long way off, and nothing else to stop for.
  const shot = game.launch(rook, game.flag, 'Missiles');
  shot.position = [game.flag.position[0] + 4e6, game.flag.position[1], game.flag.position[2]];
  shot.due = game.now + 400;
  let clock = 0;
  let stops = 0;
  for (let run = 0; run < 12 && stops < 1; run++) {
    const due = game.outlook.events.find((e) => e.kind === 'impact');
    battle.nextEvent();
    flush();
    for (let i = 0; i < 4000 && battle.advancing(); i++) {
      battle.tick((clock += 16), 0.016, false);
      flush();
    }
    expect(battle.advancing()).toBe(false);
    expect(battle.running()).toBe(false);
    const now = game.outlook.events.find((e) => e.kind === 'impact');
    if (due && now) expect(game.now).toBeLessThan(now.time);
    if (battle.notice().startsWith('In ')) {
      stops++;
      expect(battle.notice()).toMatch(/^In \d+:\d\d · /);
    }
  }
  expect(stops).toBe(1);
});

it('says what an order costs on the line above the chart, and takes it back with the order', () => {
  const { battle } = startBattle(station);
  const game = battle.game()!;
  const [rook] = game.targets;
  battle.arm('Attack');
  const order = { kind: 'Attack', target: rook.id } as const;
  battle.ask(order, 'Tap again');
  flush();
  expect(battle.asked(order)).toBe(true);
  expect(battle.asked({ kind: 'Attack', target: rook.id + 1 })).toBe(false);
  expect(battle.draft()!.said).toMatch(/Tap again to attack$|·/);
  battle.arm(undefined);
  flush();
  expect(battle.draft()).toBeUndefined();
});

it('puts away a fight saved before battles had true distances, says so once and can start a new one', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const controls = createBattleControls(
    () => {},
    () => {},
    () => 'eagle',
    undefined,
    station,
  );
  // As the store had it: the old arena in metres, with a clock rate that is gone.
  const old = { state: { version: 1, wing: 'eagle', flag: 1, ticks: 12_750, closing: true, units: [] }, selected: 1, speed: 24 };
  controls.restore([['home', old]]);
  flush();
  expect(controls.wasRetired()).toBe(true);
  expect(controls.wasRetired()).toBe(false);
  expect(controls.game()?.fighting ?? false).toBe(false);
  // It is not written back.
  expect(controls.checkpoint([])).toBeUndefined();
  controls.show();
  flush();
  expect(controls.game()!.fighting).toBe(true);
  expect(controls.game()!.flag.hp).toBe(100);
});

it('meets the ships a story raid brings, and the exercise when there is none', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  let raid = true;
  const controls = createBattleControls(
    () => {},
    () => {},
    () => 'eagle',
    undefined,
    station,
    undefined,
    undefined,
    undefined,
    () =>
      raid
        ? { tag: 'raid:2', hostiles: [{ name: 'Rust Heron', hull: 'vigil', hp: 70 }], message: 'Defend Occator' }
        : undefined,
  );
  const raiders = () => controls.game()!.hostiles.filter((u) => u.kind === 'Ship').map((u) => u.name);
  controls.show();
  flush();
  expect(raiders()).toEqual(['Rust Heron']);
  expect(controls.game()!.cast).toBe('raid:2');
  expect(controls.game()!.message).toBe('Defend Occator');
  // A fight in hand is not cleared away for another.
  expect(controls.fresh()).toBe(false);
  controls.game()!.result = 'Sector clear';
  controls.game()!.fighting = false;
  expect(controls.fresh()).toBe(true);
  raid = false;
  controls.show();
  flush();
  expect(raiders()).toEqual(['Rook', 'Talon']);
  expect(controls.game()!.cast).toBe('');
});

it('fights with the fighters she has, strikes off those she loses, and plays a scenario with a full wing', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('confirm', () => true);
  let strength = 40;
  const lose = vi.fn(() => strength--);
  const controls = createBattleControls(
    () => {},
    () => {},
    () => 'eagle',
    undefined,
    station,
    undefined,
    {
      kit: () => ({ Missiles: 12, Torpedoes: 6, reach: 1 }),
      spend: () => {},
      wing: () => strength,
      lose,
    },
  );
  const ready = () => controls.game()!.deck!.squadrons.reduce((sum, s) => sum + s.ready, 0);
  const down = () => {
    const { deck, commands } = controls.game()!;
    deck!.launch('eagles', false);
    const unit = deck!.active[0].unit!;
    unit.hp = 0;
    commands?.tasks.delete(unit.id);
    deck!.prune();
  };
  controls.show();
  flush();
  expect(ready()).toBe(40);
  down();
  expect(lose).toHaveBeenCalledTimes(1);
  // The bays finish two more. They stand aside until the fight is over.
  strength += 2;
  const before = controls.game()!.deck!.squadrons.map((s) => s.lost);
  controls.provision();
  expect(controls.game()!.deck!.squadrons.map((s) => s.lost)).toEqual(before);
  controls.game()!.result = 'Sector clear';
  controls.game()!.fighting = false;
  controls.choose('cruiser-duel');
  flush();
  expect(controls.game()!.cast).toBe('exercise:cruiser-duel');
  expect(ready()).toBe(48);
  down();
  expect(lose).toHaveBeenCalledTimes(1);
  controls.game()!.result = 'Sector clear';
  controls.game()!.fighting = false;
  controls.choose('standard');
  flush();
  expect(ready()).toBe(41);
});

it('holds a live clock only while briefing a fighter and leaves additive selection alone', () => {
  const { battle } = startBattle(station);
  battle.order('Wing');
  flush();
  const game = battle.game()!;
  const pilots = game.deck!.squadron(0);
  battle.select([pilots[0].id], true);
  flush();
  expect(battle.flight()).toBeUndefined();
  expect(battle.running()).toBe(true);
  battle.focus(pilots[0].id);
  flush();
  battle.tick(2000, 2, true);
  expect(game.time).toBe(0);
  expect(battle.flight()?.squadron).toHaveLength(12);
  const pair = battle.flight()!.pair.map((u) => u.id);
  // The panel asks before the order is given, for the flight it would go to.
  expect(battle.refusal(pair, { kind: 'Defend', target: game.flag.id, priority: 'Any' })).toBe('');
  expect(battle.refusal(pair, { kind: 'Defend', target: pair[0], priority: 'Any' })).toBe('Choose another allied unit');
  expect([...game.commands!.selected]).toEqual([pair[0]]);
  battle.assignFlight(pair, { kind: 'Defend', target: game.flag.id, priority: 'Ordnance' });
  flush();
  expect(battle.running()).toBe(true);
  expect([...game.commands!.selected]).toEqual(pair);
  expect([...game.commands!.tasks.keys()]).toEqual(pair);
  battle.toggle();
  flush();
  battle.select([pilots[1].id]);
  flush();
  expect(battle.flight()?.pair[1]).toBe(pilots[0]);
  expect([...game.commands.selected]).toEqual(pair);
  battle.dismissFlight();
  flush();
  expect(battle.running()).toBe(false);
  expect([...game.commands.selected]).toEqual(pair);
  expect(game.commands!.tasks.size).toBe(2);
});

it('opens Air wing on the accepted pair and starts fresh when a new drill reuses the same seats', () => {
  const { battle } = startBattle(station);
  battle.order('Wing');
  flush();
  const game = battle.game()!;
  const [first, second] = game.deck!.squadron(0);
  const vigil = game.units.find((u) => u.name === 'Vigil')!;
  const order = { kind: 'Patrol', target: vigil.id, priority: 'Ships' } as const;
  expect(battle.direct([second.id, first.id], order)).toBe(true);
  flush();
  const openAirWing = () => {
    const draft = createFlightDraft(() => battle);
    return [draft.pilot(), draft.group(), draft.guard(), draft.priority()];
  };
  expect(openAirWing()).toEqual([second.id, 'pair', vigil.id, 'Ships']);
  vi.stubGlobal('confirm', () => true);
  battle.restart();
  battle.order('Wing');
  flush();
  expect(battle.game()!.deck!.squadron(0)[1].id).toBe(second.id);
  expect(openAirWing()).toEqual([undefined, 'squadron', undefined, 'Ordnance']);
});

it('keeps an exact selected squadron when following a member and starts fresh for another squadron', () => {
  const { battle } = startBattle(station);
  battle.order('Wing');
  flush();
  const game = battle.game()!;
  const squad = game.deck!.squadron(0).map((u) => u.id);
  battle.select(squad);
  battle.focus(squad[6], false, 'follow');
  flush();
  expect(battle.flight()?.solo[0].id).toBe(squad[6]);
  expect([...game.commands.selected]).toEqual(squad);
  battle.dismissFlight();
  const other = game.deck!.launch('eagles', false, 1)!;
  battle.select([other.id]);
  flush();
  expect([...game.commands.selected]).toEqual([other.id]);
  expect(battle.flight()?.solo[0]).toBe(other);
});

describe('choosing a scenario', () => {
  function bridge(cast?: () => BattleScenario | undefined) {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const refit = vi.fn();
    const frame = vi.fn();
    const { orbit } = patrol();
    const controls = createBattleControls(
      () => {},
      frame,
      () => 'eagle',
      undefined,
      () => orbit,
      undefined,
      undefined,
      { ...quiet, refit },
      cast,
    );
    controls.show();
    flush();
    const raiders = () => controls.game()!.hostiles.filter((u) => u.kind === 'Ship').map((u) => u.name);
    return { controls, refit, raiders, frame };
  }
  const quiet = {
    armor: { strike: () => ({ hull: 100, note: '' }) },
    status: () => ({ hull: 100, missiles: true, tubes: true, pointDefense: true, thrust: 1 }),
  };

  it('briefs a newly launched wing on an inspected contact without retargeting the ship', () => {
    const { controls } = bridge();
    controls.choose('scramble');
    flush();
    const game = controls.game()!;
    const lock = game.lock;
    const threat = game.contacts.find((u) => !u.friendly && u.kind === 'Fighter')!;
    const lead = controls.order('Wing')!;
    controls.select([lead.id], false, threat.id);
    flush();
    const flight = controls.flight()!;
    expect(flight.inspected).toBe(threat.id);
    expect(flight.solo).toEqual([lead]);
    expect(flight.pair).toHaveLength(2);
    expect(flight.squadron).toHaveLength(12);
    expect(controls.assignFlight([game.flag.id])).toBe(false);
    const pair = flight.pair.map((u) => u.id);
    expect(controls.assignFlight(pair, { kind: 'Attack', target: threat.id })).toBe(true);
    flush();
    expect(game.lock).toBe(lock);
    expect(controls.hud().focus.id).toBe(game.flag.id);
    expect([...game.commands.selected]).toEqual(pair);
    for (const id of pair) expect(game.commands.tasks.get(id)).toMatchObject({ kind: 'Attack', target: threat.id });
  });

  it('opens the scramble at gun range and keeps the selected lead, squadron and lock through a save', () => {
    const { controls } = bridge();
    controls.choose('scramble');
    flush();
    const game = controls.game()!;
    const pilots = game.contacts.filter((u) => u.friendly && u.kind === 'Fighter');
    const foes = controls.hud().contacts.filter((u) => !u.friendly && u.kind === 'Fighter');
    const missile = game.contacts.find((u) => !u.friendly && u.kind === 'Missile')!;
    const lock = game.lock;
    expect(controls.running()).toBe(false);
    expect(pilots).toHaveLength(4);
    expect(foes).toHaveLength(4);
    expect(foes.every((t) => game.gunSolution(pilots[3], game.get(t.id)!))).toBe(true);
    expect(missile.target).toBe(game.flag.id);
    expect(game.get(lock)!.rack!.ammo.Missiles).toBe(23);
    const lead = pilots[3].id;
    const ids = pilots.map((u) => u.id);
    controls.select([lead]);
    flush();
    const attack = { kind: 'Attack', target: missile.id } as const;
    expect(controls.assignFlight(ids, attack, true)).toBe(true);
    flush();
    expect(controls.flight()).toBeUndefined();
    expect(controls.hud().focus.id).toBe(lead);
    expect(controls.followFlight(game.flag.id)).toBe(false);
    expect(controls.followFlight(pilots[1].id)).toBe(true);
    flush();
    expect(controls.hud().focus.id).toBe(pilots[1].id);
    expect(controls.flight()).toBeUndefined();
    expect([...game.commands.selected]).toEqual(ids);
    expect(game.lock).toBe(lock);
    const resumed = bridge().controls;
    resumed.restore(structuredClone(controls.checkpoint([])));
    flush();
    expect(resumed.exercise()).toBe('scramble');
    expect(resumed.hud().focus.id).toBe(pilots[1].id);
    expect(resumed.game()!.commands.tasks).toEqual(game.commands.tasks);
    expect(resumed.game()!.lock).toBe(lock);
  });

  it('starts over with her ships, paused, and brings them again on a restart', () => {
    const { controls, refit, raiders } = bridge();
    expect(raiders()).toEqual(['Rook', 'Talon']);
    expect(controls.hud().exercise).toBeUndefined();
    controls.panel('scenarios');
    flush();
    controls.choose('gunboat-pack');
    flush();
    expect(raiders()).toEqual(['Thorn', 'Barb', 'Spur', 'Nettle', 'Burr']);
    expect(controls.exercise()).toBe('gunboat-pack');
    expect(controls.hud().exercise).toBe('Gunboat pack');
    // She comes in the way of her scenario, on a whole ship, and the list is shut.
    expect(controls.game()!.start).toBe('Low orbit');
    expect(controls.opening()).toBe('Low orbit');
    expect(controls.running()).toBe(false);
    expect(controls.drawer()).toBeUndefined();
    expect(refit).toHaveBeenCalledOnce();
    // The captain may still ask for another way in.
    controls.setOpening('Flyby');
    controls.restart();
    flush();
    expect(raiders()).toHaveLength(5);
    expect(controls.game()!.start).toBe('Flyby');
    controls.choose('standard');
    flush();
    expect(raiders()).toEqual(['Rook', 'Talon']);
    expect(controls.game()!.cast).toBe('');
  });

  it('leaves a battle alone when the captain will not give up the craft that are out', () => {
    const { controls, raiders } = bridge();
    controls.deploy('eagles');
    flush();
    vi.stubGlobal('confirm', () => false);
    controls.choose('gunboat-pack');
    flush();
    expect(raiders()).toEqual(['Rook', 'Talon']);
    expect(controls.exercise()).toBe('standard');
  });

  it('lets a raid of the story come first', () => {
    let told: BattleScenario | undefined;
    const { controls, raiders } = bridge(() => told);
    controls.choose('lone-frigate');
    flush();
    told = { tag: 'raid:1', hostiles: [{ name: 'Hollow Crown', hull: 'wayfarer', hp: 90 }] };
    expect(controls.noChoice()).toContain('A raid is on');
    controls.choose('gunboat-pack');
    flush();
    expect(raiders()).toEqual(['Iron Oath']);
    controls.endExercise();
    controls.show();
    flush();
    expect(raiders()).toEqual(['Hollow Crown']);
    const live = controls.game();
    controls.restart();
    expect(controls.game()).toBe(live);
    expect(controls.game()!.cast).toBe('raid:1');
    // With the raid settled, the scenario is there again. Her task force alone does not stop it.
    told = { tag: 'force', allies: [{ name: 'Shackleton', hull: 'defender', hp: 110 }] };
    controls.game()!.result = 'Sector clear';
    controls.game()!.fighting = false;
    expect(controls.fresh()).toBe(true);
    controls.show();
    flush();
    expect(raiders()).toEqual(['Iron Oath']);
  });

  it('frames the first incoming salvo once, without re-pausing when the same missile returns to radar', () => {
    const { controls, frame } = bridge();
    controls.choose('mars-crossing');
    flush();
    const game = controls.game()!;
    const guard = game.contacts.find(u => u.name === 'Ardent')!;
    expect(game.targets).toHaveLength(0);
    frame.mockClear();
    game.flag.posture = 'radar';
    controls.setSpeed(10);
    controls.toggle();
    flush();
    const launch = (name: string, target = guard.id) => {
      const shot = game.create(name, 'Missiles', 'Missile', false, [0, 0, 0], [0, 0, 0], 1);
      shot.target = target;
      shot.launcher = game.hostiles[0].id;
      park(game, shot, [4e6, 0, 0], [-100, 0, 0]);
      return shot;
    };
    const shots = [launch('A'), launch('B')];
    controls.tick(500, 0.5, true);
    flush();
    expect(game.sightings).toHaveLength(2);
    expect(shots.map(s => game.tracks.of(s)?.source)).toEqual(['Radar', 'Radar']);
    expect(controls.running()).toBe(false);
    expect(frame).toHaveBeenCalledWith(true, true);
    expect(controls.hud().incoming).toMatchObject([{ label: '2 missiles', name: 'Ardent', ids: shots.map(s => s.id) }]);
    expect(controls.briefing()).toBeUndefined();
    for (const shot of shots) game.tracks.of(shot)!.source = 'Lost';
    shots.push(launch('C'));
    controls.toggle();
    flush();
    controls.tick(1000, 0.5, true);
    flush();
    expect(shots.every(s => game.tracks.holds(s))).toBe(true);
    expect(controls.running()).toBe(true);
    const danger = launch('D', game.flag.id);
    controls.tick(1500, 0.5, true);
    flush();
    expect(controls.alert()).toEqual([danger.id]);
    expect(controls.running()).toBe(false);
    expect(frame).toHaveBeenCalledOnce();
  });

  it('explains a bearing-only pursuit both paused and under way without issuing orders', () => {
    const { controls } = bridge();
    controls.choose('ceres-pursuit');
    flush();
    const game = controls.game()!;
    const target = game.hostiles[0];
    game.tracks.of(target)!.error = 2e7;
    const ids = [game.flag.id];
    const reason = controls.refusal(ids, { kind: 'Attack', target: target.id });
    expect(reason).toContain('Only a bearing on ' + target.name);
    expect(controls.attackBlock(ids, target.id)).toBe(reason);
    controls.toggle();
    flush();
    expect(controls.attackBlock(ids, target.id)).toBe(reason);
    game.tracks.of(target)!.error = 100;
    expect(controls.attackBlock(ids, target.id)).toBe('');
    expect(game.commands.tasks.has(game.flag.id)).toBe(false);
  });

  it.each([1, 600])('stops a hidden Admiral clock at the first contact at %i×', speed => {
    const { controls } = bridge();
    const game = controls.game()!;
    const [ship] = game.hostiles;
    expect(game.tracks.holds(ship)).toBe(false);
    park(game, ship, [9200, 1500, 0]);
    ship.posture = 'radar';
    ship.mind = undefined;
    ship.docked = 0;
    controls.hide();
    controls.setSpeed(speed);
    controls.setCareful(false);
    controls.toggle();
    flush();
    expect(controls.enabled()).toBe(false);
    controls.tick(2000, 2, false);
    flush();
    expect(controls.alert()).toContain(ship.id);
    expect(controls.running()).toBe(false);
    expect(controls.enabled()).toBe(true);
    expect(game.now).toBeCloseTo(game.log.find(e => e.unit === ship.id && e.kind === 'contact')!.time, 6);
    expect(controls.hud().focus.flagship).toBe(true);
    expect(controls.speed()).toBe(speed);
    const at = game.now;
    controls.tick(3000, 1, true);
    expect(game.now).toBe(at);
    controls.toggle();
    flush();
    controls.tick(3100, 0.1 / speed, true);
    flush();
    expect(game.now - at).toBeCloseTo(0.1, 3);
    expect(controls.alert()?.map(id => game.get(id)?.name)).toBeUndefined();
    expect(controls.running()).toBe(true);
  });

  it.each([
    ['guided', 'Slug', false], ['guided', 'Missile', true],
    ['all', 'Slug', true], ['hulls', 'Missile', false],
  ] as const)('uses the %s policy for a %s without disrupting the station', (policy, kind, pause) => {
    const { controls } = bridge();
    controls.choose('ceres-pursuit');
    flush();
    const game = controls.game()!;
    const target = game.hostiles[0];
    controls.inspect(target.id);
    controls.setContactPolicy(policy);
    controls.setUnits('ls');
    controls.toggle();
    flush();
    const shot = game.create('Test', kind === 'Slug' ? 'Slugs' : 'Missiles', kind, false, [0, 0, 0], [0, 0, 0], 1);
    shot.target = game.flag.id;
    shot.launcher = target.id;
    park(game, shot, [40_000, 0, 0], [-100, 0, 0]);
    controls.tick(500, 0.5, true);
    flush();
    expect(game.tracks.holds(shot)).toBe(true);
    expect(controls.running()).toBe(!pause);
    expect(controls.alert()?.includes(shot.id) ?? false).toBe(pause);
    expect(controls.briefing()).toBeUndefined();
    expect(controls.inspected()).toBe(target.id);
    expect(controls.distance(299792458)).toBe('1 ls');
    if (pause) {
      expect(controls.hud().contacts.find(c => c.id === shot.id)?.target).toBe('Aurora');
      controls.toggle();
      flush();
      controls.tick(600, 0.1, true);
      flush();
      expect(controls.running()).toBe(true);
    }
  });

  it('can pause a 600× run for a brief shot without firing or transferring the watch to another lock', () => {
    const { controls } = bridge();
    controls.choose('ceres-pursuit');
    flush();
    const game = controls.game()!;
    const [barb, briar] = game.hostiles;
    controls.lock(barb.id);
    controls.toggleShotWatch();
    flush();
    expect(controls.shotWatch()).toBe(barb);
    controls.lock(briar.id);
    flush();
    expect(controls.shotWatch()).toBeUndefined();
    const ammo = { ...game.ammo };
    // A short opening inside one wall-clock frame.
    const block = game.blocked.bind(game);
    vi.spyOn(game, 'blocked').mockImplementation((unit, target, shell, wait) =>
      unit === game.flag ? (game.time >= 2 && game.time < 15 ? '' : 'Behind Ceres') : block(unit, target, shell, wait));
    controls.toggleShotWatch();
    controls.setSpeed(600);
    controls.setCareful(false);
    controls.toggle();
    flush();
    expect(controls.shotWatch()).toBe(briar);
    expect(game.lock).toBe(briar.id);
    controls.tick(500, 0.5, true);
    flush();
    expect(game.time).toBeGreaterThanOrEqual(2);
    expect(game.time).toBeLessThan(15);
    expect(controls.running()).toBe(false);
    expect(controls.notice()).toBe('Clear shot · Briar');
    expect(controls.shotWatch()).toBeUndefined();
    expect(game.ammo).toEqual(ammo);
  });

  it('stops next event on a fighter contact and orders a pair to guard a specific ship', () => {
    const { controls } = bridge();
    const game = controls.game()!;
    const fighter = game.create('Viper', 'takaran', 'Fighter', false, [0, 0, 0], [0, 0, 0], 24);
    park(game, fighter, [12_000, 1500, 0]);
    controls.nextEvent();
    flush();
    controls.tick(400, 0.4, true);
    flush();
    expect(controls.alert()).toContain(fighter.id);
    expect(controls.running()).toBe(false);
    expect(controls.advancing()).toBe(false);
    controls.choose('lunar-rescue');
    flush();
    const units = controls.hud().fleet!.roster;
    const target = units.find(u => u.name === 'Kepler')!.id;
    const pilots = units.filter(u => u.kind === 'Fighter').map(u => u.id);
    const order = { kind: 'Defend', priority: 'Ordnance', target } as const;
    expect(controls.direct(pilots.slice(0, 2), order)).toBeTruthy();
    const tasks = controls.game()!.commands.tasks;
    for (const id of pilots.slice(0, 2)) expect(tasks.get(id)).toMatchObject(order);
    expect(tasks.get(pilots[2])).toBeUndefined();
    expect(controls.running()).toBe(false);
  });

  it('briefs both pursuers and keeps inspection separate from the weapons lock', () => {
    const { controls } = bridge();
    controls.choose('ceres-pursuit');
    flush();
    expect(controls.alert()).toHaveLength(2);
    const game = controls.game()!;
    const lock = game.lock;
    controls.inspect(controls.alert()![1]);
    controls.overview();
    flush();
    expect(game.lock).toBe(lock);
    expect(controls.tick(100, 0, true)?.highlight).toEqual([controls.inspected()]);
  });

  it('keeps location drills off the voyage clock, its deck and its save', () => {
    const { controls, refit } = bridge();
    const voyage = controls.game()!.orbit!;
    const original = structuredClone(voyage.checkpoint());
    controls.choose('ceres-pursuit');
    flush();
    const chase = controls.game()!;
    expect(chase.orbit).not.toBe(voyage);
    const practice = chase.orbit as PracticeOrbit;
    expect(practice.chart.reference).toBe('ceres');
    expect(practice.chart.state.elapsed).toBe(0);
    expect(controls.hud().briefing).toContain('Two frigates closing astern');
    expect(chase.orbit!.track(chase.flag, chase.origin).reference).toBe('ceres');
    expect(controls.running()).toBe(false);
    expect(controls.checkpoint([])).toBeUndefined();
    controls.toggle();
    flush();
    controls.tick(500, 5, true);
    expect(chase.now).toBeGreaterThan(0);
    expect(practice.chart.state.elapsed).toBeCloseTo(chase.now);
    expect(practice.chart.reference).toBe('ceres');
    expect(voyage.checkpoint()).toEqual(original);
    controls.restart();
    flush();
    expect(controls.game()!.now).toBe(0);
    expect(controls.game()!.orbit).not.toBe(chase.orbit);
    expect(controls.running()).toBe(false);
    controls.choose('lunar-rescue');
    flush();
    expect(controls.game()!.standing('Kepler')).toBeCloseTo(0.65);
    expect(refit).not.toHaveBeenCalled();
    controls.hide();
    flush();
    expect(controls.game()).toBeUndefined();
    expect(controls.sharedClock()).toBe(false);
    expect(controls.exercise()).toBe('standard');
    controls.show();
    flush();
    expect(controls.game()!.orbit).toBe(voyage);
    expect(controls.game()!.start).toBe('Inbound');
    expect(voyage.checkpoint()).toEqual(original);
  });

  it('has full racks in a scenario and takes nothing from her own store', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const spend = vi.fn();
    const { orbit } = patrol();
    const make = () =>
      createBattleControls(
        () => {},
        () => {},
        () => 'eagle',
        undefined,
        () => orbit,
        undefined,
        { kit: () => ({ Missiles: 3, Torpedoes: 1, reach: 1 }), spend },
      );
    const controls = make();
    controls.show();
    flush();
    const racks = () => [controls.game()!.ammo.Missiles, controls.game()!.ammo.Torpedoes];
    const fire = (game = controls.game()!) => game.onFire?.('Missiles');
    expect(racks()).toEqual([3, 1]);
    fire();
    expect(spend).toHaveBeenCalledOnce();
    controls.choose('lone-frigate');
    flush();
    expect(racks()).toEqual([12, 6]);
    fire();
    // Nor after a reload.
    const later = make();
    later.restore(JSON.parse(JSON.stringify(controls.checkpoint([]))));
    flush();
    expect(later.exercise()).toBe('lone-frigate');
    fire(later.game()!);
    expect(spend).toHaveBeenCalledOnce();
    // The usual exercise is fought with what she has, as before.
    controls.choose('standard');
    flush();
    expect(racks()).toEqual([3, 1]);
    fire();
    expect(spend).toHaveBeenCalledTimes(2);
  });

  it('remembers the scenario of a saved battle', () => {
    const { controls } = bridge();
    controls.choose('convoy');
    flush();
    const start = controls.game()!.start;
    expect(start).not.toBe('Inbound');
    const saved = JSON.parse(JSON.stringify(controls.checkpoint([])));
    const later = bridge();
    later.controls.restore(saved);
    flush();
    expect(later.controls.exercise()).toBe('convoy');
    expect(later.controls.hud().exercise).toBe('Convoy');
    expect(later.controls.opening()).toBe(start);
    later.controls.restart();
    flush();
    expect(later.controls.game()!.start).toBe(start);
    expect(later.raiders()).toEqual(['Heavy Tread', 'Long March', 'Deep Well', 'Iron Oath']);
  });
});

it('restores a finished defense only for recovery, on the same flight, with one loss', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const lose = vi.fn();
  const {orbit, session} = patrol();
  const open = () => createBattleControls(vi.fn(),vi.fn(),() => 'eagle', undefined, () => orbit, undefined, {
    kit: () => ({ Missiles:12, Torpedoes:6, reach:1 }), spend:vi.fn(), wing: () => 2-lose.mock.calls.length, lose,
  }, undefined, () => ({tag:'hunt:ceres'}));
  const controls = open();
  controls.show();
  flush();
  const game = controls.game()!;
  game.deck!.launch('eagles',false);
  expect(game.deck!.active).toHaveLength(2);
  game.advance(10);
  game.commit();
  game.deck!.active[0].unit!.hp = 0;
  for (const foe of game.hostiles) foe.hp = 0;
  game.advance(12);
  game.commit();
  expect(game.result).toBe('Sector clear');
  expect(game.deck!.active).toHaveLength(1);
  const saved = JSON.parse(JSON.stringify(controls.checkpoint([])));
  session.ship.clock.elapsed = game.space.elapsed;
  const restored = open();
  restored.restore(structuredClone(saved));
  flush();
  expect(restored.game()?.result).toBe('Sector clear');
  expect(restored.game()?.fighting).toBe(false);
  expect(restored.game()?.deck?.active).toHaveLength(1);
  restored.game()!.advance(300);
  expect(restored.game()?.deck?.active).toHaveLength(0);
  expect(lose).toHaveBeenCalledOnce();
  expect(restored.checkpoint([])).toBeUndefined();
  for (const part of ['epoch','flag']) {
    const bad = structuredClone(saved);
    bad[0][1].state[part] += 1000;
    const other = open();
    other.restore(bad);
    expect(other.wasRetired()).toBe(true);
    expect(other.game()).toBeUndefined();
  }
});

it('isolates the Admiral default drill from real damage and ammunition, even after restart', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const spend = vi.fn(), lose = vi.fn(), muster = vi.fn();
  const controls = createBattleControls(vi.fn(),vi.fn(),() => 'eagle', undefined, station, undefined, {
    kit: () => ({Missiles:2,Torpedoes:1,reach:1}), spend, wing: () => 35, lose,
  }, {muster, armor:{strike:() => ({hull:17,note:''})},status:() => ({
    hull:17,missiles:true,tubes:true,pointDefense:true,thrust:1,
  })}, () => ({tag:'exercise:standard'}));
  controls.show();
  controls.restart();
  flush();
  const game = controls.game()!;
  expect(game.armor).toBeUndefined();
  expect(game.deck?.onLoss).toBeUndefined();
  expect(game.onFire).toBeUndefined();
  expect(game.ammo.Missiles).toBe(12);
  expect(game.flag.hp).toBe(game.flag.maxHp);
  expect(muster).not.toHaveBeenCalled();
});
