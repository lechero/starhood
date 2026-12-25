import { flush } from 'solid-js';
import { afterEach, expect, it, vi } from 'vitest';
import { BattleField } from '~/engine/battle-field';
import { createBattleControls } from './VesselBattle';

function startBattle(field?: () => BattleField) {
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
  flush();
  return { battle, frame, hold };
}

afterEach(() => vi.unstubAllGlobals());

it('advances the same physics at the selected speed across local and orbital camera changes', () => {
  const { battle } = startBattle();
  const local = startBattle().battle;
  battle.setSpeed(2);
  local.setSpeed(2);
  flush();
  for (let i = 1; i <= 80; i++) {
    battle.tick(i * 125, 0.125, i <= 4 || i > 76);
    local.tick(i * 125, 0.125, true);
    flush();
    if (i === 40) {
      expect(battle.running()).toBe(true);
      expect(battle.status()).toBe('00:10');
    }
  }
  expect(battle.hud()).toEqual(local.hud());
  expect(battle.hud().time).toBe(20);
});

it('keeps the orbital camera in place when a followed missile expires and the battle ends', () => {
  const { battle, frame } = startBattle();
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
  battle.tick(151000, 131, false);
  flush();
  expect(frame).not.toHaveBeenCalled();
  expect(battle.hud().result).toBeTruthy();
  expect(battle.running()).toBe(false);
  expect(battle.status()).toBe(battle.hud().health ? 'Won' : 'Lost');
});

it('keeps explicit pause and hide independent of zoom, and resumes without catch-up', () => {
  const { battle } = startBattle();
  battle.tick(1000, 1, true);
  battle.toggle();
  flush();
  battle.tick(11000, 10, false);
  battle.tick(12000, 1, true);
  flush();
  expect(battle.hud().time).toBe(1);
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
  expect(battle.hud().time).toBe(3);
});

it('zooms from an orbital contact to its live model without changing the firing order', () => {
  const { battle, frame } = startBattle();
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
  const { battle, frame } = startBattle(() => new BattleField());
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
  expect(battle.tick(2000, 2, true)!.game.time).toBe(0);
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
    () => new BattleField(),
  );
  controls.deploy('petrels');
  controls.setSpeed(2);
  flush();
  expect(controls.tick(2500, 2.5, false)).toBeUndefined();
  const game = controls.game()!;
  const shuttle = game.deck!.active[0].unit!;
  expect(game.time).toBe(5);
  controls.toggle();
  flush();
  controls.show(shuttle.name);
  flush();
  expect(controls.tick(3000, 0.5, true)!.focus).toBe(shuttle);
  expect(controls.hud().elapsed).toBe(0);
  expect(controls.hud().time).toBe(5);
  controls.issue({ kind: 'Coast' });
  controls.hide();
  flush();
  expect(controls.tick(4000, 1, false)).toBeUndefined();
  expect(game.time).toBe(5);
  controls.toggle();
  flush();
  controls.tick(13500, 9.5, false);
  expect(game.time).toBe(24);
  expect(shuttle.age).toBeCloseTo(game.time);
  expect(game.commands!.tasks.get(shuttle.id)?.kind).toBe('Coast');
  controls.show(shuttle.name);
  flush();
  expect(controls.hud().focus.name).toBe(shuttle.name);
  controls.recall('selected');
  controls.hide();
  flush();
  controls.tick(40000, 38, false);
  expect(shuttle.deck!.stage).toBe('Secured');
  expect(game.get(shuttle.id)).toBeUndefined();
  expect(game.deck!.active).toHaveLength(1);
  controls.recall();
  flush();
  controls.tick(165000, 125, false);
  flush();
  expect(game.deck!.active).toHaveLength(0);
  expect(controls.running()).toBe(false);
  expect(controls.sharedClock()).toBe(false);
});

it('opens Orders on a live shuttle without starting battle, changing view or resetting the clock', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const frame = vi.fn();
  const controls = createBattleControls(
    () => {},
    frame,
    () => 'eagle',
    undefined,
    () => new BattleField(),
  );
  controls.deploy('petrels', false);
  controls.setSpeed(2);
  flush();
  controls.tick(2000, 2, false);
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
  expect(game.time).toBe(4);
  expect(controls.standDown()).toBe(false);
  layer.control!.issue({ kind: 'Move', point: [-2300, 1600, 0] });
  controls.toggle();
  flush();
  controls.tick(5000, 1, true);
  controls.command();
  flush();
  expect(controls.hud().raiders).toBe(0);
  expect(controls.hud().time).toBe(6);
  controls.show();
  flush();
  expect(controls.tick(5000, 0, true)!.focus).toBe(shuttle);
  expect(controls.hud().raiders).toBe(2);
  expect(game.commands!.tasks.get(shuttle.id)?.kind).toBe('Move');
  expect(frame).not.toHaveBeenCalled();
});

it('can stand down with the deck secured and release voyage time', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const controls = createBattleControls(
    () => {},
    vi.fn(),
    () => 'eagle',
    undefined,
    () => new BattleField(),
  );
  controls.command();
  flush();
  expect(controls.tick(1000, 1, true)!.game.time).toBe(1);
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
    () => new BattleField(),
  );
  controls.command();
  flush();
  const game = controls.game()!;
  const vigil = game.units[1];
  controls.select([vigil.id]);
  controls.issue({ kind: 'Move', point: [-3000, 300, 0] });
  controls.tick(5000, 5, true);
  controls.show();
  flush();
  expect(controls.canMuster()).toBe(false);
  for (const enemy of game.targets) enemy.hp = 0;
  controls.tick(5200, 0.2, true);
  flush();
  expect(controls.hud().result).toBe('Sector clear');
  expect(controls.canMuster()).toBe(true);
  const state = [game.time, ...vigil.position, ...vigil.velocity, vigil.deltaV];
  controls.command();
  flush();
  expect(controls.patrol()).toBe(true);
  expect(controls.hud().result).toBe('');
  expect(controls.game()).toBe(game);
  expect(game.get(vigil.id)).toBe(vigil);
  expect(game.commands!.tasks.get(vigil.id)?.kind).toBe('Move');
  expect([game.time, ...vigil.position, ...vigil.velocity, vigil.deltaV]).toEqual(state);
  controls.issue({ kind: 'Coast' });
  expect(game.commands!.tasks.get(vigil.id)?.kind).toBe('Coast');
  controls.show();
  flush();
  expect(game.battleTime).toBe(0);
  expect(game.units.filter((u) => u.model === 'vigil' && u.friendly)).toEqual([vigil]);
});

it('watches either fleet without taking the main camera, weapons lock or command group', () => {
  const { battle, frame, hold } = startBattle(() => new BattleField());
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
    expect(game.time).toBe(0);
    expect([...game.commands!.selected]).toEqual(fighters);
  }
  battle.watch(undefined);
  flush();
  expect(battle.tick(1000, 0, true)!.spectator).toBeUndefined();
  expect(frame).not.toHaveBeenCalled();
  expect(hold).not.toHaveBeenCalled();
});

it('follows new fighters at battle speed and drops a destroyed subject without reframing the main view', () => {
  const { battle, frame } = startBattle(() => new BattleField());
  // The rest of her squadron is still out when the exercise restarts.
  vi.stubGlobal('confirm', () => true);
  battle.order('Wing');
  battle.setSpeed(2);
  flush();
  const id = battle.launch()!;
  battle.watch(id);
  flush();
  const layer = battle.tick(250, 0.25, true)!;
  // With a field the reinforcement is one of Aurora's own deck fighters.
  expect(layer.spectator?.deck?.fighter).toBe(true);
  expect(layer.spectator?.age).toBeCloseTo(0.5);
  layer.spectator!.hp = 0;
  battle.tick(500, 0.25, true);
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

it('holds a live clock only while briefing a fighter and leaves additive selection alone', () => {
  const { battle } = startBattle(() => new BattleField());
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
  battle.dismissFlight();
  flush();
  expect(battle.running()).toBe(false);
  expect(game.commands!.tasks.size).toBe(2);
});
