import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../lib/astro/kepler';
import { duel, openSpace, patrol } from './battle-trials';
import { Outlook, pathAt, salvo } from './battle-outlook';
import { rangeTo, ratedG, type VesselBattle } from './vessel-battle';

function raid(seed = 2) {
  const { game } = patrol();
  game.assemble();
  game.engage('High orbit', seed);
  const [rook] = game.hostiles;
  game.units = game.units.filter((u) => u.friendly || u === rook);
  rook.mind = undefined;
  rook.docked = 0;
  rook.hp = rook.maxHp = 1e6;
  game.flag.mind = undefined;
  game.tracks.acquire(rook, ratedG);
  game.lock = rook.id;
  return { game, rook, outlook: new Outlook(game) };
}
const about = (game: VesselBattle, at: Vec3) => game.space.about(at, game.origin).at;
const off = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe('what lies ahead', () => {
  it('draws the path a ship then flies, about the world', () => {
    const { game, outlook } = raid();
    const path = structuredClone(outlook.path(game.flag));
    expect(path.host).toBe('earth');
    for (let i = 0; i < 12; i++) {
      game.advance(600);
      expect(off(pathAt(path, game.now)!, about(game, game.flag.position))).toBeLessThan(30);
    }
  });

  it('names what will happen in the order it then does', () => {
    const { game, rook, outlook } = raid();
    const events = outlook.events.map((e) => ({ ...e }));
    expect(events.length).toBeGreaterThan(1);
    expect(events.map((e) => e.time)).toEqual(events.map((e) => e.time).sort((a, b) => a - b));
    const mask = events.find((e) => e.kind === 'mask' || e.kind === 'clear');
    expect(mask).toBeDefined();
    const hidden = () => game.space.occluded(game.flag.position, rook.position, game.origin);
    game.advance(mask!.time - game.now - 90);
    const before = hidden();
    game.advance(180);
    expect(hidden()).toBe(!before);
    expect(hidden()).toBe(mask!.kind === 'mask');
    expect(mask!.text).toMatch(/Rook (goes behind|clears) Earth/);
  });

  it('counts a salvo as one thing, with the time it lands', () => {
    const { game, rook } = duel(openSpace(), [20e6, 0, 0]);
    // Nothing of hers will stop them on the way.
    rook.battery = 0.5;
    const outlook = new Outlook(game);
    game.order('Missiles', 4);
    game.advance(6);
    const [impact] = outlook.events.filter((e) => e.kind === 'impact');
    expect(impact.text).toBe('4 missiles → Rook');
    expect(impact.danger).toBe(false);
    const shot = game.units.find((u) => u.kind === 'Missile')!;
    while (shot.hp) game.advance(0.5);
    expect(Math.abs(game.now - impact.time)).toBeLessThan(2);
  });

  it('names rounds by how many are in the air', () => {
    expect([salvo('Missile', 1), salvo('Missile', 4), salvo('Slug', 2), salvo('Torpedo', 2)]).toEqual(['Missile', '4 missiles', '2 slugs', '2 torpedoes']);
  });

  it('says nothing about a contact nobody holds', () => {
    const { game, rook, outlook } = raid();
    game.tracks.restore({ ...game.tracks.checkpoint(), entries: [] });
    expect(game.tracks.known(rook)).toBe(false);
    expect(outlook.events.some((e) => /Rook/.test(e.text))).toBe(false);
  });

  it('is cheap enough to ask for on every frame', () => {
    const { game, outlook } = raid();
    void outlook.events;
    // The best of ten short runs is its own cost, whatever else is running.
    let cost = Infinity;
    for (let batch = 0; batch < 10; batch++) {
      const from = performance.now();
      for (let i = 0; i < 6; i++) {
        game.advance(1 / 60);
        void outlook.events;
      }
      cost = Math.min(cost, (performance.now() - from) / 6);
    }
    expect(cost).toBeLessThan(8);
    expect(rangeTo(game.flag, game.hostiles[0])).toBeGreaterThan(1e6);
  });
});
