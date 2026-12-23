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
  battle.toggle();
  flush();
  const layer = battle.tick(100, 0.1, true)!;
  const fighters = layer.game.units.filter((u) => u.kind === 'Fighter' && u.friendly).map((u) => u.id);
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
  battle.order('Wing');
  battle.setSpeed(2);
  flush();
  const id = battle.launch()!;
  battle.watch(id);
  flush();
  const layer = battle.tick(250, 0.25, true)!;
  expect(layer.spectator?.lane).toBe(0);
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
