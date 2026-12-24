// Who holds which part of the system. The inner worlds are policed, so a
// captain can trade, prospect and explore there in peace. Trouble starts in
// the belt and grows with distance from the Sun. Every name and figure here
// is Starhood's own choice.
export const zoneIds = ['core', 'frontier', 'reaches', 'deep'] as const;
export type Zone = (typeof zoneIds)[number];
// The armed parties a captain can meet. The fleet under her own flag is not one.
export type Force = 'police' | 'pirate' | 'hostile';

export interface ZoneSpec {
  name: string;
  // The outer edge, in AU from the Sun.
  reach: number;
  // 0 none, 1 a raider now and then, 2 raiders at large, 3 a hostile fleet.
  threat: 0 | 1 | 2 | 3;
  // One word for the watch kept there.
  watch: string;
  note: string;
  ink: string;
  // Who may be met there. The roster of ships is tested against this.
  forces: readonly Force[];
}

export const zones: Record<Zone, ZoneSpec> = {
  core: {
    name: 'Patrolled space',
    reach: 1.9,
    threat: 0,
    watch: 'Secure',
    note: 'System police keep every lane from Mercury to Mars. No raider and no hostile warship works this far in.',
    ink: '#7dffcf',
    forces: ['police'],
  },
  frontier: {
    name: 'The frontier',
    reach: 4.5,
    threat: 1,
    watch: 'Thinly patrolled',
    note: 'The belt. No cutter keeps a beat out here. The raiders have not come this far in, but nobody would stop one.',
    ink: '#ffd277',
    forces: ['police', 'pirate'],
  },
  reaches: {
    name: 'The outer reaches',
    reach: 14,
    threat: 2,
    watch: 'Lawless',
    note: 'Jupiter and Saturn. Raiders lie up among the moons and prowl the orbits of both worlds.',
    ink: '#ff9d6c',
    forces: ['police', 'pirate'],
  },
  deep: {
    name: 'Jung-held space',
    reach: Infinity,
    threat: 3,
    watch: 'Hostile',
    note: 'Uranus and beyond. The Jung fleet stands off Neptune and keeps a picket line at Uranus.',
    ink: '#ff6f61',
    forces: ['hostile'],
  },
};

export const zoneAt = (au: number): Zone => zoneIds.find((id) => au < zones[id].reach) ?? 'deep';

// Where one zone gives way to the next: the rings a chart of the system
// draws, each named for what a captain crosses there, in the ink of the
// space she is warned about.
const edges = [
  { name: 'Patrol limit', ink: zones.core.ink },
  { name: 'Raider waters', ink: zones.reaches.ink },
  { name: 'Jung picket line', ink: zones.deep.ink },
];
export const frontiers = zoneIds.slice(0, -1).map((id, i) => ({
  au: zones[id].reach,
  inside: id,
  outside: zoneIds[i + 1],
  ...edges[i],
}));

// How one world stands, read from who is actually there and not from its zone.
export type Standing = 'secure' | 'watched' | 'contested' | 'lawless' | 'hostile' | 'unwatched';
export const standings: Record<Standing, { name: string; note: string; threat: 0 | 1 | 2 | 3 }> = {
  secure: { name: 'Secure', note: 'Police cutters on the beat', threat: 0 },
  watched: { name: 'Watched', note: 'One police cutter on the beat', threat: 0 },
  unwatched: { name: 'Unwatched', note: 'No police, and no raider seen', threat: 1 },
  contested: { name: 'Contested', note: 'Raiders about, and one cutter to answer them', threat: 2 },
  lawless: { name: 'Lawless', note: 'Raiders about and no police', threat: 2 },
  hostile: { name: 'Hostile', note: 'Jung warships hold the orbit', threat: 3 },
};

export type Muster = Partial<Record<Force, number>>;

// A world's standing as a chart writes it under her name. A quiet world says nothing.
export function standingLine(muster: Muster) {
  const state = standing(muster);
  if (state === 'hostile') return 'Jung · ' + muster.hostile + (muster.hostile === 1 ? ' hull' : ' hulls');
  if (state === 'lawless' || state === 'contested')
    return standings[state].name + ' · ' + muster.pirate + (muster.pirate === 1 ? ' raider' : ' raiders');
  return '';
}

export function standing(muster: Muster): Standing {
  if (muster.hostile) return 'hostile';
  if (muster.pirate) return muster.police ? 'contested' : 'lawless';
  if (!muster.police) return 'unwatched';
  return muster.police > 1 ? 'secure' : 'watched';
}

// What a captain is told of the space she is in: the zone by her distance from
// the Sun, and the standing of the world she lies at, if she lies at one.
export interface Watch {
  zone: Zone;
  standing?: Standing;
  // The worse of the two: what she should be ready for.
  threat: 0 | 1 | 2 | 3;
  title: string;
  detail: string;
}

export function watchAt(au: number, world?: { name: string; muster: Muster }): Watch {
  const zone = zoneAt(au);
  const spec = zones[zone];
  if (!world) return { zone, threat: spec.threat, title: spec.name, detail: spec.watch + ' · ' + spec.note };
  const state = standing(world.muster);
  const local = standings[state];
  // A policed port is safe whatever lies about it, and a port with nobody
  // there is as safe as its zone. Anything worse is at least as bad as both.
  const threat =
    state === 'secure' || state === 'watched'
      ? local.threat
      : state === 'unwatched'
        ? spec.threat
        : (Math.max(spec.threat, local.threat) as Watch['threat']);
  return {
    zone,
    standing: state,
    threat,
    title: spec.name,
    detail: world.name + ' · ' + local.name + ' · ' + local.note,
  };
}

// What a call to battle stations means, by where it is sounded. Nothing in
// patrolled space is an enemy, so there it is an exercise.
export const encounters: Record<Zone, { title: string; foe: string }> = {
  core: { title: 'Fleet exercise', foe: 'Aggressor squadron' },
  frontier: { title: 'Raid on the frontier', foe: 'Raiders' },
  reaches: { title: 'Raid in the reaches', foe: 'Raiders' },
  deep: { title: 'Jung patrol', foe: 'Jung patrol' },
};
