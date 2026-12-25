import type { Vec3 } from '../astro/kepler';
import { materials, recipeIds, refits, type WorkId } from '../flight/ship-industry';
import {
  fit,
  fleetView,
  formedUp,
  harm,
  healthOf,
  holdDuty,
  holdRelease,
  holdSignal,
  holdStation,
  joined,
  keepShips,
  onStation,
  releaseShip,
  setDuty,
  setFormation,
  setStation,
  signalShip,
  type FleetView,
} from './fleet';
import { formations } from './formations';
import {
  answerSignal,
  callRaid,
  hiding,
  holdAnswer,
  holdSend,
  ruleOut,
  runOperations,
  send,
  signalsOf,
  workView,
  type SignalView,
  type WorkView,
} from './operations';
import { WORKS_PAY } from './postings';
import {
  AMBUSH_COSTS,
  AMBUSH_HURTS,
  AMBUSH_PAYS,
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
  FORCE,
  GUARD_SAVES,
  HAUL_KG,
  HOUR,
  incursion,
  LINE_WARNS,
  LOADING,
  PATROL_SAVES,
  PATROL_WARNS,
  PICKET_SAVES,
  PLUNDER,
  RAID_EVERY,
  RAID_EVERY_LATE,
  RAID_WINDOW,
  raidForce,
  RECOVERY_PER_HOUR,
  RETAINER_CREDITS,
  RETAINER_EVERY,
  RETAINER_KG,
  squadron,
  STORES,
  STORES_PER_CLAIM,
  storyTitle,
  WEDGE_HURTS,
  zoneIds,
  zones,
  type ChapterId,
  type ClaimId,
  type ForceId,
  type Raider,
  type RaidStrength,
  type ZoneId,
} from './script';
import {
  clamp,
  claimOf,
  list,
  say,
  shipOf,
  span,
  zoneOf,
  type Story,
  type StoryAction,
  type StoryChart,
  type StoryEffect,
  type StoryFacts,
  type Turn,
} from './state';

export * from './state';
export { hiding };

// The story is a layer over the flight. It reads plain facts about Aurora,
// keeps its own small state, and asks for a few things in return: credits,
// ore, a slower clock. It never moves the ship and never fights the battle.
// What it remembers is in state.ts, the task force in fleet.ts and the work
// the ships are sent on in operations.ts.

// A place in the game an objective points at. The deck opens it.
export type Go = 'moon' | 'ceres' | 'resources' | 'fabricate' | 'battle' | 'fleet' | 'formation' | 'operations';
/** What the button to each of those places says. */
export const goWords: Record<Go, string> = {
  moon: 'Plot the Moon',
  ceres: 'Plot Ceres',
  resources: 'Choose a site',
  fabricate: 'Fabricate',
  battle: 'Battle stations',
  fleet: 'Choose ships',
  formation: 'Formation',
  operations: 'Assign ships',
};

const hours = (s: number) => Math.max(1, Math.round(s / HOUR));
const builtSince = (s: Story, f: StoryFacts, ids: readonly WorkId[]) =>
  ids.reduce((n, id) => n + Math.max(0, (f.built[id] ?? 0) - (s.marks.built[id] ?? 0)), 0);

// ── Objectives ──────────────────────────────────────────────────────────
interface Objective {
  id: string;
  text: string;
  hint: string;
  go?: Go;
  // The world it is carried out at. Anywhere else, the way there comes first.
  where?: 'moon' | 'ceres';
  // An order that carries it out, and what the button says.
  act?: { order: StoryAction; word: string | ((s: Story, f: StoryFacts) => string) };
  done(s: Story, f: StoryFacts): boolean;
  progress?(s: Story, f: StoryFacts): { have: number; need: number; unit?: string };
}
/** Whether an order has to wait until Aurora is where it is carried out. */
const elsewhere = (o: Objective, f: StoryFacts) => !!o.where && f.world !== o.where;
const at = (world: string) => (_: Story, f: StoryFacts) => f.world === world && f.berthed;
const objectives: Record<ChapterId, Objective[]> = {
  muster: [
    {
      id: 'moon',
      text: 'Sail to the Moon',
      hint: 'Plot the Moon and execute the course. Run the clock faster to shorten the passage.',
      go: 'moon',
      done: at('moon'),
    },
    {
      id: 'stores',
      text: 'Load fleet stores at the lunar yard',
      hint: 'At the Moon, order the stores loaded. The yard takes two hours.',
      where: 'moon',
      act: {
        order: { kind: 'load' },
        word: (s, f) => (s.loading === undefined ? 'Load stores' : 'Loading · ' + span(Math.max(0, s.loading - f.now))),
      },
      done: (s) => s.loaded,
    },
    {
      id: 'muster',
      text: 'Take three ships of the lunar squadron',
      hint: 'At the Moon, signal the ships you want from the Task force page. Each has work she is good at.',
      go: 'fleet',
      where: 'moon',
      done: (s) => joined(s).length >= FORCE,
      progress: (s) => ({ have: joined(s).length, need: FORCE }),
    },
    {
      id: 'form',
      text: 'Form the task force on Aurora',
      hint: 'The ships come round from orbits of their own. Choose a formation while they do.',
      go: 'formation',
      done: (s) => s.done.includes('muster') && formedUp(s),
      progress: (s) => ({ have: joined(s).filter(onStation).length, need: Math.max(1, joined(s).length) }),
    },
  ],
  claims: [
    {
      id: 'ceres',
      text: 'Sail to Ceres',
      hint: 'Plot Ceres and execute the course. It is days away: run the clock fast.',
      go: 'ceres',
      done: at('ceres'),
    },
    {
      id: 'gather',
      text: "Start Aurora's own gathering",
      hint: 'At Ceres, send the harvester to a site, or start the mining rig from her berth.',
      go: 'resources',
      where: 'ceres',
      done: (s, f) => f.gathering || f.landed > s.marks.landed,
    },
    {
      id: 'supply',
      text: 'Put stores ashore at all three claims',
      hint: 'At Ceres, supply each claim from the orders. A supplied claim pays a retainer and sends ore.',
      where: 'ceres',
      done: (s) => claimIds.every((id) => s.claims[id].supplied),
      progress: (s) => ({ have: claimIds.filter((id) => s.claims[id].supplied).length, need: claimIds.length }),
    },
    {
      id: 'operation',
      text: 'Carry out an assignment for the companies',
      hint: 'A supplied claim soon asks for ships. Send one or two, and answer when they signal.',
      go: 'operations',
      where: 'ceres',
      done: (s) => s.tally.run > 0,
    },
    {
      id: 'raid',
      text: 'Drive off a raid',
      hint: 'Raiders come once the claims are working. When the warning sounds, go to battle stations at Ceres.',
      go: 'battle',
      where: 'ceres',
      done: (s) => s.raids.won > 0,
    },
  ],
  arsenal: [
    {
      id: 'haul',
      text: 'Bring ' + HAUL_KG + ' kg of ore aboard',
      hint: 'Keep the harvester flying to the Ceres sites. A repeat order saves the asking.',
      go: 'resources',
      where: 'ceres',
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
      where: 'ceres',
      // Found without her, the raid no longer matters.
      done: (s) => !!s.clue || !!s.found,
    },
    {
      id: 'launch',
      text: 'Launch a recon drone',
      hint: 'Pick a search zone in the orders. The nearer Aurora lies to it, the sooner the drone reports.',
      done: (s) => s.launched > 0,
    },
    {
      id: 'find',
      text: 'Find the Jung incursion',
      hint: 'Every empty search rules out more ground, and so does a raider followed home. Build more drones as you need them.',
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
  const fresh = { condition: 100, supplied: false, paid: f.now, mended: f.now, works: 0 };
  const built: Story['marks']['built'] = {};
  for (const id of recipeIds) if (f.built[id]) built[id] = f.built[id];
  const story: Story = {
    version: 2,
    seed: f.epoch,
    began: f.now,
    chapter: 'muster',
    entered: f.now,
    briefed: false,
    done: [],
    formation: 'screen',
    ships: [],
    stores: 0,
    loaded: false,
    claims: { ahuna: { ...fresh }, occator: { ...fresh }, ernutet: { ...fresh } },
    ahead: { hurt: 0, delay: 0 },
    raids: { met: 0, won: 0, lost: 0 },
    postings: [],
    operations: [],
    posted: 0,
    tally: { run: 0, made: 0 },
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
      const credits = Math.round(RETAINER_CREDITS * share * (1 + WORKS_PAY * c.works)) * periods;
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
function setNextRaid(s: Story, now: number): Story {
  if (s.chapter === 'contact') return { ...s, nextRaid: undefined };
  const wait = s.chapter === 'search' ? (s.clue ? RAID_EVERY_LATE : CLUE_RAID) : RAID_EVERY;
  return callRaid(s, now + wait, now);
}

const settled = (s: Story, kind: 'guard' | 'patrol', claim?: ClaimId) =>
  joined(s).filter(
    ({ duty, leg }) => !leg && duty.kind === kind && (duty.kind !== 'guard' || !claim || duty.claim === claim),
  );
/** Ships that already lie where the raiders are bound, or across their way in. */
const lyingBy = (s: Story, claim: ClaimId) => [...settled(s, 'guard', claim), ...settled(s, 'patrol')].filter(fit);

const damage = (s: Story, id: ClaimId, points: number): Story => {
  const claim = s.claims[id];
  return { ...s, claims: { ...s.claims, [id]: { ...claim, condition: clamp(claim.condition - points, 0, 100) } } };
};
function settleRaid(s: Story, f: StoryFacts, out: StoryEffect[], result: 'won' | 'lost' | 'missed'): Story {
  const raid = s.raid;
  if (!raid) return s;
  const claim = claimOf(raid.claim);
  const force = raidForce(raid.count, raid.strength);
  const names = list(force.map((ship) => ship.name));
  let next: Story = { ...s, raid: undefined, raids: { ...s.raids, met: s.raids.met + 1 } };
  if (result === 'won') {
    const waited = raid.plan === 'wait';
    next = { ...next, raids: { ...next.raids, won: next.raids.won + 1 } };
    const bounty = Math.round(BOUNTY * force.length * (waited ? AMBUSH_PAYS : 1));
    out.push({ kind: 'credits', amount: bounty, text: claim.owner + ' · raid driven off' });
    if (waited) next = damage(next, raid.claim, AMBUSH_COSTS);
    next = say(
      next,
      f.now,
      names +
        (waited
          ? ' caught over ' +
            claim.name +
            ' and driven off. The workings were shot over: condition down ' +
            AMBUSH_COSTS +
            '.'
          : ' driven off. ' + claim.name + ' is untouched.'),
      'good',
    );
  } else {
    const guards = lyingBy(s, raid.claim);
    const saved = guards.reduce(
      (n, ship) => n + (ship.duty.kind === 'guard' ? GUARD_SAVES : PATROL_SAVES),
      PICKET_SAVES * f.pickets,
    );
    const loss = Math.max(5, PLUNDER - saved);
    next = damage(next, raid.claim, loss);
    if (result === 'lost') next = { ...next, raids: { ...next.raids, lost: next.raids.lost + 1 } };
    const how = result === 'lost' ? 'Aurora was beaten off. ' : 'Nobody met them. ';
    const stood = list([...guards.map((ship) => shipOf(ship.id).name), ...(f.pickets ? ['the pickets'] : [])]);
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
  return setNextRaid(next, f.now);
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
  // A ship out on the approaches sees them sooner, and so does a wide line.
  const warning =
    RAID_WINDOW +
    (settled(s, 'patrol').some(fit) ? PATROL_WARNS : 0) +
    (s.formation === 'line' && f.world === 'ceres' && joined(s).some(onStation) ? LINE_WARNS : 0);
  const { hurt } = s.ahead;
  const called = {
    strength,
    count: s.raids.met,
    claim,
    called: f.now,
    until: f.now + warning,
    hurt: hurt || undefined,
  };
  return say(
    { ...s, nextRaid: undefined, raid: called, ahead: { ...s.ahead, hurt: 0 } },
    f.now,
    'Raid warning. ' + names + ' making for ' + claimOf(claim).name + '. ' + hours(warning) + ' hours to meet them.',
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
  if (chapter === 'search' && !next.raid) next = callRaid(next, f.now + CLUE_RAID, f.now);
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
  story = keepShips(story, f);
  story = keepClaims(story, f, effects);
  story = runOperations(story, f, effects);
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
    case 'signal':
      return holdSignal(s, f, action.ship);
    case 'release':
      return holdRelease(s, f, action.ship);
    case 'formation':
      return s.formation === action.formation ? 'They are in it' : undefined;
    case 'station':
      return holdStation(s, action.ship, action.station);
    case 'duty':
      return holdDuty(s, f, action.ship, action.duty);
    case 'send':
      return holdSend(s, f, action.posting, action.ships);
    case 'answer':
      return holdAnswer(s, action.to, action.answer);
    case 'supply':
      if (s.claims[action.claim].supplied) return 'Supplied';
      if (s.stores < STORES_PER_CLAIM) return s.loaded ? 'No stores left aboard' : 'Load stores at the Moon first';
      return atCeres ? undefined : 'Aurora must be at Ceres';
    case 'launch':
      if (s.found) return 'The incursion is found';
      if (s.chapter !== 'search') return 'Not yet';
      if (s.searched.includes(action.zone)) return 'Searched';
      if (s.ruled.includes(action.zone)) return 'Ruled out';
      if (s.probes.some((p) => p.zone === action.zone)) return 'A drone is on its way';
      return f.drones > 0 ? undefined : 'No recon drone aboard';
    case 'plan':
      if (!s.raid) return 'No raid is coming';
      if (s.raid.engaged) return 'Already engaged';
      return action.plan === 'meet' || lyingBy(s, s.raid.claim).length
        ? undefined
        : 'Needs a ship on patrol, or on guard at ' + claimOf(s.raid.claim).name;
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

// Nobody lies in wait once the ship that was to do it has gone.
const keepPlan = (s: Story): Story =>
  s.raid?.plan === 'wait' && !s.raid.engaged && !lyingBy(s, s.raid.claim).length
    ? { ...s, raid: { ...s.raid, plan: undefined } }
    : s;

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
    case 'signal':
      story = signalShip(s, f, action.ship);
      break;
    case 'release':
      story = releaseShip(s, f, action.ship);
      break;
    case 'formation':
      story = setFormation(s, f, action.formation);
      break;
    case 'station':
      story = setStation(s, action.ship, action.station);
      break;
    case 'duty':
      story = keepPlan(setDuty(s, f, action.ship, action.duty));
      break;
    case 'send':
      story = keepPlan(send(s, f, action.posting, action.ships));
      break;
    case 'answer':
      story = answerSignal(s, f, effects, action.to, action.answer);
      break;
    case 'supply': {
      const claim = claimOf(action.claim);
      const first = !claimIds.some((id) => s.claims[id].supplied);
      story = {
        ...s,
        stores: s.stores - STORES_PER_CLAIM,
        claims: { ...s.claims, [action.claim]: { ...s.claims[action.claim], supplied: true, paid: f.now } },
      };
      // Word of a working claim travels. The first raid is not far behind it.
      if (first && !s.raid && s.nextRaid === undefined) story = callRaid(story, f.now + FIRST_RAID, f.now);
      story = say(
        story,
        f.now,
        STORES_PER_CLAIM + ' t put ashore for ' + claim.owner + ' at ' + claim.name + '.',
        'good',
      );
      break;
    }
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
    case 'plan':
      story = { ...s, raid: { ...s.raid!, plan: action.plan } };
      break;
    case 'engage':
      story = { ...s, raid: { ...s.raid!, engaged: true } };
      break;
    case 'disengage':
      story = { ...s, raid: { ...s.raid!, engaged: undefined } };
      break;
    case 'battle':
      story = { ...s, raid: { ...s.raid!, engaged: undefined } };
      for (const { id, hull } of s.ships) {
        const left = action.hulls?.[id];
        if (left !== undefined) story = harm(story, id, (hull - left) * (s.formation === 'screen' ? 0.5 : 1));
      }
      story = settleRaid(story, f, effects, action.result);
      break;
  }
  return { story: progress(story, f), effects };
}

// ── The battle ──────────────────────────────────────────────────────────
export interface StoryBattle {
  // Which fight this is: one raid, or the task force at exercise.
  tag: string;
  title: string;
  message: string;
  // Named capitals in place of the exercise's two raiders, and what is left of each.
  hostiles?: (Raider & { health: number })[];
  // They come in close, with the ships already lying in wait.
  ambush: boolean;
  // Ships of the task force that are with her: what is left of each, and her
  // place in the formation, in metres from Aurora.
  allies: {
    id: ForceId;
    name: string;
    hull: (typeof squadron)[number]['hull'];
    hp: number;
    health: number;
    post: Vec3;
  }[];
  // Picket flights that fly with her, two fighters each.
  pickets: number;
}
// How far down the raiders open a fight at Ceres, in percent: what the ships
// did to them on the way, an ambush, and every gun bearing at once.
const raidersDown = (s: Story) =>
  (s.raid?.hurt ?? 0) +
  (s.raid?.plan === 'wait' ? AMBUSH_HURTS : 0) +
  (s.formation === 'wedge' && joined(s).some((ship) => fit(ship) && ship.duty.kind === 'form') ? WEDGE_HURTS : 0);
/** Who fights beside Aurora here, and who she meets if a raid is on. */
export function battleOf(s: Story, f: StoryFacts): StoryBattle | undefined {
  const raid = f.world === 'ceres' ? s.raid : undefined;
  // At Ceres the ships on guard and on patrol come in for a fight. One that is
  // away, or too badly hurt, does not.
  const present = joined(s).filter(
    (ship) => fit(ship) && (f.world === 'ceres' ? ship.duty.kind !== 'away' : onStation(ship)),
  );
  const allies = present.map((ship) => {
    const { id, name, hull, hp } = shipOf(ship.id);
    return { id, name, hull, hp, health: healthOf(ship), post: formations[s.formation].posts[ship.station] };
  });
  if (!raid && !allies.length) return;
  const health = clamp(1 - raidersDown(s) / 100, 0.3, 1);
  const hostiles = raid && raidForce(raid.count, raid.strength).map((ship) => ({ ...ship, health }));
  return {
    tag: raid ? 'raid:' + raid.count : 'force',
    title: raid ? 'Raid on ' + claimOf(raid.claim).name : 'Task force exercise',
    message: hostiles ? 'Defend ' + claimOf(raid!.claim).name + ' · Disable ' + list(hostiles.map((x) => x.name)) : '',
    hostiles,
    ambush: raid?.plan === 'wait',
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
  fleet: FleetView;
  work: WorkView;
  // Work is offered once a claim is on its feet.
  workOpen: boolean;
  signals: SignalView[];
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
    works: number;
    // The ships standing over it.
    guards: string[];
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
    plan: 'meet' | 'wait';
    // Why nobody can lie in wait for them.
    wait?: string;
    // How far down they come in, in percent.
    hurt: number;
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
      go: elsewhere(o, f) ? o.where : o.go,
      act:
        o.act && !s.done.includes(o.id) && !elsewhere(o, f)
          ? {
              order: o.act.order,
              word: typeof o.act.word === 'string' ? o.act.word : o.act.word(s, f),
              hold: issue(s, f, o.act.order),
            }
          : undefined,
      done: s.done.includes(o.id),
      progress: s.done.includes(o.id) ? undefined : o.progress?.(s, f),
    })),
    fleet: fleetView(s, f),
    work: workView(s, f),
    workOpen: index >= order('claims') && s.posted > 0,
    signals: signalsOf(s, f),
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
      works: s.claims[claim.id].works,
      guards: settled(s, 'guard', claim.id).map((ship) => shipOf(ship.id).name),
      hold: issue(s, f, { kind: 'supply', claim: claim.id }),
    })),
    claimsOpen: index >= order('claims'),
    raid: s.raid && {
      names: raidForce(s.raid.count, s.raid.strength).map((ship) => ship.name),
      claim: claimOf(s.raid.claim).name,
      strength: s.raid.strength,
      left: Math.max(0, s.raid.until - f.now),
      window: s.raid.until - s.raid.called,
      engaged: !!s.raid.engaged,
      hold: issue(s, f, { kind: 'engage' }),
      plan: s.raid.plan ?? 'meet',
      wait: issue(s, f, { kind: 'plan', plan: 'wait' }),
      hurt: raidersDown(s),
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

/** The order to work on now: the first one not yet done that is not waiting
 * on something, such as a yard still loading. */
export function nextGoal(view: Pick<StoryView, 'objectives'>) {
  const open = view.objectives.filter((goal) => !goal.done);
  return open.find((goal) => !goal.act?.hold) ?? open[0];
}
