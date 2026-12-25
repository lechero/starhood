import { describe, expect, it } from 'vitest';
import { random } from '../world/random';
import { components, partById } from './components';
import {
  HOT,
  faults,
  fits,
  frameOf,
  layout,
  overload,
  removable,
  sizeOf,
  sizes,
  smaller,
  totals,
  type Frame,
  type Loadout,
  type MountRow,
  type Part,
} from './hardpoints';

// The rule on a small frigate of our own: two guns, a bay, two machines.
const rows: MountRow[] = [
  { id: 'bow', name: 'Bow gun', size: 'L', mount: 'fixed', at: [150, 0, 5], part: 'mac' },
  {
    id: 'deck',
    name: 'Deck gun',
    size: 'S',
    mount: 'turret',
    at: [40, 12, 9],
    count: 2,
    step: [-30, 0, 0],
    mirror: true,
  },
  { id: 'core', name: 'Reactor room', size: 'M', mount: 'internal', at: [-60, 0, 0], part: 'reactor-m' },
  { id: 'spare', name: 'Machine room', size: 'L', mount: 'internal', at: [-90, 0, 0], part: 'shield-m' },
  { id: 'keel', name: 'Keel gun', size: 'L', mount: 'fixed', at: [100, 0, -9], part: 'mac', builtIn: true },
  { id: 'fin', name: 'Dorsal fin', size: 'L', mount: 'external', at: [-20, 0, 12] },
];
const { frame, standard } = frameOf('Vigil', 720, rows, partById);
const empty: Loadout = { fit: {} };
const part = (id: string) => partById(id)!;
const roomy = { ...frame, power: 1e6, cooling: 1e6, mass: 1e9 };
const say = (point: string, id: string, on: Frame = roomy, loadout = empty) =>
  fits(on, loadout, point, part(id), partById);

describe('the fit rule', () => {
  it('says why, in one sentence, and stops at the first problem', () => {
    expect(say('keel', 'mac')).toBe('This is part of the hull.');
    expect(say('bow', 'chain-gun')).toBe('Bow gun takes fixed guns. This is a turret.');
    expect(say('deck-port-1', 'mac-mini')).toBe('Too big: this is size M and the mount takes up to S.');
    const wide: Frame = { ...roomy, hardpoints: [{ ...roomy.hardpoints[0], size: 'XL' }] };
    expect(say('bow', 'mac-mega', wide)).toBe('Needs a ship of at least 3,000 m. Vigil is 720 m.');
    const weak = { ...roomy, power: 1 };
    expect(say('deck-port-1', 'chain-gun', weak)).toBe('Needs 3 more power. Fit a larger reactor or remove something.');
    const hot = { ...roomy, cooling: 2 };
    expect(say('deck-port-1', 'chain-gun', hot)).toBe('Too hot by 3. Add a radiator or remove something.');
    const slight = { ...roomy, mass: 10 };
    expect(say('deck-port-1', 'chain-gun', slight)).toBe(
      'Too heavy by 21 t. Remove something or choose a lighter part.',
    );
    expect(say('nowhere', 'chain-gun')).toBe('This ship has no such mount.');
    expect(say('deck-port-1', 'chain-gun')).toBe('');
  });

  it('takes a smaller part on a larger mount of the same type', () => {
    expect(sizes).toEqual(['XS', 'S', 'M', 'L', 'XL']);
    expect(smaller('XS', 'XL')).toBe(true);
    expect(smaller('XL', 'L')).toBe(false);
    expect(say('spare', 'shield-s')).toBe('');
    expect([3, 5, 14, 15, 49, 50, 149, 150, 9000].map(sizeOf)).toEqual([
      'XS',
      'S',
      'S',
      'M',
      'M',
      'L',
      'L',
      'XL',
      'XL',
    ]);
  });

  it('lets a gun run hot for a while and a machine never', () => {
    const cool = 10;
    const on = { ...roomy, cooling: cool };
    const gun: Part = { ...part('chain-gun'), id: 'gun', heat: cool * HOT };
    expect(fits(on, empty, 'deck-port-1', gun, partById)).toBe('');
    expect(fits(on, empty, 'deck-port-1', { ...gun, burst: false }, partById)).toMatch(/^Too hot by 5/);
  });

  it('refuses to take out what others need, and names them', () => {
    const loadout: Loadout = { fit: { bow: 'mac', core: 'reactor-m', spare: 'shield-m' } };
    const on = { ...roomy, power: 40 };
    expect(removable(on, loadout, 'core', partById)).toBe(
      'The ship needs this for MAC cannon (Bow gun). Remove that first.',
    );
    expect(removable(on, loadout, 'bow', partById)).toBe('');
    expect(removable(on, loadout, 'fin', partById)).toBe('Nothing is fitted here.');
    expect(removable(on, standard, 'keel', partById)).toBe('This is part of the hull.');
  });

  it('never says yes to a loadout whose totals do not hold', () => {
    for (let seed = 1; seed < 120; seed++) {
      const roll = random(String(seed));
      let loadout: Loadout = { fit: {} };
      for (let step = 0; step < 24; step++) {
        const point = frame.hardpoints[Math.floor(roll() * frame.hardpoints.length)];
        const next = components[Math.floor(roll() * components.length)];
        const refused = fits(frame, loadout, point.id, next, partById);
        const after = { fit: { ...loadout.fit, [point.id]: next.id } };
        if (!refused) {
          expect(overload(totals(frame, after, partById))).toBe('');
          loadout = after;
        } else expect(refused).toMatch(/\.$/);
        const sum = totals(frame, loadout, partById);
        for (const value of Object.values(sum)) expect(value).toBeGreaterThanOrEqual(0);
      }
      // The order parts went on in does not change the totals.
      const turned = { fit: Object.fromEntries(Object.entries(loadout.fit).reverse()) };
      expect(totals(frame, turned, partById)).toEqual(totals(frame, loadout, partById));
    }
  });
});

describe('a hull written as rows', () => {
  it('names every mount once and mirrors a row to starboard', () => {
    const ids = frame.hardpoints.map((p) => p.id);
    expect(ids).toEqual([
      'bow',
      'deck-port-1',
      'deck-port-2',
      'deck-starboard-1',
      'deck-starboard-2',
      'core',
      'spare',
      'keel',
      'fin',
    ]);
    const [port, starboard] = ['deck-port-2', 'deck-starboard-2'].map((id) =>
      frame.hardpoints.find((p) => p.id === id)!,
    );
    expect(port).toMatchObject({ name: 'Port deck gun 2', at: [10, 12, 9], group: 'Port deck gun', arc: 120 });
    expect(starboard).toMatchObject({ name: 'Starboard deck gun 2', at: [10, -12, 9] });
    for (const p of layout([{ ...rows[1], facing: [1, 1, 0], up: [0, 3, 3] }]).hardpoints)
      for (const v of [p.facing, p.up]) expect(Math.hypot(...v)).toBeCloseTo(1, 12);
  });

  it('gives the standard loadout about four fifths of what the hull offers', () => {
    const { frame, standard } = frameOf(
      'Vigil',
      720,
      rows.filter((row) => row.part),
      partById,
    );
    expect(faults(frame, standard, partById)).toEqual([]);
    const sum = totals(frame, standard, partById);
    expect(sum.power / sum.supply).toBeGreaterThan(0.75);
    expect(sum.power / sum.supply).toBeLessThanOrEqual(0.8);
  });

  it('leaves room for a modest part on every free mount', () => {
    const deck = ['port-1', 'port-2', 'starboard-1', 'starboard-2'].map((id) => ['deck-' + id, 'chain-gun']);
    const full = { fit: { ...standard.fit, ...Object.fromEntries(deck), fin: 'plating-light' } };
    expect(faults(frame, full, partById)).toEqual([]);
    const small = frameOf('Courier', 120, [{ ...rows[1], count: 1, mirror: false }], partById);
    expect(fits(small.frame, small.standard, 'deck', part('chain-gun'), partById)).toBe('');
  });

  it('lists every fault of a broken loadout', () => {
    expect(faults(frame, { fit: { gone: 'mac', bow: 'no-such', 'deck-port-1': 'mac-mini' } }, partById)).toEqual([
      'gone: no such mount',
      'bow: no such part as no-such',
      'deck-port-1: Too big: this is size M and the mount takes up to S.',
    ]);
  });
});
