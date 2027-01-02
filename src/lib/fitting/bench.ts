import { partReach, silentRange } from '../flight/ranges';
import { battleOf, firepower, type Battle } from './battle';
import { loose, partById, type Component, type Effect } from './components';
import { cold, coldFor, seenAt } from './heat';
import { fits, mates, overload, removable, sizes, totals, type Frame, type Loadout, type Mount } from './hardpoints';
import { exchange, type Ship } from './locker';

// What the fitting screen shows: mounts in groups, the parts for a mount with
// the best first, and a loadout before and after. The screen only draws it.

export type MountGroup = { id: string; name: string; size: string; mount: Mount; ids: string[]; builtIn: boolean };
/** A row of equal mounts is one line, so a battleship with hundreds stays short. */
export function groupsOf(frame: Frame): MountGroup[] {
  const groups = new Map<string, MountGroup>();
  for (const point of frame.hardpoints) {
    const key = point.group ? point.id.replace(/-\d+$/, '') : point.id;
    const group = groups.get(key);
    if (group) group.ids.push(point.id);
    else
      groups.set(key, {
        id: key,
        name: point.group ?? point.name,
        size: point.size,
        mount: point.mount,
        ids: [point.id],
        builtIn: !!point.builtIn,
      });
  }
  return [...groups.values()];
}
/** What sits on a few mounts, as one short line. */
export function onMounts(loadout: Loadout, ids: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const id of ids) {
    const name = partById(loadout.fit[id] ?? '')?.name ?? '';
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  if (counts.size === 1 && counts.has('')) return 'Empty';
  return [...counts]
    .sort((a, b) => +!a[0] - +!b[0] || b[1] - a[1])
    .map(([name, n]) => (ids.length > 1 ? n + ' × ' : '') + (name || 'empty'))
    .join(', ');
}

/** The loadout with one part on the first few of these mounts, and nothing on the rest of them. */
export function putOn(loadout: Loadout, ids: readonly string[], part?: string, count = ids.length): Loadout {
  const fit = { ...loadout.fit };
  ids.forEach((id, i) => {
    if (part && i < count) fit[id] = part;
    else delete fit[id];
  });
  return { ...loadout, fit };
}

export type Offer = {
  part: Component;
  /** Why it cannot go here at all, or ''. */
  issue: string;
  /** How many of the chosen mounts can take it, with power, heat and mass counted. */
  most: number;
  /** How many are at hand for them. Endless when parts are free. */
  have: number;
  fitted: boolean;
};
/** Parts at hand for these mounts: in store, taken off in this draft, or her own. */
export function atHand(
  ship: Ship,
  now: Loadout,
  draft: Loadout,
  ids: readonly string[],
  part: string,
  store?: Record<string, number>,
) {
  if (!store) return Infinity;
  const cleared = putOn(draft, ids);
  const own = ids.filter((id) => ship.standard.fit[id] === part).length;
  return Math.max(0, (store[part] ?? 0) + (exchange(ship, now, cleared)[part] ?? 0)) + own;
}
/** Every part that can be bought or made, with those that fit these mounts first. */
export function offers(
  ship: Ship,
  now: Loadout,
  draft: Loadout,
  ids: readonly string[],
  store?: Record<string, number>,
  catalog: readonly Component[] = loose,
): Offer[] {
  const { frame } = ship;
  const point = frame.hardpoints.find((p) => p.id === ids[0]);
  if (!point) return [];
  const cleared = putOn(draft, ids);
  const list = catalog.map((part): Offer => {
    const have = atHand(ship, now, draft, ids, part.id, store);
    const fitted = ids.every((id) => draft.fit[id] === part.id);
    const wrong = mates(frame, point, part);
    if (wrong) return { part, issue: wrong, most: 0, have, fitted };
    const holds = (n: number) => overload(totals(frame, putOn(cleared, ids, part.id, n), partById));
    let low = 0,
      high = ids.length;
    while (low < high) {
      const n = Math.ceil((low + high) / 2);
      if (holds(n)) high = n - 1;
      else low = n;
    }
    return { part, issue: low ? '' : fits(frame, cleared, ids[0], part, partById), most: low, have, fitted };
  });
  const rank = (o: Offer) => (o.fitted ? 0 : o.issue ? 3 : o.have ? 1 : 2);
  return list.sort(
    (a, b) =>
      rank(a) - rank(b) ||
      sizes.indexOf(b.part.size) - sizes.indexOf(a.part.size) ||
      b.part.rating - a.part.rating ||
      a.part.name.localeCompare(b.part.name),
  );
}
/** Why these mounts cannot be cleared, or ''. */
export function clearIssue(frame: Frame, draft: Loadout, ids: readonly string[]): string {
  if (ids.length === 1) return removable(frame, draft, ids[0], partById);
  if (!ids.some((id) => draft.fit[id])) return 'Nothing is fitted here.';
  return overload(totals(frame, putOn(draft, ids), partById));
}

export type Line = {
  id: string;
  label: string;
  before: string;
  after: string;
  /** The change with a sign and a word, or '' when nothing changed. */
  change: string;
  better?: boolean;
  /** Share of the limit that is used, where there is one. */
  used?: number;
  /** Fields one behind the other. Each has a bar of its own. */
  layers?: number;
};
const round = (n: number) => (Math.abs(n) >= 100 ? Math.round(n) : Math.round(n * 10) / 10);
const text = (n: number) => round(n).toLocaleString('en-US');
/** Power, cooling, mass and what the ship is worth in a fight, before and after. */
export function compare(ship: Ship, before: Loadout, after: Loadout): Line[] {
  const [a, b] = [before, after].map((loadout) => {
    const battle = battleOf(ship, loadout);
    return { sum: totals(ship.frame, loadout, partById), battle, guns: firepower(battle) };
  });
  const line = (
    id: string,
    label: string,
    [from, to]: [number, number],
    show: (n: number, sum: typeof a) => string,
    words: [more: string, less: string],
    good: 1 | -1 | 0 = 1,
    used?: number,
  ): Line => {
    const change = round(to - from);
    return {
      id,
      label,
      before: show(from, a),
      after: show(to, b),
      change: change ? (change > 0 ? '+' : '−') + text(Math.abs(change)) + ' ' + words[change > 0 ? 0 : 1] : '',
      ...(change && good ? { better: change * good > 0 } : {}),
      ...(used === undefined ? {} : { used }),
    };
  };
  const free = (sum: typeof a.sum) => sum.supply - sum.power;
  const hot = (sum: typeof a.sum) => sum.cooling - sum.steady;
  const lines = [
    line(
      'power',
      'Power',
      [free(a.sum), free(b.sum)],
      (_, x) => `${text(x.sum.power)} of ${text(x.sum.supply)}`,
      ['to spare', 'to spare'],
      0,
      b.sum.power / b.sum.supply,
    ),
    line(
      'cooling',
      'Cooling',
      [hot(a.sum), hot(b.sum)],
      (_, x) => `${text(x.sum.steady)} of ${text(x.sum.cooling)}`,
      ['to spare', 'to spare'],
      0,
      b.sum.steady / b.sum.cooling,
    ),
    line(
      'mass',
      'Mass',
      [a.sum.mass, b.sum.mass],
      (n, x) => `${text(n)} of ${text(x.sum.carries)} t`,
      ['t heavier', 't lighter'],
      0,
      b.sum.mass / b.sum.carries,
    ),
    line('guns', 'Firepower', [a.guns, b.guns], (n) => text(n) + ' a minute', ['stronger', 'weaker']),
    line('missiles', 'Missiles', [a.battle.missiles, b.battle.missiles], text, ['more', 'fewer']),
    {
      ...line(
        'shield',
        'Shield',
        [a.battle.shield.strength, b.battle.shield.strength],
        (n, x) => text(n) + (x.battle.shield.layers ? ` in ${x.battle.shield.layers} layers` : ''),
        ['stronger', 'weaker'],
      ),
      ...(b.battle.shield.layers ? { layers: b.battle.shield.layers } : {}),
    },
    line('armor', 'Armor', [a.battle.cut * 100, b.battle.cut * 100], (n) => text(n) + '% stopped', [
      'points stronger',
      'points weaker',
    ]),
    line('defense', 'Point defense', [a.battle.stops, b.battle.stops], (n) => text(n) + ' at once', ['more', 'fewer']),
    line('pull', 'Thrust', [a.battle.pull * 100, b.battle.pull * 100], (n) => text(n) + '%', [
      'points quicker',
      'points slower',
    ]),
    line('sensors', 'Sensors', [a.battle.sensors * 100, b.battle.sensors * 100], (n) => '+' + text(n) + '% reach', [
      'points farther',
      'points shorter',
    ]),
    line('tiles', 'Reactive tiles', [tilesOf(a.battle), tilesOf(b.battle)], text, ['more', 'fewer']),
    line(
      'seen',
      'Seen cold from',
      [seen(ship, a.battle), seen(ship, b.battle)],
      (n) => text(n) + ' km',
      ['km farther', 'km closer'],
      -1,
    ),
    line(
      'cold',
      'Fires unseen for',
      [unseen(a.battle), unseen(b.battle)],
      (n) => (n >= LONG ? 'as long as she likes' : text(n) + ' s'),
      ['s longer', 's shorter'],
    ),
  ];
  // A line that is empty before and after says nothing.
  const always = new Set(['power', 'cooling', 'mass', 'guns', 'pull']);
  return lines.filter((l, i) => always.has(l.id) || l.change || [a, b].some((x) => valueOf(x.battle, i) > 0));
}
const valueOf = (b: ReturnType<typeof battleOf>, i: number) =>
  [1, 1, 1, 1, b.missiles, b.shield.strength, b.cut, b.stops, 1, b.sensors, tilesOf(b), +!!b.heat, +!!b.heat][i];
const tilesOf = (b: Battle) => b.tiles?.count ?? 0;
const seen = (ship: Ship, b: Battle) => (b.heat ? seenAt(b.heat, cold) : silentRange(ship.frame.length));
// An hour without a rest is as good as for ever.
const LONG = 3600;
const unseen = (b: Battle) => Math.min(LONG, coldFor(b));

/** Armor against every hit, and tiles against missiles. */
const armorOf = (e: Extract<Effect, { kind: 'armor' }>) => [
  ...(e.cut ? ['stops ' + text(e.cut * 100) + '% of a hit'] : []),
  ...(e.tiles ? [`${e.tiles} tiles take ${text((e.missiles ?? 0) * 100)}% of a missile`] : []),
  ...(e.heals ? [text(e.heals * 100) + '% of the hull grows back in a day'] : []),
];
/** What the quieter kinds of part do: one figure each. */
function more(e: Effect): string[] {
  switch (e.kind) {
    case 'cloak':
      return ['hides a hull up to ' + text(e.covers) + ' m'];
    case 'store':
      return ['holds ' + text(e.holds) + ' heat'];
    case 'capacitor':
      return ['shield back in ' + e.reboot + ' s'];
    case 'mind':
      return ['+' + text(e.aim * 100) + '% aim'];
    case 'burner':
      return [e.times + ' × thrust for ' + e.seconds + ' s'];
    case 'jam':
      return ['cuts links within ' + text(partReach[e.reach]) + ' km'];
    case 'scan':
      return ['finds what is cold within ' + text(partReach[e.reach]) + ' km'];
    case 'hack':
      return ['enemies aim ' + text(e.aim * 100) + '% worse'];
    case 'probes':
      return [e.count + ' probes'];
    case 'workshop':
      return ['makes parts up to size ' + e.makes];
    case 'care':
      return [e.beds + ' beds'];
    case 'garden':
      return ['feeds ' + e.feeds];
    case 'decoy':
      return [
        'fools ' + e.packs + (e.packs === 1 ? ' missile' : ' missiles'),
        ...(e.jams ? [text(e.jams * 100) + '% of seekers lose her'] : []),
      ];
    case 'field':
      return ['keeps the air in'];
    default:
      return [];
  }
}
/** One part in a few plain figures, for its line in a list. */
export function figuresOf(part: Component): string[] {
  const e = part.effect;
  const does =
    e.kind === 'gun'
      ? [text((e.damage * 60) / e.cycle) + ' damage a minute']
      : e.kind === 'defense'
        ? ['stops ' + e.stops + ' at once']
        : e.kind === 'launcher'
          ? [
              e.holds + (e.holds === 1 ? ' round' : ' rounds'),
              ...(e.tubes > 1 ? [e.tubes + ' at a time'] : []),
              ...(e.seen ? [text((1 - e.seen) * 100) + '% harder to stop'] : []),
            ]
          : e.kind === 'magazine'
            ? ['+' + e.missiles + ' rounds']
            : e.kind === 'shield'
              ? ['shield ' + text(e.strength) + (e.layers ? ` in ${e.layers} layers` : '')]
              : e.kind === 'armor'
                ? armorOf(e)
                : e.kind === 'thrust'
                  ? [
                      '+' + e.gain * 100 + '% thrust',
                      ...(e.plume ? ['drive seen at ' + text(e.plume * 100) + '% of the range'] : []),
                    ]
                  : e.kind === 'sensor'
                    ? ['+' + e.gain * 100 + '% sensor reach', ...(e.aim ? ['+' + text(e.aim * 100) + '% aim'] : [])]
                    : e.kind === 'hold'
                      ? ['room for ' + e.count + ' ' + (e.takes === 'ship' && e.count > 1 ? 'ships' : e.takes)]
                      : more(e);
  const uses = [
    part.power < 0 ? 'gives ' + text(-part.power) + ' power' : part.power ? text(part.power) + ' power' : '',
    part.heat < 0 ? 'cools ' + text(-part.heat) : part.heat ? text(part.heat) + ' heat' : '',
  ];
  return [...does, ...uses.filter(Boolean)];
}
