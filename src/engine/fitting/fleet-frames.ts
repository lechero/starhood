import type { Vec3 } from '../../lib/astro/kepler';
import { classShip } from '../../lib/fitting/class-frames';
import { partById } from '../../lib/fitting/components';
import { frameOf, type MountRow, type Size } from '../../lib/fitting/hardpoints';
import type { Ship } from '../../lib/fitting/locker';
import { classes, type Class } from '../../lib/flight/registry';
import { auroraMetres } from '../canon-fleet';
import { capitals, craft, type Hull } from '../capital-table';
import { craftPlans, isCraftId, ofCraft } from '../craft/plans';
import type { CraftPlan } from '../craft/types';
import { bastionGuns, canonGuns, citadelGuns, fighterGuns, frigateBows, platformRails, simurghGuns } from '../gun-points';

// The mounts of every ship Starhood already has. Her own guns stay part of
// the hull: they are listed where gun-points.ts puts them, and the
// nearest part of the catalog stands for the power they draw. What a yard may
// add are the few free mounts. scripts/mount-probe.ts found their places.

const UP: Vec3 = [0, 0, 1],
  DOWN: Vec3 = [0, 0, -1],
  AFT: Vec3 = [-1, 0, 0];

/** Guns the ship was laid down with. */
const own = (id: string, name: string, part: string, points: readonly Vec3[]): MountRow[] =>
  points.map((at, i) => ({
    id: points.length > 1 ? `${id}-${i + 1}` : id,
    name: points.length > 1 ? `${name} ${i + 1}` : name,
    ...(points.length > 1 ? { group: name } : {}),
    size: partById(part)!.size,
    mount: partById(part)!.mounts[0],
    at,
    part,
    builtIn: true,
  }));
/** Reactor, drive and shield, in the size that suits her. */
const works = (size: Exclude<Size, 'XS'>, { shield = true, drive = true } = {}): MountRow[] => {
  const s = size.toLowerCase();
  const rooms: (MountRow | false)[] = [
    { id: 'reactor', name: 'Reactor room', size, mount: 'internal', at: [-110, 0, 0], part: `reactor-${s}` },
    drive && { id: 'drive', name: 'Drive room', size, mount: 'internal', at: [-80, 0, 0], part: `ftl-${s}` },
    shield && { id: 'shield', name: 'Shield room', size, mount: 'internal', at: [-40, 0, 0], part: `shield-${s}` },
  ];
  return rooms.filter((row) => !!row);
};
/** Free places. Turrets look ahead, and aft of midships they look astern. */
const ring = (id: string, name: string, size: Size, at: Vec3, up: Vec3 = UP, mirror = false): MountRow => ({
  id,
  name,
  size,
  mount: 'turret',
  at,
  up,
  mirror,
  ...(at[0] < -60 ? { facing: AFT } : {}),
});
const outside = (id: string, name: string, size: Size, at: Vec3, up: Vec3 = UP): MountRow => ({
  id,
  name,
  size,
  mount: 'external',
  at,
  up,
});
const bay = (id: string, name: string, size: Size, at: Vec3): MountRow => ({
  id,
  name,
  size,
  mount: 'bay',
  at,
  up: DOWN,
  facing: DOWN,
});
const spare = (size: Size): MountRow => ({
  id: 'spare',
  name: 'Machine room',
  size,
  mount: 'internal',
  at: [10, 0, 0],
});
/** A hard point under a fighter, or one under each wing. */
const pylons = (at: Vec3, up: Vec3 = DOWN): MountRow => ({
  id: 'pylon',
  name: 'Pylon',
  size: 'XS',
  mount: 'external',
  at,
  up,
  mirror: at[1] !== 0,
});

/** The bow, as far as it lies in the plane of the doors. */
const ahead = ([x, y, z]: Vec3): Vec3 => (Math.abs(x) > 0.99 ? [0, 0, 1] : [1 - x * x, -x * y, -x * z]);

// A craft's guns, her pylons and her weapons bays. The bays are written in
// the units of her own builder, and a frame in 400 to her length. What is in a
// bay comes out through the doors and looks to the bow.
export function craftRows({ gun, guns, pylon, bays, mesh }: CraftPlan): MountRow[] {
  const unit = 400 / mesh;
  return [
    ...own('gun', gun.name, gun.part, guns),
    pylons(pylon),
    ...bays.map(
      ({ id, name, size, at, out, module }): MountRow => ({
        id,
        name,
        size,
        mount: 'bay',
        at: at.map((v) => v * unit) as Vec3,
        up: out,
        facing: ahead(out),
        indoors: true,
        ...(module ? { part: module } : {}),
      }),
    ),
  ];
}

const both = (points: Vec3[]): Vec3[] =>
  points.flatMap(([x, y, z]): Vec3[] => [
    [x, y, z],
    [x, -y, z],
  ]);

// Aurora is canon. Everything the drawings show is hers for good, and the free
// mounts sit under the keel and on the quarters, off the outline people know.
const aurora: MountRow[] = [
  ...own(
    'quad',
    'Quad railgun',
    'rail-m',
    both([
      [44.5, 20.5, -1.1],
      [14, 20.5, -0.2],
    ]),
  ),
  ...own(
    'mini',
    'Mini railgun',
    'rail-s',
    both([
      [195.1, 6.5, -6],
      [165.7, 30, -1.4],
      [119, 43.7, 2.9],
      [66.1, 28.1, 1.5],
      [-42.6, 33.7, 19.1],
      [-81, 64.5, 8.2],
      [-143.6, 61.8, 7.4],
      [-194.1, 4.3, 18.4],
    ]),
  ),
  ...own('plasma', 'Bow plasma turret', 'plasma-m', both([[174.6, 7, 4.9]])),
  ...own(
    'tubes',
    'Torpedo tubes',
    'tubes-l',
    both([
      [-31.7, 39.7, 9.6],
      [-167.6, 55.5, 1.9],
    ]),
  ),
  ...own('missiles', 'Missile bank', 'cells-m', [[114.2, 0, 14.6], ...both([[144, 5.4, 11.5]])]),
  ...own('fighters', 'Fighter bay', 'fighter-bay', both([[102, 19.4, 0]])),
  ...works('L'),
  ring('keel', 'Keel ring', 'M', [80, 0, -29.1], DOWN),
  ring('after-keel', 'After keel ring', 'M', [-80, 0, -33.3], DOWN),
  ring('quarter', 'Quarter ring', 'S', [-140, 18, 27.1], UP, true),
  outside('belly', 'Belly mount', 'M', [30, 0, -31.6], DOWN),
  bay('hold', 'Freight lock', 'M', [-30, 0, -33.7]),
  spare('M'),
];

const jung = (size: Exclude<Size, 'XS'>, guns: MountRow[], free: MountRow[]): MountRow[] => [
  ...guns,
  ...works(size, { shield: false }),
  ...free,
];

const rows: Record<Exclude<Hull, 'karuzara'>, MountRow[]> = {
  vigil: [
    ...own('foredeck', 'Foredeck gun', 'pulse-s', frigateBows.vigil),
    ...works('M'),
    ring('deck', 'Deck ring', 'S', [50, 0, 18.2]),
    ring('shoulder', 'Shoulder ring', 'S', [-30, 65.9, 13.2], UP, true),
    ring('keel', 'Keel ring', 'M', [0, 0, -19.1], DOWN),
    outside('belly', 'Belly mount', 'M', [-50, 0, -21.1], DOWN),
    bay('bay', 'Weapon bay', 'M', [50, 0, -16.5]),
    spare('S'),
  ],
  wayfarer: [
    ...own('bow', 'Bow gun', 'pulse-s', frigateBows.wayfarer),
    ...works('M'),
    ring('deck', 'Deck ring', 'S', [80, 0, 20.9]),
    ring('keel', 'Keel ring', 'S', [50, 35.8, -22.9], DOWN, true),
    outside('mast', 'Sensor mount', 'M', [0, 0, 20.9]),
    bay('bay', 'Stores bay', 'M', [150, 0, -25]),
    spare('S'),
  ],
  'ev-01': [
    ...works('M'),
    ring('deck', 'Deck ring', 'S', [110, 0, 14.7]),
    ring('keel', 'Keel ring', 'S', [90, 6, -34.9], DOWN),
    outside('mast', 'Sensor mount', 'M', [-50, 0, 47]),
    spare('S'),
  ],
  defender: [
    ...own('waist', 'Waist battery', 'rail-l', canonGuns.defender),
    ...works('XL'),
    ring('foredeck', 'Foredeck ring', 'M', [70, 18, 30.4], UP, true),
    ring('quarter', 'Quarter ring', 'M', [-140, 18, 51.6], UP, true),
    ring('keel', 'Keel ring', 'L', [0, 6, -47.3], DOWN),
    outside('belly', 'Belly mount', 'L', [-80, 6, -47.9], DOWN),
    spare('L'),
  ],
  intrepid: [
    ...own('belt', 'Belt battery', 'rail-l', canonGuns.intrepid),
    ...works('XL'),
    ring('foredeck', 'Foredeck ring', 'M', [80, 18.5, 44.4], UP, true),
    ring('quarter', 'Quarter ring', 'M', [-90, 27.7, 54.4], UP, true),
    ring('keel', 'Keel ring', 'L', [0, 6.2, -53.7], DOWN),
    outside('belly', 'Belly mount', 'L', [-50, 6.2, -53.9], DOWN),
    spare('L'),
  ],
  scout: [
    ...works('S'),
    outside('mast', 'Sensor mount', 'S', [-40, 19.5, 46.4]),
    ring('keel', 'Keel ring', 'S', [70, 0, -22.4], DOWN),
    spare('S'),
  ],
  avendahl: [
    ...own('battery', 'Twin battery', 'plasma-l', citadelGuns),
    ...works('XL'),
    ring('bow', 'Bow ring', 'M', [150, 31.3, 40.4], UP, true),
    ring('keel', 'Keel ring', 'L', [-60, 0, -66], DOWN),
    outside('crown', 'Crown mount', 'L', [0, 58.1, 27.2]),
    spare('L'),
  ],
  cruiser: [
    ...own('battery', 'Plasma battery', 'plasma-l', canonGuns.cruiser),
    ...works('L'),
    ring('foredeck', 'Foredeck ring', 'M', [80, 0, 29.4]),
    ring('keel', 'Keel ring', 'M', [30, 10, -35.4], DOWN, true),
    outside('belly', 'Belly mount', 'L', [-70, 3.3, -49.8], DOWN),
    spare('L'),
  ],
  battleship: [
    ...own('battery', 'Twin turret', 'plasma-l', bastionGuns),
    ...works('XL'),
    ring('crown', 'Crown ring', 'M', [-40, 30.5, 42], UP, true),
    ring('shoulder', 'Shoulder ring', 'M', [140, 45.8, -16.7], UP, true),
    spare('L'),
  ],
  // Her own guns only. Her tubes and alleys are part of the hull and carry craft, not rounds.
  simurgh: [
    ...own('battery', 'Twin battery', 'rail-l', simurghGuns),
    ...own('fighters', 'Launch alley', 'fighter-bay', both([[10, 11.9, 6]])),
    ...works('XL'),
    ring('quarter', 'Quarter ring', 'M', [-89.6, 31.3, 11.4], UP, true),
    ring('keel', 'Keel ring', 'L', [-50, 0, -19.5], DOWN),
    outside('belly', 'Belly mount', 'L', [-125, 0, -18.4], DOWN),
    spare('L'),
  ],
  'ton-emora': [
    ...Array.from({ length: 8 }, (_, arm) => {
      const a = (arm * Math.PI) / 4,
        [x, , z] = platformRails[0];
      return own(`arm-${arm + 1}`, `Arm battery ${arm + 1}`, 'rail-xl', [[x * Math.cos(a), x * Math.sin(a), z]]).map(
        (row): MountRow => ({ ...row, facing: [Math.cos(a), Math.sin(a), 0] }),
      );
    }).flat(),
    ...works('XL', { drive: false, shield: false }),
  ],
  'jung-battleship': jung(
    'L',
    own('spine', 'Spine turret', 'rail-l', [
      [136, 0, 26.1],
      [108, 0, 30.9],
      [80, 0, 35.7],
    ]),
    [ring('waist', 'Waist ring', 'M', [-20, 39, 12], UP, true), ring('keel', 'Keel ring', 'M', [-110, 0, -32.4], DOWN)],
  ),
  'jung-carrier': jung('L', own('deck', 'Deck edge turret', 'rail-m', both([[150, 42.4, 25]])), [
    ring('keel', 'Keel ring', 'M', [0, 0, -41.4], DOWN),
    ring('after-keel', 'After keel ring', 'M', [-150, 0, -44], DOWN),
  ]),
  'jung-cruiser': jung(
    'L',
    [
      ...own('spinal', 'Spinal battery', 'rail-l', both([[180, 3.2, 17.2]])),
      ...own('deck', 'Deck turret', 'rail-m', both([[107, 10.8, 20.1]])),
    ],
    [ring('waist', 'Waist ring', 'M', [0, 0, 25.8]), ring('keel', 'Keel ring', 'M', [80, 0, -24.5], DOWN)],
  ),
  'jung-destroyer': jung(
    'M',
    own('deck', 'Deck turret', 'rail-m', [
      [150, 0, 14.3],
      [105, 0, 19.3],
    ]),
    [ring('waist', 'Waist ring', 'M', [70, 0, 11.3]), ring('keel', 'Keel ring', 'M', [10, 0, -26.5], DOWN)],
  ),
  'jung-striker': jung('M', [
    ...own('shoulder', 'Shoulder turret', 'rail-m', both([[92, 24.3, 9.8]])),
    // The two rows of four doors on the bow, in hull coordinates.
    ...own('tubes', 'Bow tube', 'tubes-l', both([[196, 10.2, 3.6], [196, 3.4, 3.6], [196, 10.2, -3.6], [196, 3.4, -3.6]])),
  ], [
    ring('deck', 'Deck ring', 'M', [-20, 0, 22.5]),
    ring('keel', 'Keel ring', 'M', [30, 3, -18.6], DOWN),
  ]),
  'jung-launcher': jung(
    'M',
    [
      ...own('deck', 'Deck turret', 'rail-m', both([[120, 22.4, 32.3]])),
      {
        id: 'field',
        name: 'Launch field',
        size: 'M',
        mount: 'bay',
        at: [40, 0, 20],
        count: 3,
        step: [-50, 0, 0],
        part: 'cells-m',
        builtIn: true,
      },
    ],
    [ring('keel', 'Keel ring', 'M', [60, 0, -38.8], DOWN)],
  ),
  'jung-frigate': jung(
    'M',
    [
      ...own('bow', 'Bow gun', 'rail-m', both([[180, 20.4, 4]])),
      ...own('deck', 'Deck turret', 'rail-m', both([[55, 23.2, 22.9]])),
    ],
    [
      ring('keel', 'Keel ring', 'S', [50, 9, -22.6], DOWN, true),
      ring('after', 'After ring', 'S', [-130, 24, 32.7], UP, true),
    ],
  ),
  'jung-picket': jung('M', own('spine', 'Spine turret', 'rail-m', [[93, 0, 22.1]]), [
    ring('deck', 'Deck ring', 'S', [30, 0, 22]),
    ring('keel', 'Keel ring', 'S', [90, 0, -19], DOWN),
  ]),
  'jung-corvette': jung(
    'S',
    [
      ...own('deck', 'Deck turret', 'rail-s', [[106, 0, 28.1]]),
      ...own('wing', 'Wing gun', 'rail-s', both([[5, 60, 9]])),
    ],
    [ring('after', 'After ring', 'S', [-70, 18, 25.6], UP, true)],
  ),
  'jung-gunboat': jung(
    'S',
    [
      ...own('chin', 'Chin gun', 'rail-s', [[160, 0, -9.8]]),
      ...own('wing', 'Wing gun', 'rail-s', both([[120, 64.8, -10.4]])),
    ],
    [ring('keel', 'Keel ring', 'S', [-30, 0, -45], DOWN)],
  ),
  'jung-troopship': jung('L', own('deck', 'Deck turret', 'rail-m', both([[130, 32.8, 42.1]])), [
    ring('keel', 'Keel ring', 'M', [30, 0, -52], DOWN),
  ]),
  'jung-station': jung('L', [], [ring('deck', 'Deck ring', 'S', [160, 34.7, 40.8], UP, true)]),
  'jung-engineer': jung('L', own('deck', 'Deck turret', 'rail-s', both([[185, 34, 19.6]])), [
    ring('keel', 'Keel ring', 'S', [-70, 0, -26.4], DOWN),
  ]),
  'jung-miner': jung('M', own('deck', 'Deck turret', 'rail-s', [[142, 0, 41.3]]), [
    ring('keel', 'Keel ring', 'S', [20, 0, -35.2], DOWN),
  ]),
  'jung-tanker': jung('L', own('bow', 'Bow turret', 'rail-s', [[184, 0, 15.4]]), [
    ring('keel', 'Keel ring', 'S', [150, 0, -27.2], DOWN),
  ]),
  'jung-tug': jung('S', [], [ring('deck', 'Deck ring', 'S', [-20, 0, 70.8])]),
  ...ofCraft(craftRows),
  jung: [...own('gun', 'Nose cannon', 'rail-xs', fighterGuns.jung), pylons([-70, 115.2, -13.3])],
  seiiki: [pylons([20, 0, -28])],
  'jung-bomber': [...own('gun', 'Wing cannon', 'rail-xs', both([[101.6, 54.4, -5.6]])), pylons([-20, 71.6, -12.8])],
  'jung-drone': [],
};

const named = (id: string) => [...capitals, ...craft].find((ship) => ship.hull === id && !ship.unit);
const known = new Map<string, Ship | undefined>();
function build(id: string): Ship | undefined {
  if ((classes as string[]).includes(id)) return classShip(id as Class);
  if (id === 'aurora') return { id, hull: id, ...frameOf('Aurora', auroraMetres, aurora, partById) };
  const ship = named(id);
  if (!ship || !(id in rows)) return;
  return { id, hull: id, ...frameOf(ship.name, ship.span, rows[id as keyof typeof rows], partById) };
}
/** Any ship of the game as the fitting rules see her. Bases carved from rock have no frame. */
export function frameFor(id: string): Ship | undefined {
  if (!known.has(id)) known.set(id, build(id));
  return known.get(id);
}
/** Every ship with a frame, by id. */
export const framed: readonly string[] = [
  'aurora',
  ...Object.keys(rows).filter((id) => !isCraftId(id) || craftPlans[id].ready),
  ...classes,
];
