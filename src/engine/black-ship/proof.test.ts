import { describe, expect, it } from 'vitest';
import { answers, everyShip, rare, type Answer } from '../fitting/matrix';
import { hasModel } from '../fitting/parts';
import { salvoPlan } from '../fitting/salvo';
import { refitShip } from '../fitting/voyage';
import { battleOf } from '../../lib/fitting/battle';
import { beamMeets, screen, strike, through, unready, whole, type Hit, type Hurt } from '../../lib/fitting/clash';
import { components, partById, rounds } from '../../lib/fitting/components';
import { duel } from '../../lib/fitting/duel';
import { HOT, STANDARD_USE, faults, layout, totals } from '../../lib/fitting/hardpoints';
import { differing, loadoutOf, mend, openLocker, refit, refitIssue, stow, type Ship } from '../../lib/fitting/locker';
import type { Vec3 } from '../../lib/astro/kepler';
import { partReach } from '../../lib/flight/ranges';
import { random } from '../../lib/world/random';
import { libraryShip, type LibraryId } from '../library-hulls';
import { blackShipShip, builtHulls, hulls } from './hulls';
import { roles } from './roles';

// The proof of the wish behind this fleet: every part goes on any ship with
// the hardpoint, and the battles of the book end as they did in the book.

const ours = components.filter((part) => part.universe === 'black-ship');
const ship = (id: LibraryId): Ship => libraryShip(id)!;

describe('any part on any ship', () => {
  const table = new Map<string, Answer[]>(ours.map((part) => [part.id, answers(part)]));

  it('asks every part about every ship and always gets one plain answer', () => {
    expect(ours.length).toBeGreaterThan(45);
    expect(everyShip.length).toBeGreaterThan(110);
    for (const [id, list] of table)
      for (const { id: hull, fits, why } of list) {
        if (fits.length) expect(why, `${id} on ${hull}`).toBe('');
        else expect(why, `${id} on ${hull}`).toMatch(/^[A-Z].*\.$/);
      }
  });

  it('finds three ships in two universes for each part, or a reason', () => {
    const lonely = [...table]
      .filter(([id]) => !partById(id)!.bound)
      .filter(([, list]) => {
        const good = list.filter((a) => a.fits.length);
        return good.length < 3 || new Set(good.map((a) => a.fleet)).size < 2;
      })
      .map(([id]) => id);
    expect(lonely.filter((id) => !(id in rare))).toEqual([]);
    // Even a rare part has one ship that takes it.
    for (const [id, list] of table) expect(list.filter((a) => a.fits.length).length, id).toBeGreaterThan(0);
  });

  it('has no gun that is the best of its size at everything', () => {
    const guns = components.flatMap((part) => (part.effect.kind === 'gun' ? [{ part, gun: part.effect }] : []));
    const merits = ({ part, gun }: (typeof guns)[number]) => [
      (gun.damage * gun.shield) / gun.cycle,
      (gun.damage * gun.armor) / gun.cycle,
      gun.damage,
      partReach[gun.reach],
      -part.power,
      -part.heat,
      -part.mass,
    ];
    for (const mine of guns.filter(({ part }) => part.universe === 'black-ship')) {
      const others = guns.filter(({ part }) => part.size === mine.part.size && part !== mine.part).map(merits);
      const best = merits(mine).every((merit, i) => others.every((other) => merit >= other[i]));
      expect(best, mine.part.id).toBe(false);
    }
  });

  it('has a model for each of them', () => {
    expect(ours.filter((part) => !hasModel(part.id)).map((part) => part.id)).toEqual([]);
  });
});

it('keeps a Hawk pod, a light laser and a heat bank on Aurora through a save, and gives them back', () => {
  const aurora = refitShip('aurora')!;
  const added = ['hawk-pod', 'laser-m', 'heat-bank-m'];
  const free = added.map((id) => answers(partById(id)!).find((a) => a.id === 'aurora')!.fits[0]);
  const wanted = { fit: { ...aurora.standard.fit, ...Object.fromEntries(added.map((id, i) => [free[i], id])) } };
  const stored = added.reduce((locker, id) => stow(locker, id), openLocker());
  expect(refitIssue(aurora, stored, wanted)).toBe('');
  const fitted = refit(aurora, stored, wanted);
  // The page is closed and opened again.
  const { locker } = mend(JSON.parse(JSON.stringify(fitted)), refitShip);
  const now = loadoutOf(aurora, locker.fits.aurora);
  expect(now).toEqual(wanted);
  const families = (loadout: typeof now) => salvoPlan(aurora.frame, loadout).shots.map((shot) => shot.family);
  expect(families(now)).not.toEqual(families(aurora.standard));
  // Off again: everything is back in the store, and she is as she was.
  const back = refit(aurora, locker, aurora.standard);
  expect(back.fits.aurora).toBeUndefined();
  for (const id of added) expect(back.parts[id], id).toBe(1);
});

describe('the ships as built', () => {
  it.each(builtHulls)('%s keeps a fifth of power, cooling and mass to spare', (hull) => {
    const { frame, standard } = blackShipShip(hull)!;
    const sum = totals(frame, standard, partById);
    // Rounding up helps the smallest craft to a little more.
    expect(sum.power / sum.supply).toBeLessThanOrEqual(STANDARD_USE + 0.01);
    expect(Math.max(sum.steady, sum.heat / HOT) / sum.cooling).toBeLessThanOrEqual(STANDARD_USE + 0.01);
    expect(sum.mass / frame.mass).toBeLessThanOrEqual(STANDARD_USE + 0.01);
  });

  it('gives Noir Navio the guns of the book', () => {
    const { hardpoints, standard } = layout(hulls['tbs-noir-navio']!.spec.mounts);
    const count = (...parts: string[]) => hardpoints.filter((p) => parts.includes(standard.fit[p.id])).length;
    expect([
      count('pulse-beam'),
      count('rail-l'),
      count('laser-l'),
      hardpoints.filter((p) => p.mount === 'fixed' && p.id.startsWith('plasma')).length,
      count('tubes-l'),
      count('hawk-pod'),
      count('pdl', 'pd-kinetic'),
    ]).toEqual([1, 4, 4, 8, 2, 8, 50]);
  });

  it.each(roles)('lets $hull take the job of $name on the mounts she has', ({ hull, name, changes }) => {
    const her = ship(hull as LibraryId),
      loadout = loadoutOf(her, changes);
    expect(faults(her.frame, loadout, partById)).toEqual([]);
    // The frigate is built for rapid response, so that job changes nothing.
    expect(differing(her, her.standard, loadout).length > 0).toBe(name !== 'Rapid response');
  });

  it('leaves no warship blind astern', () => {
    // A gunship and fighters look ahead. Anything larger has a turret that sees behind her.
    for (const hull of builtHulls) {
      const { frame, standard } = blackShipShip(hull)!;
      const guns = Object.values(standard.fit).filter((id) => partById(id)?.effect.kind === 'defense').length;
      if (guns >= 6 && frame.length >= 100) expect(screen(frame, standard, [-1, 0, 0]), hull).toBeGreaterThan(0);
    }
  });
});

describe('the battles of the book', () => {
  const middle = (once: (seed: string) => number) => {
    const all = Array.from({ length: 100 }, (_, i) => once(`book:${i}`)).sort((a, b) => a - b);
    return all[50];
  };
  const missile = (hit: Hit): Hit => ({ ...hit, missile: true });
  const hawk = missile(rounds['missile-hawk']),
    mine = missile(rounds['mine-tactical']);
  const gun = (id: string): Hit => {
    const { effect } = partById(id)!;
    if (effect.kind !== 'gun') throw new Error(id);
    return effect;
  };
  const field = (now: Hurt) => now.layers.reduce((a, b) => a + b, 0);
  const many = (battle: ReturnType<typeof battleOf>, from: Hurt, hit: Hit, times: number) => {
    let now = from;
    for (let i = 0; i < times; i++) now = strike(battle, now, hit);
    return now;
  };
  const party = (id: LibraryId) => {
    const { frame, standard } = ship(id);
    const battle = battleOf(ship(id), standard);
    return { frame, standard, battle, fresh: whole(battle, frame.length), metres: frame.length };
  };
  const volley = (p: ReturnType<typeof party>, count: number, from: Vec3, seed: string) =>
    through(random(seed), { rounds: count, stops: screen(p.frame, p.standard, from), metres: p.metres });

  it('lands about thirteen of forty Hawks on the corvette at Gint Trax, and a mine in her engine stops her', () => {
    const corvette = party('tbs-cayston-corvette');
    const hits = middle((seed) => volley(corvette, 40, [-1, 1, 0.5], seed));
    expect(hits).toBeGreaterThanOrEqual(9);
    expect(hits).toBeLessThanOrEqual(17);
    // The field flickers under them and holds. The coil guns of one squadron wear it down.
    const struck = many(corvette.battle, corvette.fresh, hawk, hits);
    expect(field(struck)).toBeGreaterThan(0);
    const raptor = battleOf(ship('tbs-raptor'), ship('tbs-raptor').standard);
    const coils = raptor.guns.filter((g) => g.part === 'coil-xs');
    const rate = coils.reduce((n, g) => n + (g.damage * g.shield) / g.cycle, 0) * 5;
    const seconds = field(struck) / (rate - corvette.battle.shield.climb);
    expect(rate).toBeGreaterThan(corvette.battle.shield.climb);
    expect(seconds).toBeLessThan(300);
    expect(strike(corvette.battle, unready(struck), mine).hull).toBe(0);
  });

  it('costs a wing with flares about eleven fighters in six volleys of forty Hawks', () => {
    const { length: metres } = ship('tbs-raptor').frame;
    const kills = middle((seed) => {
      const roll = random(seed);
      return Array.from({ length: 6 }, () => through(roll, { rounds: 40, stops: 0, metres, flares: true })).reduce(
        (a, b) => a + b,
      );
    });
    expect(kills).toBeGreaterThanOrEqual(5);
    expect(kills).toBeLessThanOrEqual(20);
  });

  it('opens the Impaler in the ambush, because her fields are off', () => {
    const cruiser = party('tbs-impaler');
    const asleep = unready(cruiser.fresh);
    // Nobody aboard watches: mines and Hawks all arrive.
    const after = many(cruiser.battle, many(cruiser.battle, asleep, mine, 8), hawk, 14);
    expect(after.hull).toBe(0);
    // Awake she would have shrugged them off.
    const awake = many(
      cruiser.battle,
      cruiser.fresh,
      hawk,
      middle((s) => volley(cruiser, 26, [1, 0, 0], s)),
    );
    expect(awake.hull).toBe(cruiser.fresh.hull);
  });

  it('stops half of the Hawks over Wood Shaft, and breaks the field of a destroyer with the rail gun', () => {
    const destroyer = party('tbs-drazzan-destroyer');
    // Eight pods of five Hawks: Noir Navio sends them forty at a time.
    const hits = middle((seed) => volley(destroyer, 40, [1, 1, 0], seed));
    expect(hits / 40).toBeGreaterThan(0.4);
    expect(hits / 40).toBeLessThan(0.6);
    const rail = gun('rail-l');
    // What a round is worth on a field: a slug is worth more than four Hawks.
    expect(rail.damage * rail.shield).toBeGreaterThan(4 * hawk.damage * hawk.shield);
    const hawksAlone = many(destroyer.battle, destroyer.fresh, hawk, 2 * hits);
    expect(field(hawksAlone)).toBeGreaterThan(0);
    expect(field(many(destroyer.battle, hawksAlone, rail, 2))).toBeLessThan(field(hawksAlone));
    // More Hawks and four more slugs find her without a field.
    const open = many(destroyer.battle, unready(destroyer.fresh), rail, 4);
    expect(many(destroyer.battle, open, hawk, 2 * hits).hull).toBe(0);
  });

  it('ends the cruiser with one pulse, while her fields are off for the hangars', () => {
    const cruiser = party('tbs-drazzan-cruiser'),
      beam = gun('pulse-beam');
    expect(strike(cruiser.battle, unready(cruiser.fresh), beam).hull).toBe(0);
    expect(strike(cruiser.battle, cruiser.fresh, beam).hull).toBeGreaterThan(0);
    // The near one saw it coming and stepped aside. Nobody told the far one.
    expect(beamMeets(cruiser.metres, 30_000, undefined, true)).toBeLessThan(0.5);
    expect(beamMeets(cruiser.metres, 30_000)).toBe(1);
  });
});

describe('one ship against another', () => {
  const wins = (us: LibraryId, them: LibraryId, km = 10_000) =>
    Array.from({ length: 40 }, (_, i) => duel([{ ship: ship(us) }, { ship: ship(them) }], km, `proof:${i}`)).filter(
      (d) => d.winner === 0,
    ).length / 40;

  it('lets Noir Navio beat ships of her own size, and no battleship', () => {
    expect(wins('tbs-noir-navio', 'tbs-drazzan-destroyer')).toBeGreaterThan(0.9);
    expect(wins('tbs-noir-navio', 'tns-tripoli')).toBeLessThan(0.1);
    expect(wins('tbs-noir-navio', 'tbs-navy-battleship')).toBeLessThan(0.1);
  });

  it('lets the Beak win by striking and leaving, and lose by staying', () => {
    const pirate = { ship: ship('tbs-pirate-destroyer') };
    const share = (strikes: boolean) =>
      Array.from({ length: 40 }, (_, i) =>
        duel([{ ship: ship('tbs-beak'), strikes }, pirate], 20_000, `strike:${i}`),
      ).filter((d) => d.winner === 0).length / 40;
    expect(share(false)).toBeLessThan(0.1);
    expect(share(true)).toBeGreaterThan(0.9);
    // A ship without a skin has nowhere to hide, so it is all the same to her.
    const plain = (strikes: boolean) => duel([{ ship: ship('tns-tripoli'), strikes }, pirate], 20_000, 'plain');
    expect(plain(true)).toEqual(plain(false));
  });

  it('lets a corvette of the Navy beat a pirate who calls a freighter a destroyer', () => {
    expect(wins('tbs-pirate-destroyer', 'tbs-corvette-escort')).toBeLessThan(0.35);
    expect(wins('tbs-pirate-destroyer', 'tbs-corvette-heavy')).toBeLessThan(0.1);
  });

  it('makes one pirate gunship a joke and ten of them a danger', () => {
    // Every second, each side wears the other down with what it has left.
    const fight = (count: number) => {
      const [boat, corvette] = (['tbs-pirate-gunship', 'tbs-corvette-patrol'] as const).map((id) => {
        const { frame, standard } = ship(id);
        const battle = battleOf(ship(id), standard);
        const pace = battle.guns.reduce((n, g) => n + (g.damage * (g.shield + g.armor)) / 2 / g.cycle, 0);
        return { battle, pace, body: whole(battle, frame.length).hull + battle.shield.strength };
      });
      let pack = count * boat.body,
        prey = corvette.body;
      for (let s = 0; s < 3600 && pack > 0 && prey > 0; s++) {
        const left = Math.ceil(pack / boat.body);
        pack -= Math.max(0, corvette.pace - boat.battle.shield.climb);
        prey = Math.min(corvette.body, prey + corvette.battle.shield.climb) - left * boat.pace;
      }
      return prey <= 0 && pack > 0;
    };
    expect([fight(1), fight(10)]).toEqual([false, true]);
  });
});
