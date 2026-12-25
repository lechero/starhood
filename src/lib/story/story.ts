import * as v from 'valibot';
import { random } from '../world/random';
import { materials, recipeIds, refits, type Material, type RecipeId } from '../flight/ship-industry';
import {
  BOUNTY,
  chapterIds,
  chapters,
  claimIds,
  claims,
  CLUE_RAID,
  DRONES_WANTED,
  droneSeconds,
  feedstock,
  FIRST_RAID,
  forceIds,
  GUARD_SAVES,
  HAUL_KG,
  HOUR,
  incursion,
  LOADING,
  PICKET_SAVES,
  PLUNDER,
  RAID_EVERY,
  RAID_EVERY_LATE,
  RAID_WINDOW,
  raidForce,
  raidStrengths,
  RECOVERY_PER_HOUR,
  RETAINER_CREDITS,
  RETAINER_EVERY,
  RETAINER_KG,
  squadron,
  STORES,
  STORES_PER_CLAIM,
  storyTitle,
  zoneIds,
  zones,
  type ChapterId,
  type ClaimId,
  type ForceId,
  type Raider,
  type RaidStrength,
  type ZoneId,
} from './script';

// The story is a layer over the flight. It reads plain facts about Aurora,
// keeps its own small state, and asks for a few things in return: credits,
// ore, a slower clock. It never moves the ship and never fights the battle.

// ── State ───────────────────────────────────────────────────────────────
const seconds = v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(1e11));
const count = (max: number) => v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(max));
const claimId = v.picklist(claimIds);
const forceId = v.picklist(forceIds);
const zoneId = v.picklist(zoneIds);
const distinct = <T>(list: readonly T[]) => new Set(list).size === list.length;
const claimState = v.object({
  condition: count(100),
  supplied: v.boolean(),
  // The retainer is paid up to here, and the damage mended up to here.
  paid: seconds,
  mended: seconds,
});
const raid = v.object({
  strength: v.picklist(raidStrengths),
  // Which raid of the story this is. It names the ships.
  count: count(9999),
  claim: claimId,
  called: seconds,
  until: seconds,
  engaged: v.optional(v.boolean()),
});
const tones = ['info', 'good', 'warn', 'alarm'] as const;
const state = v.object({
  version: v.literal(1),
  // Decides where the incursion lies. Taken from the flight it began on.
  seed: v.pipe(v.number(), v.finite()),
  began: seconds,
  chapter: v.picklist(chapterIds),
  entered: seconds,
  briefed: v.boolean(),
  done: v.pipe(v.array(v.pipe(v.string(), v.maxLength(16))), v.maxLength(32)),
  force: v.pipe(v.array(forceId), v.maxLength(forceIds.length), v.check(distinct)),
  // The ship left to stand over the claims.
  guard: v.optional(forceId),
  stores: count(STORES),
  loading: v.optional(seconds),
  loaded: v.boolean(),
  claims: v.object({ ahuna: claimState, occator: claimState, ernutet: claimState }),
  raid: v.optional(raid),
  nextRaid: v.optional(seconds),
  raids: v.object({ met: count(9999), won: count(9999), lost: count(9999) }),
  // What the wreck or the sensor logs of the Hollow Crown raid gave up.
  clue: v.optional(v.picklist(['taken', 'seen'])),
  // Counters of the flight as the story found them, so only what is done
  // since counts.
  marks: v.object({
    landed: count(1e9),
    haul: count(1e9),
    built: v.record(v.picklist(recipeIds), count(1e6)),
  }),
  probes: v.pipe(v.array(v.object({ zone: zoneId, launched: seconds, arrive: seconds })), v.maxLength(zoneIds.length)),
  searched: v.pipe(v.array(zoneId), v.check(distinct)),
  ruled: v.pipe(v.array(zoneId), v.check(distinct)),
  launched: count(9999),
  found: v.optional(v.object({ zone: zoneId, at: seconds })),
  serial: count(1e9),
  log: v.pipe(
    v.array(
      v.object({ n: count(1e9), at: seconds, text: v.pipe(v.string(), v.maxLength(240)), tone: v.picklist(tones) }),
    ),
    v.maxLength(30),
  ),
});
export const storySchema = v.pipe(
  state,
  v.check((s) => !s.guard || s.force.includes(s.guard)),
  v.check((s) => !s.found || s.chapter === 'contact'),
);
export type Story = v.InferOutput<typeof state>;
export type Tone = (typeof tones)[number];

/** What the story reads of the flight. The session fills it in. */
export interface StoryFacts {
  epoch: number;
  // The voyage clock, in seconds.
  now: number;
  // The world she circles, and whether she lies at a berth there.
  world?: string;
  berthed: boolean;
  // Her rig or one of her craft is working Ceres.
  gathering: boolean;
  // Ore her own craft and rig have brought aboard, and jobs her bays have
  // finished, over the whole flight.
  landed: number;
  built: Partial<Record<RecipeId, number>>;
  // Nothing more of the kind can be ordered, so the story does not ask for it.
  capped: { weapons: boolean; refit: boolean; craft: boolean };
  pickets: number;
  drones: number;
  // From Aurora to each search zone, in km.
  ranges: Record<ZoneId, number>;
  // Where things lie round the Sun, for the search chart.
  chart?: StoryChart;
  // A battle is being fought. No deadline falls during one.
  fighting: boolean;
}

// A place round the Sun: how far out, in AU, and its heliocentric longitude in radians.
export type Fix = { au: number; bearing: number };
export interface StoryChart {
  aurora: Fix;
  worlds: { id: string; name: string; au: number; bearing: number }[];
  zones: Record<ZoneId, Fix>;
}

/** What the story asks of the flight in return. */
export type StoryEffect =
  | { kind: 'credits'; amount: number; text: string }
  | { kind: 'stock'; material: Material; kg: number }
  // A warning has come in: the clock should not run away with it.
  | { kind: 'slow' }
  // A recon drone has left the rack.
  | { kind: 'drone' };
export interface Turn {
  story: Story;
  effects: StoryEffect[];
}

export type StoryAction =
  | { kind: 'brief' }
  | { kind: 'load' }
  | { kind: 'muster' }
  | { kind: 'supply'; claim: ClaimId }
  | { kind: 'guard'; ship?: ForceId }
  | { kind: 'launch'; zone: ZoneId }
  | { kind: 'engage' }
  | { kind: 'disengage' }
  | { kind: 'battle'; result: 'won' | 'lost' };

// A place in the game an objective points at. The deck opens it.
export type Go = 'moon' | 'ceres' | 'resources' | 'fabricate' | 'battle';

const claimOf = (id: ClaimId) => claims.find((claim) => claim.id === id)!;
const zoneOf = (id: ZoneId) => zones.find((zone) => zone.id === id)!;
const shipOf = (id: ForceId) => squadron.find((ship) => ship.id === id)!;
const list = (names: string[]) =>
  names.length < 2 ? (names[0] ?? '') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1);
const hours = (s: number) => Math.max(1, Math.round(s / HOUR));

function say(s: Story, at: number, text: string, tone: Tone = 'info'): Story {
  const serial = s.serial + 1;
  return { ...s, serial, log: [{ n: serial, at, text, tone }, ...s.log].slice(0, 30) };
}

/** Where the incursion lies on this flight. */
export const hiding = (s: Pick<Story, 'seed'>): ZoneId =>
  zoneIds[Math.floor(random('story/' + Math.floor(s.seed))() * zoneIds.length)];
// The order clues rule ground out in, the same for the whole flight.
function clueOrder(s: Story) {
  const roll = random('story-clues/' + Math.floor(s.seed));
  return zoneIds
    .map((id) => [roll(), id] as const)
    .sort((a, b) => a[0] - b[0])
    .map(([, id]) => id);
}
const open = (s: Story, zone: ZoneId) =>
  !s.searched.includes(zone) && !s.ruled.includes(zone) && !s.probes.some((p) => p.zone === zone);
function ruleOut(s: Story, n: number): { story: Story; named: string[] } {
  const here = hiding(s);
  const ruled = clueOrder(s)
    .filter((zone) => zone !== here && open(s, zone))
    .slice(0, n);
  return { story: { ...s, ruled: [...s.ruled, ...ruled] }, named: ruled.map((zone) => zoneOf(zone).name) };
}

const builtSince = (s: Story, f: StoryFacts, ids: readonly RecipeId[]) =>
  ids.reduce((n, id) => n + Math.max(0, (f.built[id] ?? 0) - (s.marks.built[id] ?? 0)), 0);

// ── Objectives ──────────────────────────────────────────────────────────
interface Objective {
  id: string;
  text: string;
  hint: string;
  go?: Go;
  // An order that carries it out, and what the button says.
  act?: { order: StoryAction; word: string | ((s: Story, f: StoryFacts) => string) };
  done(s: Story, f: StoryFacts): boolean;
  progress?(s: Story, f: StoryFacts): { have: number; need: number; unit?: string };
}
const at = (world: string) => (_: Story, f: StoryFacts) => f.world === world && f.berthed;
const objectives: Record<ChapterId, Objective[]> = {
  muster: [
    {
      id: 'moon',
      text: 'Sail to the Moon',
      hint: 'Open Course, choose the Moon and execute it. Run the clock faster to shorten the passage.',
      go: 'moon',
      done: at('moon'),
    },
    {
      id: 'stores',
      text: 'Load fleet stores at the lunar yard',
      hint: 'At the Moon, order the stores loaded. The yard takes two hours.',
      act: {
        order: { kind: 'load' },
        word: (s, f) => (s.loading === undefined ? 'Load stores' : 'Loading · ' + span(Math.max(0, s.loading - f.now))),
      },
      done: (s) => s.loaded,
    },
    {
      id: 'muster',
      text: 'Take Shackleton and Tranquility under command',
      hint: 'At the Moon, signal the lunar squadron. Both ships will form on Aurora.',
      act: { order: { kind: 'muster' }, word: 'Signal the squadron' },
      done: (s) => s.force.length === forceIds.length,
    },
  ],
  claims: [
    {
      id: 'ceres',
      text: 'Sail to Ceres',
      hint: 'Open Course and choose Ceres. It is days away: run the clock fast.',
      go: 'ceres',
      done: at('ceres'),
    },
    {
      id: 'gather',
      text: "Start Aurora's own gathering",
      hint: 'At Ceres, send the harvester to a site, or start the mining rig from her berth.',
      go: 'resources',
      done: (s, f) => f.gathering || f.landed > s.marks.landed,
    },
    {
      id: 'supply',
      text: 'Put stores ashore at all three claims',
      hint: 'At Ceres, supply each claim from the list below. A supplied claim pays a retainer and sends ore.',
      done: (s) => claimIds.every((id) => s.claims[id].supplied),
      progress: (s) => ({ have: claimIds.filter((id) => s.claims[id].supplied).length, need: claimIds.length }),
    },
    {
      id: 'raid',
      text: 'Drive off a raid',
      hint: 'Raiders come once the claims are working. When the warning sounds, go to battle stations at Ceres.',
      go: 'battle',
      done: (s) => s.raids.won > 0,
    },
  ],
  arsenal: [
    {
      id: 'haul',
      text: 'Bring ' + HAUL_KG + ' kg of ore aboard',
      hint: 'Keep the harvester flying to the Ceres sites. A repeat order saves the asking.',
      go: 'resources',
      done: (s, f) => f.landed - s.marks.haul >= HAUL_KG,
      progress: (s, f) => ({
        have: Math.min(HAUL_KG, Math.max(0, f.landed - s.marks.haul)),
        need: HAUL_KG,
        unit: 'kg',
      }),
    },
    {
      id: 'weapons',
      text: 'Fabricate a weapons reload',
      hint: 'Order a missile reload or a torpedo pair from the fabricator bays.',
      go: 'fabricate',
      done: (s, f) => f.capped.weapons || builtSince(s, f, ['missiles', 'torpedoes']) > 0,
    },
    {
      id: 'refit',
      text: 'Fit an upgrade',
      hint: 'Any refit counts: bunkers, frames, drives, tooling, sensors or racks.',
      go: 'fabricate',
      done: (s, f) => f.capped.refit || builtSince(s, f, refits) > 0,
    },
    {
      id: 'craft',
      text: 'Build a scout or a harvester',
      hint: 'A second scout proves more sites. A second harvester doubles what comes aboard.',
      go: 'fabricate',
      done: (s, f) => f.capped.craft || builtSince(s, f, ['scout', 'harvester']) > 0,
    },
    {
      id: 'pickets',
      text: 'Build a picket flight of fighters',
      hint: 'A picket flight stands over the claims. It blunts a raid nobody meets, and flies with you in a fight.',
      go: 'fabricate',
      done: (_, f) => f.pickets > 0,
    },
    {
      id: 'drones',
      text: 'Build ' + DRONES_WANTED + ' recon drones',
      hint: 'A recon drone searches one stretch of the outer system and does not come back.',
      go: 'fabricate',
      done: (s, f) => builtSince(s, f, ['drones']) >= DRONES_WANTED,
      progress: (s, f) => ({ have: Math.min(DRONES_WANTED, builtSince(s, f, ['drones'])), need: DRONES_WANTED }),
    },
  ],
  search: [
    {
      id: 'crown',
      text: 'Meet the Hollow Crown raid',
      hint: 'Fight her at Ceres and the wreck will talk. Miss her and only the sensor logs are left.',
      go: 'battle',
      // Found without her, the raid no longer matters.
      done: (s) => !!s.clue || !!s.found,
    },
    {
      id: 'launch',
      text: 'Launch a recon drone',
      hint: 'Pick a search zone below. The nearer Aurora lies to it, the sooner the drone reports.',
      done: (s) => s.launched > 0,
    },
    {
      id: 'find',
      text: 'Find the Jung incursion',
      hint: 'Every empty search rules out more ground. Build more drones as you need them.',
      go: 'fabricate',
      done: (s) => !!s.found,
      progress: (s) => {
        const left = zoneIds.filter((zone) => !s.searched.includes(zone) && !s.ruled.includes(zone)).length;
        return { have: zoneIds.length - left, need: zoneIds.length - 1, unit: 'zones cleared' };
      },
    },
  ],
  contact: [],
};

// ── Beginning ───────────────────────────────────────────────────────────
export function begin(f: StoryFacts): Story {
  const fresh = { condition: 100, supplied: false, paid: f.now, mended: f.now };
  const built: Story['marks']['built'] = {};
  for (const id of recipeIds) if (f.built[id]) built[id] = f.built[id];
  const story: Story = {
    version: 1,
    seed: f.epoch,
    began: f.now,
    chapter: 'muster',
    entered: f.now,
    briefed: false,
    done: [],
    force: [],
    stores: 0,
    loaded: false,
    claims: { ahuna: { ...fresh }, occator: { ...fresh }, ernutet: { ...fresh } },
    raids: { met: 0, won: 0, lost: 0 },
    marks: { landed: Math.round(f.landed), haul: Math.round(f.landed), built },
    probes: [],
    searched: [],
    ruled: [],
    launched: 0,
    serial: 0,
    log: [],
  };
  return say(story, f.now, storyTitle + ' begins. Orders: proceed to the Moon.');
}

// ── The clock ───────────────────────────────────────────────────────────
function finishLoading(s: Story, f: StoryFacts, out: StoryEffect[]): Story {
  if (s.loading === undefined || f.now < s.loading) return s;
  for (const [material, kg] of feedstock) out.push({ kind: 'stock', material, kg });
  const next = { ...s, loading: undefined, loaded: true, stores: STORES };
  return say(
    next,
    s.loading,
    'Fleet stores aboard: ' + STORES + ' t for the claims, and feedstock for the bays.',
    'good',
  );
}

function keepClaims(s: Story, f: StoryFacts, out: StoryEffect[]): Story {
  let kept = s.claims;
  for (const claim of claims) {
    let c = kept[claim.id];
    const mending = Math.floor((f.now - c.mended) / HOUR);
    if (mending > 0) {
      // Nothing is mended with raiders overhead.
      const quiet = s.raid?.claim !== claim.id;
      c = {
        ...c,
        condition: quiet ? Math.min(100, c.condition + mending * RECOVERY_PER_HOUR) : c.condition,
        mended: c.mended + mending * HOUR,
      };
    }
    const due = c.supplied ? Math.floor((f.now - c.paid) / RETAINER_EVERY) : 0;
    if (due > 0) {
      // A long absence is paid for in part. The companies are not a bank.
      const periods = Math.min(due, 8);
      const share = c.condition / 100;
      const credits = Math.round(RETAINER_CREDITS * share) * periods;
      const kg = Math.round(RETAINER_KG * share) * periods;
      if (credits) out.push({ kind: 'credits', amount: credits, text: claim.owner + ' · retainer' });
      if (kg) out.push({ kind: 'stock', material: claim.material, kg });
      c = { ...c, paid: c.paid + due * RETAINER_EVERY };
    }
    if (c !== kept[claim.id]) kept = { ...kept, [claim.id]: c };
  }
  return kept === s.claims ? s : { ...s, claims: kept };
}

const strengthNow = (s: Story): RaidStrength =>
  s.chapter === 'search' && !s.clue ? 'clue' : s.chapter === 'claims' ? 'light' : 'heavy';
const nextRaidAfter = (s: Story, now: number) =>
  s.chapter === 'contact'
    ? undefined
    : now + (s.chapter === 'search' ? (s.clue ? RAID_EVERY_LATE : CLUE_RAID) : RAID_EVERY);

function settleRaid(s: Story, f: StoryFacts, out: StoryEffect[], result: 'won' | 'lost' | 'missed'): Story {
  const raid = s.raid;
  if (!raid) return s;
  const claim = claimOf(raid.claim);
  const force = raidForce(raid.count, raid.strength);
  const names = list(force.map((ship) => ship.name));
  let next: Story = { ...s, raid: undefined, raids: { ...s.raids, met: s.raids.met + 1 } };
  if (result === 'won') {
    next = { ...next, raids: { ...next.raids, won: next.raids.won + 1 } };
    out.push({ kind: 'credits', amount: BOUNTY * force.length, text: claim.owner + ' · raid driven off' });
    next = say(next, f.now, names + ' driven off. ' + claim.name + ' is untouched.', 'good');
  } else {
    const saved = PICKET_SAVES * f.pickets + (s.guard ? GUARD_SAVES : 0);
    const loss = Math.max(5, PLUNDER - saved);
    const c = next.claims[raid.claim];
    next = { ...next, claims: { ...next.claims, [raid.claim]: { ...c, condition: Math.max(0, c.condition - loss) } } };
    if (result === 'lost') next = { ...next, raids: { ...next.raids, lost: next.raids.lost + 1 } };
    const how = result === 'lost' ? 'Aurora was beaten off. ' : 'Nobody met them. ';
    const stood = list([...(s.guard ? [shipOf(s.guard).name] : []), ...(f.pickets ? ['the pickets'] : [])]);
    const cover = stood ? ' ' + stood[0].toUpperCase() + stood.slice(1) + ' kept the worst of it away.' : '';
    next = say(
      next,
      f.now,
      how + names + ' plundered ' + claim.name + ': condition down ' + loss + '.' + cover,
      'warn',
    );
  }
  if (raid.strength === 'clue') {
    const taken = result === 'won';
    const { story, named } = ruleOut({ ...next, clue: taken ? 'taken' : 'seen' }, taken ? 2 : 1);
    next = say(
      story,
      f.now,
      (taken
        ? "The gunboat's wreck is Jung work, and her navigation core was not wiped. "
        : 'The sensor logs show a Jung-built gunboat among them. ') +
        (named.length ? 'Her track rules out the ' + list(named) + '.' : ''),
      'alarm',
    );
  }
  return { ...next, nextRaid: nextRaidAfter(next, f.now) };
}

function runRaids(s: Story, f: StoryFacts, out: StoryEffect[]): Story {
  if (s.raid) {
    if (s.raid.engaged || f.fighting || f.now < s.raid.until) return s;
    return settleRaid(s, f, out, 'missed');
  }
  if (s.nextRaid === undefined || f.now < s.nextRaid) return s;
  const working = claimIds.filter((id) => s.claims[id].supplied);
  if (!working.length) return s;
  const strength = strengthNow(s);
  const claim = working[s.raids.met % working.length];
  const names = list(raidForce(s.raids.met, strength).map((ship) => ship.name));
  out.push({ kind: 'slow' });
  // The window opens when the warning is read, however far the clock jumped.
  const called = { strength, count: s.raids.met, claim, called: f.now, until: f.now + RAID_WINDOW };
  return say(
    { ...s, nextRaid: undefined, raid: called },
    f.now,
    'Raid warning. ' +
      names +
      ' making for ' +
      claimOf(claim).name +
      '. ' +
      hours(RAID_WINDOW) +
      ' hours to meet them.',
    'alarm',
  );
}

function readProbes(s: Story, f: StoryFacts): Story {
  if (!s.probes.some((p) => f.now >= p.arrive)) return s;
  const due = s.probes.filter((p) => f.now >= p.arrive).sort((a, b) => a.arrive - b.arrive);
  let next: Story = { ...s, probes: s.probes.filter((p) => f.now < p.arrive) };
  for (const probe of due) {
    const zone = zoneOf(probe.zone);
    if (next.found) continue;
    if (probe.zone === hiding(next)) {
      next = say(
        { ...next, found: { zone: probe.zone, at: probe.arrive } },
        probe.arrive,
        'Contact. The drone has a ' + incursion.name + ' in the ' + zone.name + ', lying dark.',
        'alarm',
      );
      continue;
    }
    const { story, named } = ruleOut({ ...next, searched: [...next.searched, probe.zone] }, 1);
    next = say(
      story,
      probe.arrive,
      zone.name + ': nothing but rock. ' + (named.length ? 'No wakes toward the ' + named[0] + ' either.' : ''),
    );
  }
  return next;
}

const order = (id: ChapterId) => chapterIds.indexOf(id);
function enter(s: Story, f: StoryFacts, chapter: ChapterId): Story {
  let next: Story = { ...s, chapter, entered: f.now, briefed: false };
  if (chapter === 'arsenal') next = { ...next, marks: { ...next.marks, haul: Math.round(f.landed) } };
  // Hollow Crown is already on her way.
  if (chapter === 'search' && !next.raid) next = { ...next, nextRaid: f.now + CLUE_RAID };
  if (chapter === 'contact') next = { ...next, raid: undefined, nextRaid: undefined, probes: [] };
  return say(next, f.now, chapters[chapter].title + ' · ' + chapters[chapter].place, 'good');
}

function progress(s: Story, f: StoryFacts): Story {
  let next = s;
  // One step can finish a chapter and the first objective of the next.
  for (let guard = 0; guard < chapterIds.length; guard++) {
    const todo = objectives[next.chapter];
    for (const objective of todo) {
      if (next.done.includes(objective.id) || !objective.done(next, f)) continue;
      next = say({ ...next, done: [...next.done, objective.id] }, f.now, 'Done: ' + objective.text + '.', 'good');
    }
    const following = chapterIds[order(next.chapter) + 1];
    if (!following || !todo.every((objective) => next.done.includes(objective.id))) break;
    next = enter(next, f, following);
  }
  return next;
}

/** Bring the story up to the voyage clock. Returns the same story when nothing moved. */
export function step(s: Story, f: StoryFacts): Turn {
  const effects: StoryEffect[] = [];
  let story = finishLoading(s, f, effects);
  story = keepClaims(story, f, effects);
  story = runRaids(story, f, effects);
  story = readProbes(story, f);
  story = progress(story, f);
  return { story, effects };
}

// ── Orders ──────────────────────────────────────────────────────────────
/** Why an order cannot be given now. */
export function issue(s: Story, f: StoryFacts, action: StoryAction): string | undefined {
  const atMoon = f.world === 'moon' && f.berthed;
  const atCeres = f.world === 'ceres';
  switch (action.kind) {
    case 'brief':
      return s.briefed ? 'Read' : undefined;
    case 'load':
      if (s.loaded) return 'Stores are aboard';
      if (s.loading !== undefined) return 'The yard is loading';
      return atMoon ? undefined : 'Aurora must lie at the Moon';
    case 'muster':
      if (s.force.length === forceIds.length) return 'They are with you';
      return atMoon ? undefined : 'Aurora must lie at the Moon';
    case 'supply':
      if (s.claims[action.claim].supplied) return 'Supplied';
      if (s.stores < STORES_PER_CLAIM) return s.loaded ? 'No stores left aboard' : 'Load stores at the Moon first';
      return atCeres ? undefined : 'Aurora must be at Ceres';
    case 'guard':
      if (action.ship && !s.force.includes(action.ship)) return 'She is not under your command';
      if (action.ship === s.guard) return action.ship ? 'She is on guard' : 'Nobody is on guard';
      return atCeres ? undefined : 'Aurora must be at Ceres';
    case 'launch':
      if (s.found) return 'The incursion is found';
      if (s.chapter !== 'search') return 'Not yet';
      if (s.searched.includes(action.zone)) return 'Searched';
      if (s.ruled.includes(action.zone)) return 'Ruled out';
      if (s.probes.some((p) => p.zone === action.zone)) return 'A drone is on its way';
      return f.drones > 0 ? undefined : 'No recon drone aboard';
    case 'engage':
      if (!s.raid) return 'No raid is coming';
      if (s.raid.engaged) return 'Already engaged';
      return atCeres ? undefined : 'Aurora must be at Ceres';
    case 'disengage':
      return s.raid?.engaged ? undefined : 'Not engaged';
    case 'battle':
      return s.raid?.engaged ? undefined : 'Not engaged';
  }
}

/** Give an order. A refused order returns the same story. */
export function act(s: Story, f: StoryFacts, action: StoryAction): Turn {
  const effects: StoryEffect[] = [];
  if (issue(s, f, action)) return { story: s, effects };
  let story = s;
  switch (action.kind) {
    case 'brief':
      story = { ...s, briefed: true };
      break;
    case 'load':
      story = say({ ...s, loading: f.now + LOADING }, f.now, 'The yard is loading fleet stores. Two hours.');
      break;
    case 'muster':
      story = say(
        { ...s, force: [...forceIds] },
        f.now,
        list(squadron.map((ship) => ship.name)) + ' have formed on Aurora. The task force is three ships.',
        'good',
      );
      break;
    case 'supply': {
      const claim = claimOf(action.claim);
      const first = !claimIds.some((id) => s.claims[id].supplied);
      story = {
        ...s,
        stores: s.stores - STORES_PER_CLAIM,
        claims: { ...s.claims, [action.claim]: { ...s.claims[action.claim], supplied: true, paid: f.now } },
        // Word of a working claim travels. The first raid is not far behind it.
        nextRaid: first && !s.raid && s.nextRaid === undefined ? f.now + FIRST_RAID : s.nextRaid,
      };
      story = say(
        story,
        f.now,
        STORES_PER_CLAIM + ' t put ashore for ' + claim.owner + ' at ' + claim.name + '.',
        'good',
      );
      break;
    }
    case 'guard':
      story = say(
        { ...s, guard: action.ship },
        f.now,
        action.ship
          ? shipOf(action.ship).name + ' is detached to stand over the claims.'
          : shipOf(s.guard!).name + ' has rejoined Aurora.',
      );
      break;
    case 'launch': {
      const zone = zoneOf(action.zone);
      const flight = droneSeconds(f.ranges[action.zone]);
      effects.push({ kind: 'drone' });
      story = {
        ...s,
        launched: s.launched + 1,
        probes: [...s.probes, { zone: action.zone, launched: f.now, arrive: f.now + flight }],
      };
      story = say(story, f.now, 'Recon drone away for the ' + zone.name + '. Report in ' + span(flight) + '.');
      break;
    }
    case 'engage':
      story = { ...s, raid: { ...s.raid!, engaged: true } };
      break;
    case 'disengage':
      story = { ...s, raid: { ...s.raid!, engaged: undefined } };
      break;
    case 'battle':
      story = settleRaid({ ...s, raid: { ...s.raid!, engaged: undefined } }, f, effects, action.result);
      break;
  }
  return { story: progress(story, f), effects };
}

/** A stretch of voyage time in words: minutes, hours, or days and hours. */
export function span(s: number) {
  if (s < HOUR) return Math.max(1, Math.round(s / 60)) + ' min';
  const h = Math.round(s / HOUR);
  if (h < 48) return h + ' h';
  const days = Math.floor(h / 24);
  return days + ' d ' + (h % 24) + ' h';
}

// ── The battle ──────────────────────────────────────────────────────────
export interface StoryBattle {
  // Which fight this is: one raid, or the task force at exercise.
  tag: string;
  title: string;
  message: string;
  // Named capitals in place of the exercise's two raiders.
  hostiles?: Raider[];
  // Ships of the task force that are with her.
  allies: { name: string; hull: 'defender' | 'wayfarer'; hp: number }[];
  // Picket flights that fly with her, two fighters each.
  pickets: number;
}
/** Who fights beside Aurora here, and who she meets if a raid is on. */
export function battleOf(s: Story, f: StoryFacts): StoryBattle | undefined {
  const present = s.force.filter((id) => f.world === 'ceres' || id !== s.guard);
  const allies = present.map((id) => shipOf(id)).map(({ name, hull, hp }) => ({ name, hull, hp }));
  const raid = f.world === 'ceres' ? s.raid : undefined;
  if (!raid && !allies.length) return;
  const hostiles = raid && raidForce(raid.count, raid.strength);
  return {
    tag: raid ? 'raid:' + raid.count : 'force',
    title: raid ? 'Raid on ' + claimOf(raid.claim).name : 'Task force exercise',
    message: hostiles ? 'Defend ' + claimOf(raid!.claim).name + ' · Disable ' + list(hostiles.map((x) => x.name)) : '',
    hostiles,
    allies,
    pickets: raid ? Math.min(2, f.pickets) : 0,
  };
}

// ── The picture ─────────────────────────────────────────────────────────
export interface StoryView {
  title: string;
  chapter: {
    id: ChapterId;
    index: number;
    of: number;
    title: string;
    place: string;
    brief: string[];
    briefed: boolean;
  };
  complete: boolean;
  objectives: {
    id: string;
    text: string;
    hint: string;
    done: boolean;
    go?: Go;
    act?: { order: StoryAction; word: string; hold?: string };
    progress?: { have: number; need: number; unit?: string };
  }[];
  force: { id: ForceId; name: string; kind: string; joined: boolean; guarding: boolean; hold?: string }[];
  muster?: { hold?: string };
  stores: { aboard: number; of: number; state: 'ashore' | 'loading' | 'aboard'; left?: number; hold?: string };
  claims: {
    id: ClaimId;
    name: string;
    owner: string;
    product: string;
    color: string;
    condition: number;
    supplied: boolean;
    raided: boolean;
    hold?: string;
  }[];
  // Claims are shown once she is bound for them.
  claimsOpen: boolean;
  raid?: {
    names: string[];
    claim: string;
    strength: RaidStrength;
    left: number;
    window: number;
    engaged: boolean;
    hold?: string;
  };
  recon?: {
    drones: number;
    zones: {
      id: ZoneId;
      name: string;
      note: string;
      state: 'open' | 'outbound' | 'empty' | 'ruled' | 'found';
      // Seconds until an outbound drone reports, or what a launch would take.
      left: number;
      // How far along an outbound drone is, from 0 to 1.
      flown?: number;
      hold?: string;
    }[];
    chart?: StoryChart;
  };
  found?: { zone: string; note: string; name: string; force: string[] };
  raids: Story['raids'];
  // The voyage clock now and when the story began, for the log and the reckoning.
  now: number;
  began: number;
  launched: number;
  serial: number;
  log: Story['log'];
}

export function picture(s: Story, f: StoryFacts): StoryView {
  const chapter = chapters[s.chapter];
  const index = order(s.chapter);
  const found = s.found && zoneOf(s.found.zone);
  return {
    title: storyTitle,
    chapter: { id: s.chapter, index, of: chapterIds.length - 1, ...chapter, briefed: s.briefed },
    complete: s.chapter === 'contact',
    objectives: objectives[s.chapter].map((o) => ({
      id: o.id,
      text: o.text,
      hint: o.hint,
      go: o.go,
      act:
        o.act && !s.done.includes(o.id)
          ? {
              order: o.act.order,
              word: typeof o.act.word === 'string' ? o.act.word : o.act.word(s, f),
              hold: issue(s, f, o.act.order),
            }
          : undefined,
      done: s.done.includes(o.id),
      progress: s.done.includes(o.id) ? undefined : o.progress?.(s, f),
    })),
    force: squadron.map((ship) => ({
      id: ship.id,
      name: ship.name,
      kind: ship.kind,
      joined: s.force.includes(ship.id),
      guarding: s.guard === ship.id,
      hold: issue(s, f, { kind: 'guard', ship: s.guard === ship.id ? undefined : ship.id }),
    })),
    muster: s.force.length < forceIds.length ? { hold: issue(s, f, { kind: 'muster' }) } : undefined,
    stores: {
      aboard: s.stores,
      of: STORES,
      state: s.loading !== undefined ? 'loading' : s.loaded ? 'aboard' : 'ashore',
      left: s.loading === undefined ? undefined : Math.max(0, s.loading - f.now),
      hold: issue(s, f, { kind: 'load' }),
    },
    claims: claims.map((claim) => ({
      id: claim.id,
      name: claim.name,
      owner: claim.owner,
      product: materials[claim.material].name,
      color: materials[claim.material].color,
      condition: s.claims[claim.id].condition,
      supplied: s.claims[claim.id].supplied,
      raided: s.raid?.claim === claim.id,
      hold: issue(s, f, { kind: 'supply', claim: claim.id }),
    })),
    claimsOpen: index >= order('claims'),
    raid: s.raid && {
      names: raidForce(s.raid.count, s.raid.strength).map((ship) => ship.name),
      claim: claimOf(s.raid.claim).name,
      strength: s.raid.strength,
      left: Math.max(0, s.raid.until - f.now),
      window: RAID_WINDOW,
      engaged: !!s.raid.engaged,
      hold: issue(s, f, { kind: 'engage' }),
    },
    recon:
      index >= order('search')
        ? {
            drones: f.drones,
            zones: zones.map((zone) => {
              const probe = s.probes.find((p) => p.zone === zone.id);
              return {
                id: zone.id,
                name: zone.name,
                note: zone.note,
                state:
                  s.found?.zone === zone.id
                    ? 'found'
                    : probe
                      ? 'outbound'
                      : s.searched.includes(zone.id)
                        ? 'empty'
                        : s.ruled.includes(zone.id)
                          ? 'ruled'
                          : 'open',
                left: probe ? Math.max(0, probe.arrive - f.now) : droneSeconds(f.ranges[zone.id]),
                flown: probe
                  ? Math.min(1, Math.max(0, (f.now - probe.launched) / Math.max(1, probe.arrive - probe.launched)))
                  : undefined,
                hold: issue(s, f, { kind: 'launch', zone: zone.id }),
              };
            }),
            chart: f.chart,
          }
        : undefined,
    found: found && { zone: found.name, note: found.note, ...incursion },
    raids: s.raids,
    now: f.now,
    began: s.began,
    launched: s.launched,
    serial: s.serial,
    log: s.log,
  };
}
