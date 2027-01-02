import type { Vec3 } from '../astro/kepler';

// Hardpoints: the places on a hull where a part can go, and the one rule
// that says whether it fits. Plain data and functions. The save, the pages,
// the 3D hulls and the battles all read this file, so it knows nothing of
// three.js, of Solid or of the page. docs/HARDPOINTS.md is the guide.

export const sizes = ['XS', 'S', 'M', 'L', 'XL'] as const;
export type Size = (typeof sizes)[number];
/** The longest part of each size, in metres. XL has no upper end. */
export const sizeMetres: Record<Size, number> = { XS: 5, S: 15, M: 50, L: 150, XL: Infinity };
export const mounts = ['turret', 'fixed', 'bay', 'internal', 'external'] as const;
export type Mount = (typeof mounts)[number];

export type Hardpoint = {
  /** Unique on the ship and never renumbered: saves are kept by it. */
  id: string;
  name: string;
  size: Size;
  mount: Mount;
  /** Hull units: 400 to the length of the ship, bow at +200, +Y to port. */
  at: Vec3;
  /** The way the part looks, as a unit vector. */
  facing: Vec3;
  /** The way a deck or a wall faces under a turret, as a unit vector. */
  up: Vec3;
  /** Half angle in degrees that a turret covers either side of its facing. */
  arc?: number;
  /** Rows of mounts are handled together: 'Port face'. */
  group?: string;
  /** Part of the ship. It is shown and it is never taken off. */
  builtIn?: true;
  /** A weapons bay of a small craft: a room behind doors. Any module of its size goes in, and nothing else does. */
  indoors?: true;
};

/** What the bare hull offers, before any part is on her. */
export type Frame = {
  name: string;
  /** Metres. It comes from the ship tables and is never typed here. */
  length: number;
  /** Points of power and of cooling, and tonnes she can carry. */
  power: number;
  cooling: number;
  mass: number;
  hardpoints: Hardpoint[];
  /** Paint over her parts, for a ship that must not shine. It changes no number. */
  coat?: number;
};

/** What the rule needs to know of a part. The catalog adds the rest. */
export type Part = {
  id: string;
  name: string;
  size: Size;
  mounts: readonly Mount[];
  /** The shortest hull that takes it, in metres. */
  minHull?: number;
  /** Hangs on a trapeze, so it needs a weapons bay with doors. See docs/craft/weapons-bays.md. */
  indoors?: true;
  mass: number;
  /** Points used, or supplied when negative. */
  power: number;
  /** Points of heat made, or carried off when negative. */
  heat: number;
  /** Runs hot only while it fires, so it may go past the cooling for a while. */
  burst?: boolean;
};

/** Which part sits on which hardpoint, by id. An empty mount has no entry. */
export type Loadout = {
  fit: Record<string, string>;
  /** Software. It needs a part of one family aboard and no mount of its own. */
  upgrades?: string[];
};
export type Lookup = (id: string) => Part | undefined;

/** How far past her cooling a ship may go while her weapons fire. */
export const HOT = 1.5;

const rank = (size: Size) => sizes.indexOf(size);
export const smaller = (a: Size, b: Size) => rank(a) <= rank(b);
export const sizeOf = (metres: number) => sizes.find((size) => metres < sizeMetres[size])!;

const takes: Record<Mount, string> = {
  turret: 'turrets',
  fixed: 'fixed guns',
  bay: 'bay equipment',
  internal: 'machinery inside the hull',
  external: 'fittings on the outside',
};
const goes: Record<Mount, string> = {
  turret: 'is a turret',
  fixed: 'is a fixed gun',
  bay: 'goes in a bay',
  internal: 'goes inside the hull',
  external: 'goes on the outside',
};

export type Totals = {
  /** Points of power used and on offer, hull and reactors together. */
  power: number;
  supply: number;
  /** Heat that never stops, heat with every weapon firing, and what is carried off. */
  steady: number;
  heat: number;
  cooling: number;
  mass: number;
  carries: number;
};

/** Everything aboard, added up. Parts the catalog does not know count for nothing. */
export function totals(frame: Frame, loadout: Loadout, lookup: Lookup): Totals {
  const sum: Totals = {
    power: 0,
    supply: frame.power,
    steady: 0,
    heat: 0,
    cooling: frame.cooling,
    mass: 0,
    carries: frame.mass,
  };
  for (const point of frame.hardpoints) {
    const part = lookup(loadout.fit[point.id] ?? '');
    if (!part) continue;
    if (part.power < 0) sum.supply -= part.power;
    else sum.power += part.power;
    if (part.heat < 0) sum.cooling -= part.heat;
    else {
      sum.heat += part.heat;
      if (!part.burst) sum.steady += part.heat;
    }
    sum.mass += part.mass;
  }
  return sum;
}

const whole = (n: number) => Math.ceil(n).toLocaleString('en-US');
const list = (names: string[]) =>
  names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1);

/** What is over the limit, as one sentence, or '' when everything holds. */
export function overload(sum: Totals): string {
  if (sum.power > sum.supply)
    return `Needs ${whole(sum.power - sum.supply)} more power. Fit a larger reactor or remove something.`;
  const hot = Math.max(sum.steady - sum.cooling, sum.heat - sum.cooling * HOT);
  if (hot > 0) return `Too hot by ${whole(hot)}. Add a radiator or remove something.`;
  if (sum.mass > sum.carries)
    return `Too heavy by ${whole(sum.mass - sum.carries)} t. Remove something or choose a lighter part.`;
  return '';
}

/** Whether a part and a mount go together at all, before anything is added up. */
export function mates(frame: Pick<Frame, 'name' | 'length'>, point: Hardpoint, part: Part): string {
  if (point.builtIn) return 'This is part of the hull.';
  if (!part.mounts.includes(point.mount))
    return `${point.name} takes ${takes[point.mount]}. This ${goes[part.mounts[0]]}.`;
  if (part.indoors && !point.indoors) return 'This hangs on a trapeze, and needs the weapons bay of a small craft.';
  if (point.indoors && !part.indoors) return `${point.name} has doors, and takes only the modules made for it.`;
  if (!smaller(part.size, point.size))
    return `Too big: this is size ${part.size} and the mount takes up to ${point.size}.`;
  if (part.minHull && frame.length < part.minHull)
    return `Needs a ship of at least ${whole(part.minHull)} m. ${frame.name} is ${whole(frame.length)} m.`;
  return '';
}

/** Why a part cannot go on a mount, in one sentence, or '' when it can. */
export function fits(frame: Frame, loadout: Loadout, id: string, part: Part, lookup: Lookup): string {
  const point = frame.hardpoints.find((p) => p.id === id);
  if (!point) return 'This ship has no such mount.';
  const wrong = mates(frame, point, part);
  if (wrong) return wrong;
  const with_ = { ...loadout, fit: { ...loadout.fit, [id]: part.id } };
  return overload(totals(frame, with_, (key) => (key === part.id ? part : lookup(key))));
}

/** Why the part on a mount cannot come off, naming what depends on it, or ''. */
export function removable(frame: Frame, loadout: Loadout, id: string, lookup: Lookup): string {
  const point = frame.hardpoints.find((p) => p.id === id);
  if (!point) return 'This ship has no such mount.';
  if (point.builtIn) return 'This is part of the hull.';
  if (!loadout.fit[id]) return 'Nothing is fitted here.';
  const { [id]: _, ...fit } = loadout.fit;
  const after = totals(frame, { ...loadout, fit }, lookup);
  if (!overload(after)) return '';
  // Name the largest users first, until the ship would hold without them.
  const key = after.power > after.supply ? 'power' : 'heat';
  const users = frame.hardpoints
    .map((p) => ({ point: p, part: lookup(fit[p.id] ?? '') }))
    .filter((u) => u.part && !u.point.builtIn && u.part[key] > 0)
    .sort((a, b) => b.part![key] - a.part![key]);
  const named: string[] = [];
  const rest = { ...fit };
  for (const { point, part } of users) {
    if (!overload(totals(frame, { ...loadout, fit: rest }, lookup))) break;
    delete rest[point.id];
    named.push(`${part!.name} (${point.name})`);
  }
  if (!named.length) return overload(after);
  const more = named.length - 3;
  const shown = more > 0 ? [...named.slice(0, 3), `${more} more`] : named;
  return `The ship needs this for ${list(shown)}. Remove ${named.length > 1 ? 'those' : 'that'} first.`;
}

/** Every reason a loadout breaks the rule. A standard loadout has none. */
export function faults(frame: Frame, loadout: Loadout, lookup: Lookup): string[] {
  const found: string[] = [];
  const known = new Set(frame.hardpoints.map((p) => p.id));
  for (const [id, key] of Object.entries(loadout.fit)) {
    if (!known.has(id)) found.push(`${id}: no such mount`);
    else if (!lookup(key)) found.push(`${id}: no such part as ${key}`);
  }
  for (const point of frame.hardpoints) {
    const part = lookup(loadout.fit[point.id] ?? '');
    // What is built in was fitted by the yard that laid the hull down.
    if (!part || point.builtIn) continue;
    const wrong = mates(frame, point, part);
    if (wrong) found.push(`${point.id}: ${wrong}`);
  }
  const over = overload(totals(frame, loadout, lookup));
  return over ? [...found, over] : found;
}

// ── Describing a hull ───────────────────────────────────────────────────

/** A name inside a sentence. MAC and other short names in capitals stay as they are. */
const lowered = (name: string) => name.replace(/^[A-Z](?![A-Z])/, (first) => first.toLowerCase());
/** A mount, or a row of equal ones, and the part that sits there as built. */
export type MountRow = {
  id: string;
  name: string;
  size: Size;
  mount: Mount;
  at: Vec3;
  facing?: Vec3;
  up?: Vec3;
  arc?: number;
  /** The standard part. A free mount has none. */
  part?: string;
  /** How many, and the step from each to the next. */
  count?: number;
  step?: Vec3;
  /** Lay the same row again on the starboard side. */
  mirror?: boolean;
  /** The name of the row that this mount is one of, when each has a place of its own. */
  group?: string;
  builtIn?: true;
  indoors?: true;
};

const unit = (v: Vec3): Vec3 => {
  const d = Math.hypot(...v) || 1;
  return [v[0] / d, v[1] / d, v[2] / d];
};
const BOW: Vec3 = [1, 0, 0],
  CROWN: Vec3 = [0, 0, 1];

/** A hull's mounts written out one by one, with her standard loadout. */
export function layout(rows: readonly MountRow[]): { hardpoints: Hardpoint[]; standard: Loadout } {
  const hardpoints: Hardpoint[] = [];
  const standard: Loadout = { fit: {} };
  for (const row of rows) {
    const count = row.count ?? 1,
      step = row.step ?? [0, 0, 0];
    for (const side of row.mirror ? [1, -1] : [1]) {
      const flank = row.mirror ? (side > 0 ? 'port' : 'starboard') : '';
      const turn = ([x, y, z]: Vec3): Vec3 => [x, side * y, z];
      const title = flank ? `${flank === 'port' ? 'Port' : 'Starboard'} ${lowered(row.name)}` : row.name;
      for (let i = 0; i < count; i++) {
        const id = [row.id, flank, count > 1 ? i + 1 : ''].filter(Boolean).join('-');
        hardpoints.push({
          id,
          name: count > 1 ? `${title} ${i + 1}` : title,
          size: row.size,
          mount: row.mount,
          at: turn(row.at.map((v, k) => v + step[k] * i) as Vec3),
          facing: turn(unit(row.facing ?? BOW)),
          up: turn(unit(row.up ?? CROWN)),
          ...(row.mount === 'turret' ? { arc: row.arc ?? 120 } : {}),
          ...(row.group || count > 1 ? { group: row.group ?? title } : {}),
          ...(row.builtIn ? { builtIn: true as const } : {}),
          ...(row.indoors ? { indoors: true as const } : {}),
        });
        if (row.part) standard.fit[id] = row.part;
      }
    }
  }
  return { hardpoints, standard };
}

/** A ship as built uses this much of what she offers. */
export const STANDARD_USE = 0.8;
/** What a free mount is worth to the yard that leaves it: a modest part of its size. */
const reserve: Record<Size, { power: number; heat: number; mass: number }> = {
  XS: { power: 1, heat: 1, mass: 5 },
  S: { power: 5, heat: 5, mass: 60 },
  M: { power: 14, heat: 10, mass: 1200 },
  L: { power: 90, heat: 60, mass: 30000 },
  XL: { power: 420, heat: 260, mass: 350000 },
};
/** The frame of a hull. She has a fifth to spare over her standard loadout, or
 * enough to put a modest part on every free mount if that is more. */
export function frameOf(name: string, length: number, rows: readonly MountRow[], lookup: Lookup) {
  const { hardpoints, standard } = layout(rows);
  const bare: Frame = { name, length, power: 0, cooling: 0, mass: 0, hardpoints };
  const sum = totals(bare, standard, lookup);
  const free = { power: 0, heat: 0, mass: 0 };
  for (const point of hardpoints) {
    const part = lookup(standard.fit[point.id] ?? '');
    if (point.builtIn || (part && !point.indoors)) continue;
    // A bay is made for every module of its size, whichever one she carries as built.
    for (const key of ['power', 'heat', 'mass'] as const)
      free[key] += Math.max(0, reserve[point.size][key] - (part?.[key] ?? 0));
  }
  const offer = (used: number, more: number) => Math.max(used / STANDARD_USE, used + more);
  const spare = (wanted: number, supplied: number) => Math.max(2, Math.ceil(wanted - supplied));
  const frame: Frame = {
    ...bare,
    power: spare(offer(sum.power, free.power), sum.supply),
    cooling: spare(Math.max(offer(sum.steady, free.heat), offer(sum.heat, free.heat) / HOT), sum.cooling),
    mass: Math.max(10, Math.ceil(offer(sum.mass, free.mass))),
  };
  return { frame, standard };
}
