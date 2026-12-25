import * as v from 'valibot';
import { banks, engines, mains, manifest, requires, systems, type SystemId } from './manifest';

export const presets = ['Cruise', 'Battle', 'Jump prep', 'Emergency'] as const;
export type Preset = (typeof presets)[number];
const pct = v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(100));
const system = v.picklist(systems);
export const wingTypes = ['eagle', 'corinari', 'takaran'] as const;
export type Wing = (typeof wingTypes)[number];
// Positions are hull units in the keel frame: x forward from the stern at
// -118 to the bow at 118, y to port and z up. See engine/aurora/damage.ts.
const place = v.pipe(v.number(), v.finite(), v.minValue(-160), v.maxValue(160));
const serial = v.pipe(v.number(), v.integer(), v.minValue(0));
export const casualtyKinds = ['fire', 'breach'] as const;
export type CasualtyKind = (typeof casualtyKinds)[number];
const casualty = v.object({ id: serial, kind: v.picklist(casualtyKinds), x: place, y: place, z: place, level: pct });
export type Casualty = v.InferOutput<typeof casualty>;
const job = v.union([v.object({ system }), v.object({ casualty: serial })]);
export type Job = v.InferOutput<typeof job>;
const team = v.object({ job: v.nullable(job), x: place });
export type Team = v.InferOutput<typeof team>;
// A burn left in the plating by a hit. The hull shader draws the newest twelve.
const scar = v.object({
  id: serial,
  x: place,
  y: place,
  z: place,
  size: v.pipe(v.number(), v.finite(), v.minValue(0)),
});
export type Scar = v.InferOutput<typeof scar>;
export const teamNames = ['Alpha', 'Bravo', 'Charlie'] as const;
// The parties muster at Damage control on A deck, over the drive bank.
export const teamPost = -95.5;
export const maxCasualties = 8,
  maxScars = 12;
const mustered = (): Team[] => teamNames.map(() => ({ job: null, x: teamPost }));
export const gridSchema = v.pipe(
  v.object({
    wing: v.optional(v.picklist(wingTypes), 'eagle'),
    health: v.record(system, pct),
    off: v.array(system),
    priority: v.nullable(system),
    // Saves from before the three parties named one system under repair.
    repair: v.optional(v.nullable(system)),
    charging: v.boolean(),
    port: pct,
    starboard: pct,
    shield: pct,
    oxygen: pct,
    log: v.pipe(v.array(v.pipe(v.string(), v.maxLength(240))), v.maxLength(6)),
    casualties: v.optional(v.pipe(v.array(casualty), v.maxLength(maxCasualties)), []),
    teams: v.optional(v.pipe(v.array(team), v.length(teamNames.length)), mustered),
    scars: v.optional(v.pipe(v.array(scar), v.maxLength(maxScars)), []),
    auto: v.optional(v.boolean(), true),
    serial: v.optional(serial, 0),
  }),
  v.transform(({ repair, ...grid }) => {
    if (repair && grid.teams.every((t) => !t.job))
      grid.teams = grid.teams.map((t, i) => (i ? t : { ...t, job: { system: repair } }));
    return grid;
  }),
);
export type Grid = v.InferOutput<typeof gridSchema>;
export function initialGrid(): Grid {
  return {
    wing: 'eagle',
    health: {},
    off: ['fusionP', 'fusionS'],
    priority: null,
    charging: false,
    port: 40,
    starboard: 40,
    shield: 100,
    oxygen: 100,
    log: [],
    casualties: [],
    teams: mustered(),
    scars: [],
    // The damage control officer sends idle parties to the worst casualty.
    auto: true,
    serial: 0,
  };
}
export function event(state: Grid, entry: string): Grid {
  return { ...state, log: [entry, ...state.log].slice(0, 6) };
}
export function configure(g: Grid, preset: Preset): Grid {
  const off = systems.filter((id) => {
    const item = manifest[id];
    if (preset === 'Emergency') return item.priority > 0 || mains.some((key) => key === id);
    if (preset === 'Battle') return item.group === 'Jump' || ['lab', 'garden', 'cargo'].includes(id);
    if (preset === 'Jump prep')
      return (
        item.group === 'Weapons' ||
        (item.group === 'Defense' && id !== 'armor') ||
        ['lab', 'garden', 'cargo', 'fab'].includes(id)
      );
    return id === 'fusionP' || id === 'fusionS';
  });
  return event(
    { ...g, off, shield: off.includes('shield') ? 0 : g.shield, priority: null, charging: preset === 'Jump prep' },
    preset + ' configuration applied.',
  );
}
export type Load = { burn?: number; eagles?: boolean; petrels?: boolean; weapon?: SystemId };
export const surge = { eagles: 24, petrels: 16, rails: 56, plasma: 62, pd: 27, tubes: 19, missiles: 16 };
type Status = 'Online' | 'Degraded' | 'Isolated' | 'Offline' | 'Shed' | 'Blocked';
export type Reading = {
  id: SystemId;
  health: number;
  status: Status;
  online: boolean;
  need: number;
  power: number;
  reason: string;
  charger?: SystemId;
};
export const integrity = (g: Grid, id: SystemId) => g.health[id] ?? 100;
const available = (g: Grid, id: SystemId) => !g.off.includes(id) && integrity(g, id) >= 25;
function need(g: Grid, id: SystemId, load: Load) {
  let draw = manifest[id].rating;
  if (engines.some((e) => e === id)) draw += Math.ceil(12 * (load.burn ?? 0));
  if (id === 'dampers') draw += Math.ceil(3 * (load.burn ?? 0));
  if (id === 'shield' && g.shield < integrity(g, id)) draw += 14;
  if ((id === 'eagles' && load.eagles) || (id === 'petrels' && load.petrels) || id === load.weapon)
    draw += surge[id as keyof typeof surge] ?? 0;
  if (id === 'repair' && g.teams.some((t) => t.job)) draw += 5;
  return Math.max(0, draw);
}
const generators = systems.filter((id) => manifest[id].rating < 0);
const consumers = systems
  .filter((id) => manifest[id].rating > 0)
  .sort((a, b) => manifest[a].priority - manifest[b].priority);
export function distribute(g: Grid, load: Load = {}) {
  const rows = {} as Record<SystemId, Reading>;
  let capacity = 0,
    used = 0,
    requested = 0;
  const cooled = available(g, 'cooling');
  for (const id of systems) {
    const hp = integrity(g, id);
    const disabled = g.off.includes(id);
    const status: Status = hp < 25 ? 'Offline' : disabled ? 'Isolated' : hp < 100 ? 'Degraded' : 'Online';
    rows[id] = {
      id,
      health: hp,
      status,
      online: available(g, id),
      need: need(g, id, load),
      power: 0,
      reason: hp < 25 ? 'Below 25% • repair required' : disabled ? 'Breaker open' : '',
    };
  }
  for (const id of generators) {
    const r = rows[id];
    if (r.online) {
      r.power = Math.floor(
        ((-manifest[id].rating * r.health) / 100) * (mains.some((k) => k === id) && !cooled ? 0.5 : 1),
      );
      if (!cooled && mains.some((k) => k === id)) r.reason = 'Heat rejection lost • 50% output';
      capacity += r.power;
    }
  }
  // Resolve each prerequisite before its consumer. The protected bus
  // always runs first, even if a tactical load has been promoted.
  const seen = new Set<SystemId>();
  function allocate(id: SystemId) {
    const row = rows[id];
    if (seen.has(id) || !row.online) return;
    seen.add(id);
    for (const dep of requires[id] ?? []) {
      allocate(dep);
      if (!rows[dep].online) {
        row.online = false;
        row.status = 'Blocked';
        row.reason = 'Requires ' + manifest[dep].name;
        return;
      }
    }
    requested += row.need;
    if (used + row.need > capacity) {
      row.online = false;
      row.status = 'Shed';
      row.reason = 'Needs ' + (used + row.need - capacity) + ' more PU';
      return;
    }
    used += row.need;
    row.power = row.need;
  }
  for (const id of consumers) if (manifest[id].priority === 0) allocate(id);
  if (g.priority && manifest[g.priority].rating > 0) allocate(g.priority);
  for (const id of consumers) allocate(id);
  // Charger draws come last. Do not steal a drive's power or let a
  // single antimatter plant charge both half-fields at the same time.
  const chargers = mains.filter((id) => rows[id].power >= 65);
  if (g.charging)
    for (const id of banks) {
      const row = rows[id];
      if (!row.online || g[id] >= 100) continue;
      row.need += 65;
      requested += 65;
      if (!chargers.length) row.reason = 'Needs a free 65 PU antimatter feed';
      else if (used + 65 > capacity) row.reason = 'Charging held • need ' + (used + 65 - capacity) + ' more PU';
      else {
        row.charger = chargers.shift();
        row.power += 65;
        used += 65;
      }
    }
  const faults = systems.filter(
    (id) =>
      rows[id].health < 100 || ['Shed', 'Blocked'].includes(rows[id].status) || (!!rows[id].reason && rows[id].online),
  );
  const air = rows.air.online || (rows.oxygen.online && g.oxygen > 0);
  const driveLimit = Math.min(...engines.map((id) => (rows[id].online ? (3 * rows[id].health) / 100 : 0)));
  return {
    wing: g.wing,
    rows,
    capacity,
    used,
    requested,
    spare: capacity - used,
    faults,
    air,
    driveLimit,
    shield: rows.shield.online ? Math.min(rows.shield.health, g.shield) : 0,
  };
}
export type Distribution = ReturnType<typeof distribute>;
export type Hold = { id: SystemId; reason: string };
export function check(d: Distribution, ids: readonly SystemId[]): Hold | undefined {
  for (const id of ids) {
    const r = d.rows[id];
    if (!r.online) return { id, reason: manifest[id].name + ' • ' + r.reason };
  }
}
export function departureHold(g: Grid, burn: number): Hold | undefined {
  const d = distribute(g, { burn });
  const hold = check(d, [
    'cooling',
    'bus',
    'computer',
    'bridge',
    'sensors',
    'nav',
    'comms',
    'dock',
    'attitude',
    'dampers',
    'feed',
    ...engines,
    'air',
    'armor',
  ]);
  if (hold) return hold;
  if (d.rows.armor.health < 50) return { id: 'armor', reason: 'Repair the pressure hull to at least 50%.' };
  if (burn > d.driveLimit) {
    const id = engines.find((key) => (d.rows[key].health * 3) / 100 < burn)!;
    return {
      id,
      reason:
        'Thrust limited to ' +
        d.driveLimit.toFixed(2) +
        ' G. Repair ' +
        manifest[id].name +
        ' or select a lower drive setting.',
    };
  }
}
// Bench test in a virtual corridor, measured in km. Translate along the
// existing velocity vector. A clear endpoint alone is insufficient.
export const jumpProfiles = {
  'Short hop': { cost: 20, range: 25000, lateral: 0 },
  'Long jump': { cost: 80, range: 100000, lateral: 12000 },
  'Blocked path': { cost: 80, range: 100000, lateral: 0 },
};
export type JumpProfile = keyof typeof jumpProfiles;
export function projectJump(profile: JumpProfile, speed: number, heading: number) {
  const { range, lateral, cost } = jumpProfiles[profile];
  const forward = 60000;
  const nearest = Math.max(0, Math.min(range, forward));
  const blocked = Math.hypot(forward - nearest, lateral) <= 6371 + 0.74;
  return { blocked, cost, range, dx: Math.cos(heading) * range, dy: Math.sin(heading) * range, speed, heading };
}
export function jumpHold(g: Grid, d: Distribution, profile: JumpProfile = 'Long jump'): Hold | undefined {
  const hold = check(d, ['nav', 'port', 'starboard', 'fieldP', 'fieldS', 'array']);
  if (hold) return hold;
  const { blocked, cost } = projectJump(profile, 0, 0);
  if (blocked) return { id: 'nav', reason: 'Solid body at 60,000 km. Shorten the jump or change the approach.' };
  if (Math.min(g.port, g.starboard) < cost)
    return {
      id: g.port <= g.starboard ? 'port' : 'starboard',
      reason: 'Charge both banks to ' + cost + '% for a test.',
    };
}
export function testJump(g: Grid, profile: JumpProfile = 'Long jump', speed = 0, heading = 0) {
  if (jumpHold(g, distribute(g), profile)) return g;
  const shot = projectJump(profile, speed, heading);
  const degrees = Math.round(((shot.heading * 180) / Math.PI + 360) % 360) % 360;
  return event(
    { ...g, port: g.port - shot.cost, starboard: g.starboard - shot.cost },
    'Test passed • ' +
      shot.range.toLocaleString('en-US') +
      ' km at ' +
      degrees +
      '°. Exit speed unchanged at ' +
      shot.speed.toFixed(2) +
      ' km/s.',
  );
}
export function repairRate(d: Distribution, id: SystemId) {
  const up = (key: SystemId) => +d.rows[key].online;
  return (
    2 +
    3 * up('repair') +
    2 * up('fab') +
    up('gravity') +
    up('medical') +
    up('habitat') +
    (['sensors', 'computer'].includes(id) ? 2 * up('lab') : 0)
  );
}
// Equipment operates on the visible watch clock, independent of the
// accelerated orbital clock. A scrub or preview never rewinds the plant.
// The parties, fires and breaches advance in engine/aurora/damage.ts.
export function advanceGrid(g: Grid, d: Distribution, seconds: number, shieldPerSecond = 4): Grid {
  if (seconds <= 0) return g;
  const r = d.rows;
  const shield = r.shield.online ? Math.min(r.shield.health, g.shield + seconds * shieldPerSecond) : 0;
  const oxygen = r.air.online
    ? r.oxygen.online
      ? Math.min(100, g.oxygen + seconds * (r.garden.online ? 4 : 2))
      : g.oxygen
    : Math.max(0, g.oxygen - seconds);
  const fill = (id: (typeof banks)[number]) =>
    Math.min(100, g[id] + (r[id].charger ? (seconds * 5 * r[id].health) / 100 : 0));
  const port = fill('port'),
    starboard = fill('starboard');
  const charged = g.charging && port === 100 && starboard === 100;
  if (!charged && shield === g.shield && oxygen === g.oxygen && port === g.port && starboard === g.starboard) return g;
  let next = { ...g, shield, oxygen, port, starboard };
  if (charged) next = event({ ...next, charging: false }, 'Both jump banks fully charged.');
  return next;
}
export const strikes = ['Plasma hit', 'Missile salvo', 'Rail strike'] as const;
export type Strike = (typeof strikes)[number];
export const incidents = [...strikes, 'Coolant leak', 'System fault'] as const;

export function switchShield(g: Grid, up: boolean): Grid {
  if (up === !g.off.includes('shield')) return g;
  const off: SystemId[] = up ? g.off.filter((id) => id !== 'shield') : [...g.off, 'shield'];
  return event(
    { ...g, off, shield: 0 },
    up ? 'Shield generator connected.' : 'Shield generator isolated. Field discharged.',
  );
}

// Both the non-destructive range and the saved damage drill resolve the
// same incoming energy against the actual circuits available at launch.
export function resolveStrike(d: Distribution, kind: Strike, bypass = false) {
  const missile = kind === 'Missile salvo';
  const pd = missile && d.rows.pd.online ? 18 : 0;
  const ecm = missile && d.rows.ecm.online ? 12 : 0;
  const energy = missile ? 117 : kind === 'Plasma hit' ? 104 : 91;
  const direct = energy - pd - ecm;
  const field = bypass ? 0 : d.shield;
  const limit = Math.floor(direct * (missile ? 0.56 : kind === 'Plasma hit' ? 0.78 : 0.4));
  const absorbed = Math.min(field, limit);
  const damage = direct - absorbed;
  const system = missile ? 'd4' : kind === 'Plasma hit' ? 'sensors' : 'rails';
  const armor = Math.min(d.rows.armor.health, Math.ceil(damage * 0.5));
  return { pd, ecm, energy, limit, absorbed, damage, field, armor, system } as const;
}
export type Incident = (typeof incidents)[number];
export function impact(g: Grid, incident: Incident, target: SystemId = 'r1') {
  if (incident === 'System fault') {
    const health = { ...g.health, [target]: Math.max(0, integrity(g, target) - 80) };
    return event(
      { ...g, health },
      manifest[target].name + ' fault • local trip at ' + Math.floor(health[target]!) + '% health.',
    );
  }
  const d = distribute(g);
  const leak = incident === 'Coolant leak';
  const hit = leak ? undefined : resolveStrike(d, incident);
  const absorbed = hit?.absorbed ?? 0,
    damage = hit?.damage ?? 80;
  const blocked = hit ? hit.pd + hit.ecm : 0;
  const id: SystemId = hit?.system ?? 'cooling';
  const health = { ...g.health, [id]: Math.max(0, integrity(g, id) - damage) };
  if (hit) health.armor = integrity(g, 'armor') - hit.armor;
  else health.r3 = Math.max(0, integrity(g, 'r3') - 40);
  return event(
    { ...g, health, shield: d.shield - absorbed },
    incident +
      ' • ' +
      (leak ? 'Antimatter 3 damaged. ' : blocked + ' intercepted, ' + absorbed + ' absorbed. ') +
      manifest[id].name +
      ' −' +
      damage +
      ' HP.',
  );
}
