import type { Vec3 } from '../../lib/astro/kepler';
import {
  advanceGrid,
  distribute,
  event,
  impact,
  integrity,
  maxCasualties,
  maxScars,
  repairRate,
  teamNames,
  type Casualty,
  type CasualtyKind,
  type Distribution,
  type Grid,
  type Incident,
  type Job,
} from '../../lib/flight/aurora/grid';
import { manifest, systems, type SystemId } from '../../lib/flight/aurora/manifest';
import { plating } from './frames';
import { citadel, decks } from './interior/layout';
import { section } from './profile';
import { shieldRun } from './shield-run';
import { locationOf } from './systems';

// Battle damage to Aurora and the parties that fight it. A hit that gets
// through the field lands on the plating at one point of the hull. It costs
// hull integrity, hurts the circuits whose compartments lie behind that
// plating, and may start a fire or open the hull. Everything here is in hull
// units in the keel frame: x forward, y to port, z up. All of it is a
// Starhood gameplay choice. See docs/AURORA-SYSTEMS.md.

// Where each circuit's compartment sits, from the deck plans.
export const sites = Object.fromEntries(
  systems.map((id): [SystemId, Vec3] => {
    const at = locationOf(id);
    if (at.level !== 'room') return [id, [citadel.x, 0, decks[0].z]];
    const room = decks[at.deck].rooms[at.room];
    return [id, [room.x, room.y, decks[at.deck].z]];
  }),
) as Record<SystemId, Vec3>;

// The hull by frames, stern to bow, as the damage control plot names it.
export const sections = [
  { name: 'Drive bank', from: -118, to: -91 },
  { name: 'Reactor hall', from: -91, to: -40 },
  { name: 'Jump core', from: -40, to: -5 },
  { name: 'Gun deck', from: -5, to: 40 },
  { name: 'Flight deck', from: 40, to: 85 },
  { name: 'Bow', from: 85, to: 118 },
] as const;
export const sectionAt = (x: number) =>
  Math.max(
    0,
    sections.findIndex((s) => x < s.to),
  );
export function whereabouts(x: number, y: number) {
  const index = x >= sections.at(-1)!.to ? sections.length - 1 : sectionAt(x);
  return sections[index].name + (y > 5 ? ', port' : y < -5 ? ', starboard' : '');
}

// Decks are close together and bulkheads are not: a blast reaches further
// along a deck than through one.
const apart = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], (a[2] - b[2]) * 0.5);
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
const fraction = (n: number) => n - Math.floor(n);

function inside(x: number, y: number, z: number) {
  if (Math.abs(x) > 117.5 || Math.abs(y) > section(x).w) return false;
  return z <= plating(x, y) && z >= plating(x, y, true);
}

// Where fire from a point outside meets the plating. The attacker's offset
// from the ship's centre is in hull units. It aims at a point of the keel
// line chosen by the roll, so bow-on fire rakes the forebody and a broadside
// lands anywhere along the waist. The normal points out of the hull.
export function hullContact(from: Vec3, roll = 0.5): { point: Vec3; normal: Vec3 } {
  const station = (clamp(roll, 0, 1) - 0.5) * 170;
  const aim: Vec3 = [station, 0, section(station).belt];
  const offset: Vec3 = [from[0] - aim[0], from[1] - aim[1], from[2] - aim[2]];
  const range = Math.hypot(...offset);
  // Dead centre has no bearing. Take it from above.
  const dir: Vec3 = range > 1e-6 ? [offset[0] / range, offset[1] / range, offset[2] / range] : [0, 0, 1];
  const at = (t: number): Vec3 => [aim[0] + dir[0] * t, aim[1] + dir[1] * t, aim[2] + dir[2] * t];
  // Step in from outside to the first point within the armor, then close
  // on the plating between that step and the one before it.
  let low = 0,
    high = 2;
  const start = clamp(range, 2, 260);
  if (inside(...at(start))) {
    // Fired from within the envelope: the nearest plating is on the way out.
    let t = start;
    while (t < 300 && inside(...at(t + 2))) t += 2;
    low = t;
    high = t + 2;
  } else
    for (let t = start; t > 0; t -= 2) {
      if (!inside(...at(t))) continue;
      low = t;
      high = t + 2;
      break;
    }
  for (let i = 0; i < 8; i++) {
    const mid = (low + high) / 2;
    if (inside(...at(mid))) low = mid;
    else high = mid;
  }
  const point = at(low);
  // The section's own outward direction, turned a little toward the shot.
  const out = outward(point);
  const normal: Vec3 = [0.3 * dir[0], out[1] + 0.3 * dir[1], out[2] + 0.3 * dir[2]];
  const length = Math.hypot(...normal) || 1;
  return { point, normal: [normal[0] / length, normal[1] / length, normal[2] / length] };
}

// The way out of the hull through the plating nearest a point on or in it.
export function outward(point: Vec3): Vec3 {
  const f = section(clamp(point[0], -117.5, 117.5));
  const height = Math.max(1, point[2] > f.belt ? f.top - f.belt : f.belt - f.bottom);
  const out: Vec3 = [0, point[1] / (f.w * f.w), (point[2] - f.belt) / (height * height)];
  const scale = Math.hypot(...out);
  return scale > 1e-9 ? [0, out[1] / scale, out[2] / scale] : [0, 0, 1];
}

export type Ordnance = 'Missile' | 'Torpedo' | 'Guns';
// How much of each the field can stop, as in the shield drill: more of a
// plasma bolt than of a warhead, and least of a heavy torpedo.
const shieldShare: Record<Ordnance, number> = { Missile: 0.56, Torpedo: 0.4, Guns: 0.78 };
// Charge the field spends to stop one point of damage.
export const shieldCost = 2.5;
// What the plating passes on to hull integrity. The rest is spent on the
// compartments behind it.
const hullShare = 0.75;

export interface Hit {
  weapon: Ordnance;
  damage: number;
  // The attacker's offset from Aurora's centre, in hull units.
  from: Vec3;
  // In [0, 1): where along the keel it lands and what it starts.
  roll: number;
}
export interface StrikeReport {
  absorbed: number;
  through: number;
  hull: number;
  shield: number;
  point: Vec3;
  normal: Vec3;
  place: string;
  fire: boolean;
  breach: boolean;
  systems: { id: SystemId; loss: number }[];
}

function addCasualty(g: Grid, kind: CasualtyKind, point: Vec3, level: number): Grid {
  // A second hit on the same frames feeds what is already there.
  const near = g.casualties.find((c) => c.kind === kind && apart([c.x, c.y, c.z], point) < 12);
  const crowded = !near && g.casualties.length >= maxCasualties;
  const worse = crowded
    ? g.casualties
        .filter((c) => c.kind === kind)
        .sort((a, b) => apart([a.x, a.y, a.z], point) - apart([b.x, b.y, b.z], point))[0]
    : near;
  if (worse)
    return {
      ...g,
      casualties: g.casualties.map((c) => (c === worse ? { ...c, level: Math.min(100, c.level + level * 0.6) } : c)),
    };
  if (crowded) return g;
  const [x, y, z] = point;
  return {
    ...g,
    serial: g.serial + 1,
    casualties: [...g.casualties, { id: g.serial + 1, kind, x, y, z, level: Math.min(100, level) }],
  };
}

// One hit on the flagship, against the circuits she has at that instant.
export function strike(g: Grid, d: Distribution, hit: Hit): { grid: Grid; report: StrikeReport } {
  const absorbed = Math.max(0, Math.min(hit.damage * shieldShare[hit.weapon], d.shield / shieldCost));
  const through = hit.damage - absorbed;
  const shield = absorbed > 0 ? Math.max(0, d.shield - absorbed * shieldCost) : g.shield;
  const { point, normal } = hullContact(hit.from, hit.roll);
  const place = whereabouts(point[0], point[1]);
  const health = { ...g.health };
  const losses: { id: SystemId; loss: number }[] = [];
  let next: Grid = { ...g, shield, health };
  if (through > 0.01) {
    health.armor = Math.max(0, integrity(g, 'armor') - through * hullShare);
    const reach = 16 + through * 0.9;
    const ranged = systems
      .filter((id) => id !== 'armor')
      .map((id) => ({ id, gap: apart(sites[id], point) }))
      .sort((a, b) => a.gap - b.gap);
    for (const { id, gap } of ranged) {
      // Something always lies behind the plating, however far inboard.
      const loss = gap < reach ? through * 1.5 * (1 - gap / reach) ** 2 : id === ranged[0].id ? through * 0.5 : 0;
      if (loss < 0.05) continue;
      health[id] = Math.max(0, integrity(g, id) - loss);
      losses.push({ id, loss });
    }
  }
  const warhead = hit.weapon !== 'Guns';
  const first = fraction(hit.roll * 7.13 + 0.31),
    second = fraction(hit.roll * 13.7 + 0.77);
  const fire = through > 0.01 && first < (warhead ? clamp(0.2 + through / 40, 0, 0.85) : through * 0.012);
  const breach = through >= 10 && second < clamp((through - 6) / 30, 0, 0.8);
  if (fire) next = addCasualty(next, 'fire', point, 22 + through * 1.5);
  if (breach) next = addCasualty(next, 'breach', point, 25 + through * 2);
  // Cannon fire pocks the plating. Only some of it leaves a mark to draw.
  if (through > 0.5 && (warhead || first < 0.25)) {
    const [x, y, z] = point;
    const scar = { id: next.serial + 1, x, y, z, size: 3.5 + 1.9 * Math.sqrt(through) };
    next = { ...next, serial: scar.id, scars: [...next.scars, scar].slice(-maxScars) };
  }
  if (warhead || fire || breach)
    next = event(
      next,
      hit.weapon +
        ' hit • ' +
        place +
        '. ' +
        (absorbed >= 0.5 ? Math.round(absorbed) + ' absorbed, ' : '') +
        (through > 0.01 ? 'hull −' + Math.max(1, Math.round(through * hullShare)) + '.' : 'field held.') +
        (fire ? ' Fire.' : '') +
        (breach ? ' Hull open.' : ''),
    );
  return {
    grid: next,
    report: {
      absorbed,
      through,
      hull: integrity(next, 'armor'),
      shield,
      point,
      normal,
      place,
      fire,
      breach,
      systems: losses,
    },
  };
}

// How far a fire of this strength reaches into the compartments about it,
// and how far the cold does from an open hull.
// The plating a point inside the hull lies behind: out from it to the skin,
// straight through the nearest plating unless a direction is given.
export function platingOver(site: Vec3, out: Vec3 = outward(site)): Vec3 {
  const at = (t: number): Vec3 => [site[0] + out[0] * t, site[1] + out[1] * t, site[2] + out[2] * t];
  let low = 0,
    high = 1;
  while (high < 120 && inside(...at(high))) high += 2;
  for (let i = 0; i < 8; i++) {
    const mid = (low + high) / 2;
    if (inside(...at(mid))) low = mid;
    else high = mid;
  }
  return at(low);
}

// A drill from the systems console. Its strikes are worked out by the grid's
// own drill table. What they leave is the same as in battle: a scar where
// the replay shows the heaviest contact land, a fire behind it, and open
// hull when the plating lost enough. A fault or a leak trips its circuit and
// no more.
export function drill(g: Grid, incident: Incident, target: SystemId = 'r1'): Grid {
  let next = impact(g, incident, target);
  if (incident === 'System fault' || incident === 'Coolant leak') return next;
  const lost = integrity(g, 'armor') - integrity(next, 'armor');
  if (lost < 1) return next;
  const { contacts } = shieldRun(distribute(g), incident);
  const worst = contacts.reduce((a, b) => (b.armor > a.armor ? b : a));
  // The replay's bearing is measured above the starboard waterline.
  const [x, y, z] = platingOver(
    [worst.x, 0, section(worst.x).belt],
    [0, -Math.cos(worst.bearing), Math.sin(worst.bearing)],
  );
  const scar = { id: next.serial + 1, x, y, z, size: 3.5 + 1.9 * Math.sqrt(lost / hullShare) };
  next = { ...next, serial: scar.id, scars: [...next.scars, scar].slice(-maxScars) };
  next = addCasualty(next, 'fire', [x, y, z], 22 + lost * 1.5);
  if (lost >= 18) next = addCasualty(next, 'breach', [x, y, z], 25 + lost * 2);
  return next;
}

export const fireReach = (level: number) => 9 + 0.16 * level;
export const breachReach = 14;
const isSystem = (job: Job): job is { system: SystemId } => 'system' in job;
const sameJob = (a: Job | null, b: Job | null) =>
  !!a && !!b && (isSystem(a) ? isSystem(b) && a.system === b.system : !isSystem(b) && a.casualty === b.casualty);
const casualtyOf = (g: Pick<Grid, 'casualties'>, job: Job) =>
  isSystem(job) ? undefined : g.casualties.find((c) => c.id === job.casualty);
const jobSite = (g: Pick<Grid, 'casualties'>, job: Job) => {
  if (isSystem(job)) return sites[job.system];
  const c = casualtyOf(g, job);
  return c && ([c.x, c.y, c.z] as Vec3);
};
export const casualtyName = (c: Casualty) =>
  (c.kind === 'fire' ? 'Fire' : 'Hull breach') + ' · ' + whereabouts(c.x, c.y);

// A party walks the length of the ship in under half a minute, a little
// faster with the deck gravity on. Its work goes quicker with support, the
// same way a repair does.
const pace = (d: Distribution) => 8 + 3 * +d.rows.gravity.online;
function partyRate(d: Distribution) {
  const up = (id: SystemId) => +d.rows[id].online;
  return 2 + 3 * up('repair') + up('gravity') + up('medical') + up('habitat');
}
// Level a party takes off a fire or a breach each second: a serious fire is
// half a minute's work with every support circuit up, and far longer without.
const fightRate = (d: Distribution) => 0.3 * partyRate(d),
  sealRate = (d: Distribution) => 0.22 * partyRate(d);
// A party in the field restores a circuit at about a third of the rated
// bench figure. Plating is the slowest work on the ship.
export const fieldRepair = (d: Distribution, id: SystemId) => repairRate(d, id) * (id === 'armor' ? 0.04 : 0.3);
// A repair inside a fire, or in a compartment open to space, goes slowly.
function hindrance(g: Pick<Grid, 'casualties'>, site: Vec3) {
  let factor = 1;
  for (const c of g.casualties) {
    const gap = apart([c.x, c.y, c.z], site);
    if (c.kind === 'fire' && c.level > 25 && gap < fireReach(c.level)) factor = Math.min(factor, 0.25);
    else if (c.kind === 'breach' && c.level > 10 && gap < breachReach) factor = Math.min(factor, 0.6);
  }
  return factor;
}

// Every job waiting, most urgent first. Fire spreads, so it comes before a
// breach, and both before any repair.
export function triage(g: Grid, d: Distribution): { job: Job; score: number; site: Vec3 }[] {
  const jobs = g.casualties.map((c) => ({
    job: { casualty: c.id } as Job,
    score: (c.kind === 'fire' ? 200 : 120) + c.level,
    site: [c.x, c.y, c.z] as Vec3,
  }));
  for (const id of systems) {
    const hp = integrity(g, id);
    if (hp >= 100) continue;
    const vital = manifest[id].priority === 0 || id === 'armor';
    // A circuit that has tripped, then the protected bus, then the worst hurt.
    jobs.push({
      job: { system: id },
      score: (d.rows[id].status === 'Offline' ? 60 : 20) + (vital ? 30 : 0) + (100 - hp) * 0.2,
      site: sites[id],
    });
  }
  return jobs.sort((a, b) => b.score - a.score);
}

function dispatch(g: Grid, d: Distribution): Grid {
  if (!g.auto || g.teams.every((t) => t.job)) return g;
  const waiting = triage(g, d);
  if (!waiting.length) return g;
  const teams = g.teams.map((t) => ({ ...t }));
  let sent = false;
  for (const team of teams) {
    if (team.job) continue;
    const open = waiting.filter((w) => !teams.some((t) => sameJob(t.job, w.job)));
    // With nothing else waiting, a second party joins the worst fire.
    const pool = open.length
      ? open
      : waiting.filter((w) => {
          const c = casualtyOf(g, w.job);
          return c?.kind === 'fire' && c.level >= 50 && teams.filter((t) => sameJob(t.job, w.job)).length < 2;
        });
    let best: (typeof waiting)[number] | undefined,
      value = -Infinity;
    for (const w of pool) {
      const worth = w.score - 0.25 * Math.abs(w.site[0] - team.x);
      if (worth > value) {
        value = worth;
        best = w;
      }
    }
    if (!best) continue;
    team.job = best.job;
    sent = true;
  }
  return sent ? { ...g, teams } : g;
}

// Shields, air and the banks, then the parties and what they are fighting.
// A grid with nothing burning, open or under repair comes back as it was.
export function advanceShip(g: Grid, d: Distribution, seconds: number, shieldPerSecond = 4): Grid {
  let next = advanceGrid(g, d, seconds, shieldPerSecond);
  if (seconds <= 0) return next;
  // New plating goes on over the old scars: a whole hull shows none.
  if (next.scars.length && integrity(next, 'armor') >= 100) next = { ...next, scars: [] };
  next = dispatch(next, d);
  if (!next.casualties.length && next.teams.every((t) => !t.job)) return next;
  const health = { ...next.health };
  let casualties = next.casualties.map((c) => ({ ...c }));
  const teams = next.teams.map((t) => ({ ...t }));
  const notes: string[] = [];
  const tended = new Set<number>();
  const hurt = (id: SystemId, loss: number) => {
    health[id] = Math.max(0, (health[id] ?? 100) - loss);
  };
  teams.forEach((team, index) => {
    const job = team.job;
    if (!job) return;
    const site = jobSite({ casualties }, job);
    if (!site || (isSystem(job) && (health[job.system] ?? 100) >= 100)) {
      team.job = null;
      return;
    }
    const gap = site[0] - team.x,
      speed = pace(d);
    const travel = Math.abs(gap) / speed;
    if (travel > seconds) {
      team.x += Math.sign(gap) * speed * seconds;
      return;
    }
    team.x = site[0];
    const left = seconds - travel;
    const name = teamNames[index];
    if (isSystem(job)) {
      const id = job.system;
      const hp = Math.min(100, (health[id] ?? 100) + left * fieldRepair(d, id) * hindrance({ casualties }, site));
      health[id] = hp;
      if (hp === 100) {
        team.job = null;
        notes.push(manifest[id].name + ' restored.');
      }
      return;
    }
    const c = casualties.find((item) => item.id === job.casualty)!;
    tended.add(c.id);
    // Working in suits beside an open hull is slower, for a fire party too.
    const slowed =
      c.kind === 'fire' &&
      casualties.some((o) => o.kind === 'breach' && o.level > 10 && apart([o.x, o.y, o.z], site) < breachReach);
    c.level -= left * (c.kind === 'fire' ? fightRate(d) : sealRate(d)) * (slowed ? 0.6 : 1);
    if (c.level <= 0) {
      team.job = null;
      notes.push(
        name + (c.kind === 'fire' ? ' has the fire out • ' : ' has sealed the hull • ') + whereabouts(c.x, c.y) + '.',
      );
    }
  });
  let oxygen = next.oxygen,
    serial = next.serial;
  // A fire that spreads adds to the list. Only those burning now are stepped.
  for (const c of casualties.slice()) {
    if (c.level <= 0) continue;
    const at: Vec3 = [c.x, c.y, c.z];
    const strength = c.level / 100;
    if (c.kind === 'breach') {
      // Air goes out through an open hull faster than the loop can make it,
      // and the compartments behind it are open to space.
      oxygen = Math.max(0, oxygen - seconds * 2.2 * strength);
      hurt('armor', seconds * 0.08 * strength);
      for (const id of systems) {
        if (id === 'armor') continue;
        const gap = apart(sites[id], at);
        if (gap < breachReach) hurt(id, seconds * 0.15 * strength * (1 - gap / breachReach));
      }
      continue;
    }
    const reach = fireReach(c.level);
    for (const id of systems) {
      if (id === 'armor') continue;
      const gap = apart(sites[id], at);
      if (gap < reach) hurt(id, seconds * 0.7 * strength * (1 - gap / reach));
    }
    hurt('armor', seconds * 0.1 * strength);
    if (tended.has(c.id)) continue;
    // A fire grows on the ship's air and dies without it. An open hull
    // beside it lets its air out.
    const vented = casualties.some((o) => o.kind === 'breach' && o.level > 20 && apart([o.x, o.y, o.z], at) < 14);
    c.level = Math.min(100, c.level + seconds * ((d.air ? 1.4 : -2.5) - (vented ? 1.5 : 0)));
    if (c.level <= 0) notes.push('Fire burned out • ' + whereabouts(c.x, c.y) + '.');
    // Left to itself it takes the next frames along the keel.
    const alone = !casualties.some((o) => o !== c && o.kind === 'fire' && Math.abs(o.x - c.x) < 26);
    if (c.level >= 85 && alone && casualties.length < maxCasualties) {
      const x = clamp(c.x + (c.x > 0 ? -18 : 18), -105, 105);
      const y = clamp(c.y, -section(x).w * 0.9, section(x).w * 0.9);
      const spread = { id: ++serial, kind: 'fire' as const, x, y, z: plating(x, y, c.z < section(x).belt), level: 30 };
      casualties.push(spread);
      c.level = 70;
      notes.push('Fire spreading • ' + whereabouts(x, y) + '.');
    }
  }
  casualties = casualties.filter((c) => c.level > 0);
  for (const team of teams)
    if (team.job && !isSystem(team.job) && !casualtyOf({ casualties }, team.job)) team.job = null;
  next = { ...next, health, casualties, teams, oxygen, serial };
  for (const note of notes) next = event(next, note);
  return next;
}

// Send one party to a job, or stand it down. A job has one party: the one
// that held it before is freed.
export function assign(g: Grid, index: number, job: Job | null): Grid {
  const teams = g.teams.map((t, i) =>
    i === index ? { ...t, job } : job && sameJob(t.job, job) ? { ...t, job: null } : t,
  );
  if (!job) return event({ ...g, teams }, teamNames[index] + ' standing by.');
  const c = casualtyOf(g, job);
  const target = isSystem(job) ? manifest[job.system].name : c ? casualtyName(c).toLowerCase() : '';
  if (!target) return g;
  return event({ ...g, teams }, teamNames[index] + ' sent to ' + target + '.');
}
export const teamOn = (g: Grid, job: Job) => g.teams.findIndex((t) => sameJob(t.job, job));
// The nearest free party, or else the nearest one that is not fighting a
// casualty, or else simply the nearest.
export function nearestTeam(g: Grid, x: number) {
  const order = g.teams
    .map((t, index) => ({ index, rank: (t.job ? (isSystem(t.job) ? 1 : 2) : 0) * 1000 + Math.abs(t.x - x) }))
    .sort((a, b) => a.rank - b.rank);
  return order[0].index;
}
// The Systems console orders a repair without naming who goes.
export function orderRepair(g: Grid, id: SystemId) {
  const held = teamOn(g, { system: id });
  return held >= 0 ? g : assign(g, nearestTeam(g, sites[id][0]), { system: id });
}

export type TeamState = 'Standing by' | 'Moving' | 'Fighting fire' | 'Sealing breach' | 'Repairing';
export interface TeamReport {
  name: string;
  x: number;
  state: TeamState;
  target?: string;
  job: Job | null;
  // Seconds until the job is done at the present rate, with the walk there.
  eta?: number;
}
export function teamReport(g: Grid, d: Distribution, index: number): TeamReport {
  const team = g.teams[index];
  const name = teamNames[index];
  const job = team.job;
  const site = job && jobSite(g, job);
  if (!job || !site) return { name, x: team.x, state: 'Standing by', job: null };
  const travel = Math.abs(site[0] - team.x) / pace(d);
  const c = casualtyOf(g, job);
  const work = isSystem(job)
    ? (100 - integrity(g, job.system)) / (fieldRepair(d, job.system) * hindrance(g, site))
    : c!.level / (c!.kind === 'fire' ? fightRate(d) : sealRate(d));
  return {
    name,
    x: team.x,
    job,
    state:
      travel > 0.05 ? 'Moving' : isSystem(job) ? 'Repairing' : c!.kind === 'fire' ? 'Fighting fire' : 'Sealing breach',
    target: isSystem(job) ? manifest[job.system].name : casualtyName(c!),
    eta: travel + work,
  };
}

// The plot's picture of each section: the worst casualty in it and the
// weakest circuit housed there.
export function sectionReport(g: Grid) {
  return sections.map((s, index) => {
    const here = g.casualties.filter((c) => sectionAt(c.x) === index);
    const housed = systems.filter((id) => id !== 'armor' && sectionAt(sites[id][0]) === index);
    return {
      ...s,
      fire: Math.max(0, ...here.filter((c) => c.kind === 'fire').map((c) => c.level)),
      breach: Math.max(0, ...here.filter((c) => c.kind === 'breach').map((c) => c.level)),
      weakest: Math.min(100, ...housed.map((id) => integrity(g, id))),
      systems: housed,
    };
  });
}
