import { describe, expect, it } from 'vitest';
import { frameFor, framed } from '../../engine/fitting/fleet-frames';
import { builtHulls, newSpeciesShip } from '../../engine/new-species/hulls';
import { partReach, silentRange } from '../flight/ranges';
import { random } from '../world/random';
import { battleOf } from './battle';
import {
  aimAt,
  beamMeets,
  courseMeets,
  hullPoints,
  linked,
  mend,
  mindAt,
  screen,
  shareOut,
  strainOf,
  strike,
  through,
  unready,
  wakes,
  whole,
  type Hit,
} from './clash';
import { partById, rounds } from './components';
import { frameOf, type MountRow } from './hardpoints';
import { cold, coldFor, heatWord, HULL_ROOM, locksAt, seenAt, sentAt, shotHeat, warm } from './heat';

// A plain ship with room for one of everything, so that a rule is tested
// before the hull that made us write it.
const ship = (metres: number, parts: Record<string, string>) => {
  const rows = Object.entries(parts).map(([id, part], i): MountRow => {
    const { size, mounts } = partById(part)!;
    return { id, name: id, size, mount: mounts[0], at: [150 - 8 * i, 0, 10], part };
  });
  const reactor: MountRow = {
    id: 'reactor',
    name: 'Reactor',
    size: 'XL',
    mount: 'internal',
    at: [0, 0, 0],
    part: 'core-plasma-xl',
  };
  return { id: 'test', hull: 'test', ...frameOf('Test ship', metres, [reactor, ...rows], partById) };
};
const fight = (metres: number, parts: Record<string, string>) => {
  const s = ship(metres, parts);
  return battleOf(s, s.standard);
};
const gun = (id: string): Hit => {
  const e = partById(id)!.effect;
  if (e.kind !== 'gun') throw new Error(id);
  return e;
};
const { 'missile-hawk': hawk, 'mine-tactical': mine } = rounds;
const missile = (hit: Hit): Hit => ({ ...hit, missile: true });

describe('what a hit does', () => {
  const twin = fight(1800, { shield: 'shield-twin-l' }),
    single = fight(1800, { shield: 'shield-l' });

  it('spends a great hit on the outer of two fields', () => {
    const fresh = whole(twin, 1800),
      hit = strike(twin, fresh, { damage: 1000, shield: 1, armor: 1 });
    expect(fresh.layers).toEqual([150, 150]);
    expect(hit.layers).toEqual([0, 150]);
    expect(hit.hull).toBe(fresh.hull);
    // A single field stops its share, and the rest goes on to the hull.
    const plain = whole(single, 1800),
      after = strike(single, plain, { damage: 400, shield: 1, armor: 1 });
    expect(after.layers).toEqual([0]);
    expect(plain.hull - after.hull).toBeCloseTo(220);
  });

  it('gives each kind of shield a use of its own', () => {
    const large = fight(3000, { shield: 'shield-xl' }),
      layered = fight(1800, { shield: 'shield-twin-l' });
    const hits = (battle: typeof large, hit: Hit) => {
      let now = whole(battle, 1800),
        n = 0;
      for (const { hull } = now; now.hull === hull; n++) now = strike(battle, now, hit);
      return n;
    };
    // Many small hits: the large field lasts longer. Two great ones: the layers do.
    expect(hits(large, gun('rail-l'))).toBeGreaterThan(hits(layered, gun('rail-l')));
    expect(hits(layered, { damage: 1000, shield: 1, armor: 1 })).toBeGreaterThan(
      hits(large, { damage: 1000, shield: 1, armor: 1 }),
    );
  });

  it('brings a broken field back after its pause, sooner with a capacitor', () => {
    const soft = fight(1800, { shield: 'shield-twin-l', capacitor: 'capacitor-m' });
    expect([twin.shield.reboot, soft.shield.reboot]).toEqual([60, 40]);
    for (const battle of [twin, soft]) {
      const broken = strike(battle, whole(battle, 1800), { damage: 200, shield: 1, armor: 1 });
      const pause = battle.shield.reboot;
      expect(mend(battle, broken, pause - 1).layers[0]).toBe(0);
      expect(mend(battle, broken, pause + 20).layers[0]).toBeGreaterThan(10);
      expect(mend(battle, broken, 1e5).layers).toEqual([150, 150]);
    }
    // A capacitor alone holds nothing.
    expect(fight(900, { capacitor: 'capacitor-m' }).shield).toEqual({ strength: 0, climb: 0, reboot: 0 });
  });

  it('uses up a tile for each missile and none for a slug', () => {
    const tiled = fight(700, { tiles: 'reactive-s' });
    let now = whole(tiled, 2000);
    expect(now.tiles).toBe(6);
    now = strike(tiled, now, gun('rail-l'));
    expect(now.tiles).toBe(6);
    const losses = Array.from({ length: 8 }, () => {
      const before = now.hull;
      now = strike(tiled, now, missile(hawk));
      return before - now.hull;
    });
    expect(now.tiles).toBe(0);
    expect(losses[0]).toBeCloseTo(9 * 0.75);
    expect(losses[7]).toBeCloseTo(9);
  });

  it('opens a cruiser with eight mines, if she sleeps', () => {
    const cruiser = fight(3000, { one: 'shield-l', two: 'shield-l', armor: 'plating' });
    const after = (from: ReturnType<typeof whole>) => {
      let now = from;
      for (let i = 0; i < 8; i++) now = strike(cruiser, now, missile(mine));
      return now;
    };
    const ready = whole(cruiser, 3000);
    expect(after(unready(ready)).hull).toBe(0);
    expect(after(ready).hull).toBe(ready.hull);
  });

  it('gives every armor something it is best and worst against', () => {
    const left = (part: string, hit: Hit, n: number) => {
      const battle = fight(2000, { armor: part });
      let now = whole(battle, 2000);
      for (let i = 0; i < n; i++) now = strike(battle, now, hit);
      return now.hull;
    };
    const slug = gun('rail-l'),
      volley = missile(hawk);
    // Tiles beat plating of their size against one volley, and lose to it against slugs and a long rain.
    expect(left('reactive-l', volley, 20)).toBeGreaterThan(left('plating', volley, 20));
    expect(left('reactive-l', slug, 4)).toBeLessThan(left('plating', slug, 4));
    // Shell is the best of its size against slugs. Its weight is the price.
    for (const [shell, plate] of [
      ['shell-l', 'plating'],
      ['shell-xl', 'plating-heavy'],
    ]) {
      expect(left(shell, slug, 4)).toBeGreaterThan(left(plate, slug, 4));
      expect(partById(shell)!.mass).toBeGreaterThan(partById(plate)!.mass);
    }
    expect(left('reactive-l', volley, 20)).toBeGreaterThan(left('shell-l', volley, 20) * 0.95);
    expect(fight(2000, { armor: 'shell-l' }).heals).toBeGreaterThan(0);
  });
});

describe('the pulse beam', () => {
  const beam = gun('pulse-beam');
  const cruiser = fight(3000, { one: 'shield-l', two: 'shield-l', armor: 'shell-l' });

  it('breaks a cruiser without shields, and not one with fields up', () => {
    const ready = whole(cruiser, 3000);
    expect(strike(cruiser, unready(ready), beam).hull).toBe(0);
    expect(strike(cruiser, ready, beam).hull).toBeGreaterThan(0);
  });

  it('meets what is large and misses what is quick', () => {
    expect(beamMeets(3000, 30_000)).toBe(1);
    expect(beamMeets(700, 30_000)).toBeLessThan(0.12);
    expect(beamMeets(700, 6000)).toBe(1);
    expect(beamMeets(3000, 30_000, undefined, true)).toBeLessThan(0.5);
    expect(beamMeets(3000, partReach.pulseBeam + 1)).toBe(0);
    expect([courseMeets(3000, 20_000), courseMeets(15, 20_000) < 0.05]).toEqual([1, true]);
  });
});

describe('four ways to fire a Hawk', () => {
  it('sends it on a set course at a ship that is seen and gives no lock', () => {
    const { heat } = fight(3100, { skin: 'skin-xl' });
    const ways = (km: number) => sentAt(heat!, cold, km);
    expect([1500, 3000, 5000].map(ways)).toEqual(['lock', 'course', undefined]);
    // Her field lights up under fire, and every seeker has her again.
    expect(sentAt(heat!, cold, 5000, { loud: true })).toBe('lock');
  });

  it('shares a volley out, and nobody gets two before all have one', () => {
    expect(shareOut(40, 12)).toEqual([4, 4, 4, 4, 3, 3, 3, 3, 3, 3, 3, 3]);
    expect(shareOut(5, 8)).toEqual([1, 1, 1, 1, 1, 0, 0, 0]);
  });

  it('gives the turrets one shot at a Hawk that wakes beside her', () => {
    expect([wakes(500), wakes(501)]).toEqual([true, false]);
    const guarded = ship(700, { one: 'pd-kinetic', two: 'pdl', three: 'counter-tubes' });
    const stops = (beside: boolean) => screen(guarded.frame, guarded.standard, [0, 0, 1], beside);
    expect(stops(true)).toBeLessThan(stops(false) / 2);
    expect(stops(true)).toBeGreaterThan(0);
  });
});

describe('heat that builds up', () => {
  const navio = fight(1832, {
    skin: 'skin-l',
    bank: 'heat-bank-l',
    beam: 'pulse-beam',
    ...Object.fromEntries([1, 2, 3, 4].map((i) => ['rail-' + i, 'rail-l'])),
    ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((i) => ['pod-' + i, 'hawk-pod'])),
  });
  const store = navio.heat!;

  it('belongs to ships with a skin or a bank, and to no other', () => {
    expect(store.room).toBe(HULL_ROOM * 1832 + 1500);
    expect(store.cloak).toBe(1);
    const bare = fight(1832, { rail: 'rail-l' });
    expect(bare.heat).toBeUndefined();
    expect(fight(1832, { bank: 'heat-bank-m' }).heat!.cloak).toBe(0);
  });

  it('keeps a black ship cold through her missiles, and shows her after the beam', () => {
    let now = cold;
    for (let i = 0; i < 3; i++) now = warm(store, now, 10, 8 * shotHeat('hawk-pod'));
    expect(heatWord(store, now)).toBe('cold');
    expect(locksAt(store, now)).toBe(2000);
    expect(seenAt(store, now)).toBeCloseTo(silentRange(1832) / 10);
    now = warm(store, now, 5, 6 * shotHeat('rail-l'));
    // While the beam charges, nothing hides her.
    expect(locksAt(store, now, { loud: true })).toBe(Infinity);
    expect(seenAt(store, now, { loud: true })).toBeGreaterThan(5 * seenAt(store, now));
    now = warm(store, now, 60, shotHeat('pulse-beam'));
    expect(heatWord(store, now)).toBe('hot');
    expect(locksAt(store, now)).toBe(Infinity);
    expect(seenAt(store, now)).toBeGreaterThan(silentRange(1832));
  });

  it('makes the guns wait when it is full, and never harms her', () => {
    let now = warm(store, cold, 1, 1e6);
    expect(now).toEqual({ heat: store.room, vent: false, waits: true });
    let seconds = 0;
    while (now.waits && seconds < 1e5) [now, seconds] = [warm(store, now, 1), seconds + 1];
    expect(now.heat / store.room).toBeCloseTo(0.8, 2);
    // Open radiators are four times as fast, and twice as easy to see.
    const open = { ...cold, heat: 1000, vent: true },
      shut = { ...open, vent: false };
    expect(1000 - warm(store, open, 20).heat).toBeCloseTo(4 * (1000 - warm(store, shut, 20).heat));
    expect(seenAt(store, open)).toBeGreaterThan(2 * seenAt(store, shut));
  });

  it('is great for a minute and bad after ten', () => {
    const seconds = coldFor(navio);
    expect(seconds).toBeGreaterThan(30);
    expect(seconds).toBeLessThan(600);
    expect(coldFor(fight(1832, { rail: 'rail-l' }))).toBe(0);
  });

  it('hides less of a hull that the skin does not cover, or that has holes', () => {
    const short = fight(3600, { skin: 'skin-l' }).heat!;
    expect(short.cloak).toBeCloseTo(2200 / 3600);
    expect(seenAt(store, cold, { holes: 3 })).toBeGreaterThan(seenAt(store, cold));
    expect(locksAt(store, cold, { holes: 6 })).toBe(Infinity);
  });
});

describe('who leads her, and who disturbs her', () => {
  it('lets the chair win a short fight and lose a long one', () => {
    const both = ship(900, { ai: 'ai-core', chair: 'captains-chair' });
    const chair = battleOf(both, both.standard, 'chair'),
      ai = battleOf(both, both.standard, 'ai');
    expect(chair.mind).toEqual({ aim: 0.2, defense: 0.15, repair: 0, strain: 480 });
    expect(ai.mind).toEqual(fight(900, { ai: 'ai-core' }).mind);
    expect(mindAt(chair, strainOf(120, true, false)).aim).toBeGreaterThan(mindAt(ai, 240).aim);
    expect(mindAt(chair, strainOf(600, true, false)).aim).toBeLessThan(0);
    expect(mindAt(ai, 1200)).toEqual(mindAt(ai, 0));
    // A capacitor softens what the shield passes on.
    expect(strainOf(300, true, true)).toBeLessThan(strainOf(300, true, false));
  });

  it('spoils the aim of a ship without a mind, and the links near a scrambler', () => {
    const hacker = fight(900, {
      suite: 'cyber-suite',
      scrambler: 'scrambler',
      scan: 'scanner-active',
      eyes: 'probe-rack',
    });
    expect(aimAt(fight(900, {}), hacker)).toBeCloseTo(0.9);
    expect(aimAt(fight(900, { ai: 'ai-core' }), hacker)).toBe(1);
    expect([linked(hacker, 9000), linked(hacker, 11_000), linked(fight(900, {}), 0.1)]).toEqual([false, true, true]);
    expect([hacker.scan, hacker.probes]).toEqual([60_000, 4]);
  });
});

describe('a volley', () => {
  it('meets only the guns that face it', () => {
    const s = ship(900, { gun: 'pdl' });
    const at = (from: [number, number, number]) => screen(s.frame, s.standard, from);
    expect(at([0, 0, 1])).toBe(2);
    expect(at([0, 0, -1])).toBe(0);
    const tubes = ship(900, { tubes: 'counter-tubes' });
    expect(screen(tubes.frame, tubes.standard, [0, 0, -1])).toBe(8);
  });

  it('gives the same result for the same seed, and more hits to a larger volley', () => {
    const hits = (n: number, seed: string) => through(random(seed), { rounds: n, stops: 20, metres: 900 });
    expect(hits(40, 'a')).toBe(hits(40, 'a'));
    const middle = (n: number) => Array.from({ length: 101 }, (_, i) => hits(n, 'v' + i)).sort((a, b) => a - b)[50];
    expect(middle(10)).toBeLessThan(2);
    expect(middle(40)).toBeGreaterThan(middle(24));
  });
});

it('adds nothing to a ship that was here before', () => {
  for (const id of [...framed, ...builtHulls]) {
    const s = frameFor(id) ?? newSpeciesShip(id as (typeof builtHulls)[number]);
    if (!s) continue;
    const b = battleOf(s, s.standard);
    const added = [b.heat, b.tiles, b.heals, b.hack, b.jam, b.scan, b.probes, b.shield.layers, b.mind.strain];
    expect(
      added.every((x) => x === undefined),
      id,
    ).toBe(true);
  }
});
it('gives a longer hull more to lose', () => {
  expect(hullPoints(700)).toBe(100);
  expect(hullPoints(3000)).toBeGreaterThan(4 * hullPoints(700));
});
