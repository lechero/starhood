import { TANK_CAPACITY } from '../lib/flight/fuel';
import type { Course } from '../lib/flight/navigation';
import type { Fleet } from '../lib/flight/ship-dispatch';
import { beltFields, craftSpecs, gatherFix, materials, ready, recipes } from '../lib/flight/ship-industry';
import { siteOf } from '../lib/flight/ship-sites';
import { orbitalPort, stationOf } from '../lib/flight/ship-stations';
import { formations } from '../lib/story/formations';
import { goWords, nextGoal, span, type Go, type StoryAction, type StoryView } from '../lib/story/story';
import { huntWord, type HuntPicture } from './hunt-picture';
import { worldWork } from './raid-watch';
import type { ShipSession } from './ship-session';

// The Operations board in one picture: the one thing to do next, what is
// already under way, and everything that can be started from here with the
// reason for each that cannot. The deck carries the deeds out.

/** Where a button on the board leads. */
export type Deed =
  | { to: 'battle' | 'execute' | 'destinations' | 'course' | 'refuel' | 'fleet' | 'jobs' }
  | { to: 'story'; page?: 'Orders' | 'Task force' | 'Assignments' }
  | { to: 'go'; where: Go }
  | { to: 'order'; order: StoryAction }
  | { to: 'hunts'; world?: string }
  | { to: 'economy'; tab: 'Resources' | 'Cargo jobs' }
  | { to: 'industry'; tab: 'Prospecting' | 'Fabrication' };
export interface Call {
  word: string;
  deed: Deed;
  // Why it cannot be done now.
  hold?: string;
}
/** Holds come from all over the ship, some with a full stop and some without. */
const sentence = (hold?: string) => hold && (/[.!?]$/.test(hold) ? hold : hold + '.');

export interface NextStep {
  kind: 'raid' | 'signal' | 'fight' | 'course' | 'flight' | 'order' | 'hunt' | 'fuel' | 'open';
  // What it is about, what to do and why, in a line each.
  head: string;
  title: string;
  say: string;
  call: Call;
  other?: Call;
  // Why what it asks for cannot be done yet.
  why?: string;
}
export interface Running {
  id: string;
  kind: 'course' | 'craft' | 'cargo' | 'bay' | 'sweep' | 'ships' | 'drone';
  name: string;
  note: string;
  // Seconds until it is done, and how far through it is, from 0 to 1.
  left: number;
  share?: number;
  deed: Deed;
}
export type OfferId =
  'course' | 'refuel' | 'gather' | 'haul' | 'fabricate' | 'jobs' | 'force' | 'assign' | 'orders' | 'hunt' | 'battle';
export interface Offer extends Call {
  id: OfferId;
  name: string;
  // What there is to work with.
  note: string;
}
export interface OperationsPicture {
  next: NextStep;
  running: Running[];
  // What can be started now, and what cannot be yet.
  open: Offer[];
  shut: Offer[];
}

export interface OperationsDesk {
  status: Pick<
    ReturnType<ShipSession['snapshot']>,
    | 'bodies'
    | 'course'
    | 'error'
    | 'freeFlight'
    | 'here'
    | 'industry'
    | 'liveFuel'
    | 'onward'
    | 'phase'
    | 'planning'
    | 'plot'
    | 'reference'
    | 'target'
    | 'voyage'
  >;
  fleet: Pick<Fleet, 'exchange' | 'haulage'>;
  hunts?: HuntPicture;
  story?: StoryView;
  // The fight in hand, and what a call to battle stations would be with none.
  fight?: string;
  drill: string;
  // Whether the ships about her can be given orders.
  muster: boolean;
  // The job taken from a station, and whether it is ready to be claimed.
  mission?: { name: string; ready: boolean; pay?: string; where?: string; destination?: string };
  practice?: boolean;
  refuel: boolean;
  holds: {
    course?: string;
    execute?: string;
    battle?: string;
    go: (where: Go) => string | undefined;
  };
  // What a story button says when its usual word would mislead.
  goWord?: (where: Go) => string | undefined;
}

// Under a third of a tank most worlds are out of reach.
const LOW_FUEL = 0.34;
const plural = (n: number, one: string, many = one + 's') => n + ' ' + (n === 1 ? one : many);
const credits = (n: number) => Math.round(n).toLocaleString('en-US') + ' cr';
const share = (left: number, total: number) => Math.min(1, Math.max(0, 1 - left / Math.max(1, total)));
const list = (names: string[]) =>
  names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.at(-1) : names[0];
const worldName = (d: OperationsDesk, id: string) =>
  d.status.bodies.find(({ body }) => body.id === id)?.body.name ?? id;
// She is on a course that has not come in yet.
const flying = ({ status: s }: OperationsDesk) =>
  !s.planning && s.course && s.phase !== 'arrived' && s.phase !== 'parked' && s.course.arrival > s.voyage.elapsed
    ? s.course
    : undefined;
// Where a course ends: the station or ship asked for, or the world.
const bound = (d: OperationsDesk, course: Course) =>
  d.status.onward?.name ?? d.status.plot?.name ?? course.passage?.name ?? worldName(d, course.target);

function nextStep(d: OperationsDesk): NextStep {
  const { status: s, story, holds } = d;
  const raid = story?.raid;
  if (raid)
    return {
      kind: 'raid',
      head: raid.engaged ? 'Raid · battle joined' : 'Raid · ' + span(raid.left) + ' left',
      title: raid.engaged ? 'Finish the fight for ' + raid.claim : 'Meet the raid on ' + raid.claim,
      say:
        list(raid.names) +
        (raid.names.length === 1 ? ' is ' : ' are ') +
        (raid.engaged ? 'in the fight.' : 'making for the claim.'),
      call: {
        word: raid.engaged ? 'Return to the fight' : goWords.battle,
        deed: { to: 'go', where: 'battle' },
        hold: holds.go('battle'),
      },
      other: { word: 'Plan it', deed: { to: 'story', page: 'Orders' } },
    };
  const signal = story?.signals[0];
  if (signal)
    return {
      kind: 'signal',
      head: 'Signal · ' + signal.from,
      title: signal.title,
      say: span(signal.left) + ' to answer, or the captain decides.',
      call: { word: 'Answer', deed: { to: 'story', page: 'Assignments' } },
    };
  if (d.fight)
    return {
      kind: 'fight',
      head: d.practice ? 'Practice · Paused' : 'Battle in hand',
      title: 'Return to the fight',
      say: d.fight,
      call: { word: 'Return to battle', deed: { to: 'battle' }, hold: holds.battle },
    };
  const job = d.mission;
  if (job?.ready || (job && !flying(d) && (!s.planning || (job.destination && job.destination !== s.target)))) {
    return {
      kind: 'order',
      head: 'Station job' + (job.pay ? ' · ' + job.pay : ''),
      title: job.name,
      say: job.ready ? 'Delivery confirmed. Collect the reward on the station board.' : 'Next stop · ' + job.where,
      call: { word: job.ready ? 'Review payment' : 'Open mission', deed: { to: 'jobs' } },
    };
  }
  if (s.planning) {
    const other: Call = { word: 'Change', deed: { to: 'destinations' } };
    if (s.course)
      return {
        kind: 'course',
        head: job ? job.name + ' · ' + job.pay : story ? story.chapter.title + ' · Course' : s.target === 'moon' && s.here === 'earth' ? 'Suggested course' : 'Course plotted',
        title: 'Fly to ' + bound(d, s.course),
        say:
          span(s.course.arrival - s.voyage.elapsed) +
          ' away.' +
          (s.onward ? ' She docks at ' + orbitalPort(s.course.target, s.course.slot).name + ' first.' : ''),
        call: { word: 'Execute course', deed: { to: 'execute' }, hold: holds.execute },
        other,
      };
    if (d.refuel && s.error.startsWith('Insufficient fuel'))
      return {
        kind: 'fuel',
        head: 'Planning a course',
        title: 'Fill the tanks for ' + worldName(d, s.target),
        say: s.error,
        call: { word: 'Refuel', deed: { to: 'refuel' } },
        other,
      };
    return {
      kind: 'course',
      head: 'Planning a course',
      title: s.error ? 'Choose another destination' : 'Choose a destination',
      say: s.error || 'Pick a world, or one of its stations and ships.',
      call: { word: 'Destinations', deed: { to: 'destinations' } },
    };
  }
  const goal = story && !story.complete ? nextGoal(story) : undefined;
  const course = flying(d);
  // On a course there is little to do about an order that waits for her to come in.
  const orderHold = goal && (goal.act ? goal.act.hold : goal.go && holds.go(goal.go));
  if (goal && !(course && orderHold))
    return {
      kind: 'order',
      head: story!.chapter.title,
      title: goal.text,
      say: goal.hint,
      call: goal.act
        ? { word: goal.act.word, deed: { to: 'order', order: goal.act.order }, hold: orderHold }
        : goal.go
          ? { word: d.goWord?.(goal.go) ?? goWords[goal.go], deed: { to: 'go', where: goal.go }, hold: orderHold }
          : { word: 'Open the orders', deed: { to: 'story', page: 'Orders' } },
      other: goal.act || goal.go ? { word: 'All orders', deed: { to: 'story', page: 'Orders' } } : undefined,
    };
  if (course)
    return {
      kind: 'flight',
      head: job ? job.name + ' · Under way' : 'Under way',
      title: 'Bound for ' + bound(d, course),
      say: span(course.arrival - s.voyage.elapsed) + ' to run. Bays and craft keep working on the way.',
      call: { word: 'Course and clock', deed: { to: 'course' } },
      other: goal && { word: 'Orders', deed: { to: 'story', page: 'Orders' } },
    };
  const lead = d.hunts?.lead;
  if (lead && lead.stage !== 'sweeping')
    return {
      kind: 'hunt',
      head: 'Bounty · ' + credits(lead.bounty),
      title:
        lead.stage === 'away'
          ? 'Take Aurora to ' + lead.name
          : lead.stage === 'fixed'
            ? 'Bring in the raiders at ' + lead.name
            : 'Sweep ' + lead.name + ' for the raiders',
      say: huntWord(lead) + '. ' + plural(lead.hulls, 'hull') + ' at large.',
      call: { word: 'Open the contract', deed: { to: 'hunts', world: lead.world } },
    };
  if (d.refuel && s.liveFuel < LOW_FUEL * TANK_CAPACITY)
    return {
      kind: 'fuel',
      head: 'Propellant low',
      title: 'Fill the tanks',
      say: Math.round((100 * s.liveFuel) / TANK_CAPACITY) + '% aboard. Most worlds need more than that.',
      call: { word: 'Refuel', deed: { to: 'refuel' } },
      other: { word: 'Set a course', deed: { to: 'destinations' }, hold: holds.course },
    };
  if (s.freeFlight)
    return {
      kind: 'open',
      head: 'Off her berth at ' + worldName(d, s.reference),
      title: 'Bring Aurora in to a station',
      say: 'Her craft, her cargo and her tanks are worked from a berth.',
      call: { word: 'Choose a station', deed: { to: 'destinations' }, hold: holds.course },
    };
  return {
    kind: 'open',
    head: s.here ? 'At ' + worldName(d, s.here) : 'Standing by',
    title: 'Choose where to go next',
    say: 'Pick a world, or one of its stations and ships. Or start an operation below.',
    call: { word: 'Set a course', deed: { to: 'destinations' }, hold: holds.course },
  };
}

function running(d: OperationsDesk): Running[] {
  const { status: s, story } = d;
  const now = s.voyage.elapsed;
  const { industry } = s;
  const rows: Running[] = [];
  const course = flying(d);
  if (course)
    rows.push({
      id: 'course',
      kind: 'course',
      name: 'Course to ' + bound(d, course),
      note: 'Aurora',
      left: course.arrival - now,
      share: share(course.arrival - now, course.arrival - course.departure),
      deed: { to: 'course' },
    });
  for (const op of story?.work.under ?? [])
    rows.push({
      id: 'work/' + op.n,
      kind: 'ships',
      name: op.name,
      note: list(op.ships) + ' · ' + op.claim,
      left: op.left,
      share: op.share,
      deed: { to: 'story', page: 'Assignments' },
    });
  const closing = story?.fleet.ships.filter((ship) => ship.state === 'joined' && ship.left) ?? [];
  if (closing.length)
    rows.push({
      id: 'ships',
      kind: 'ships',
      name: closing.length === 1 ? closing[0].name + ' on her way' : plural(closing.length, 'ship') + ' on their way',
      note: closing.length === 1 ? closing[0].where : list(closing.map((ship) => ship.name)),
      left: Math.max(...closing.map((ship) => ship.left ?? 0)),
      deed: { to: 'story', page: 'Task force' },
    });
  for (const zone of story?.recon?.zones ?? [])
    if (zone.state === 'outbound')
      rows.push({
        id: 'drone/' + zone.id,
        kind: 'drone',
        name: 'Drone to ' + zone.name,
        note: 'Reports as it arrives',
        left: zone.left,
        share: zone.flown,
        deed: { to: 'story', page: 'Orders' },
      });
  const lead = d.hunts?.lead;
  if (lead?.stage === 'sweeping')
    rows.push({
      id: 'sweep',
      kind: 'sweep',
      name: 'Sweep of ' + lead.name,
      note: credits(lead.bounty) + ' bounty',
      left: lead.fix.left,
      share: lead.fix.progress,
      deed: { to: 'hunts', world: lead.world },
    });
  industry.local.runs.forEach((run, i) => {
    const site = siteOf(run.site);
    const fix = gatherFix(run, now);
    rows.push({
      id: 'local/' + i,
      kind: 'craft',
      name: craftSpecs[run.craft].name + ' · ' + (site?.name ?? run.site),
      note: craftNote(run.craft, run.kg, run.repeat, site && materials[site.material].name),
      left: fix.home,
      share: share(fix.home, fix.total),
      deed: { to: 'economy', tab: 'Resources' },
    });
  });
  if (industry.sorties.length) {
    const fields = beltFields(s.voyage.epoch);
    industry.sorties.forEach((run, i) => {
      const total = 2 * run.leg + run.work;
      const left = Math.max(0, run.depart + total - now);
      const field = fields[run.field];
      const lode = run.deposit === undefined ? undefined : field?.deposits[run.deposit];
      rows.push({
        id: 'belt/' + i,
        kind: 'craft',
        name: craftSpecs[run.craft].name + ' · ' + (field?.name ?? 'Belt'),
        note: craftNote(run.craft, run.kg, run.repeat, lode && materials[lode.material].name),
        left,
        share: share(left, total),
        deed: { to: 'industry', tab: 'Prospecting' },
      });
    });
  }
  for (const run of d.fleet.haulage.runs)
    rows.push({
      id: 'haul/' + run.id,
      kind: 'cargo',
      name: run.terms.goods + ' to ' + (stationOf(run.terms.to)?.name ?? run.terms.to),
      note: 'Pays ' + credits(run.terms.pay),
      left: Math.max(0, run.end - now),
      share: share(run.end - now, run.end - run.start),
      deed: { to: 'economy', tab: 'Cargo jobs' },
    });
  industry.bays.forEach((job, i) => {
    if (!job) return;
    rows.push({
      id: 'bay/' + i,
      kind: 'bay',
      name: recipes[job.recipe].name,
      note: 'Bay ' + (i + 1),
      left: job.left,
      share: share(job.left, job.total),
      deed: { to: 'industry', tab: 'Fabrication' },
    });
  });
  // What finishes first is read first, after the course she is on.
  return rows.sort((a, b) => Number(b.kind === 'course') - Number(a.kind === 'course') || a.left - b.left);
}
function craftNote(craft: 'scout' | 'harvester', kg?: number, repeat?: boolean, material?: string) {
  if (craft === 'scout') return 'Survey';
  return (
    (kg ?? 0).toLocaleString('en-US') +
    ' kg' +
    (material ? ' of ' + material.toLowerCase() : '') +
    (repeat ? ' · repeats' : '')
  );
}

function offers(d: OperationsDesk): Offer[] {
  const { status: s, story, hunts, holds } = d;
  const { industry } = s;
  const here = s.here && worldName(d, s.here);
  const work = s.here ? worldWork(s.here, industry, d.fleet, s.voyage.elapsed) : undefined;
  const craft = ready(industry, 'harvester') + ready(industry, 'scout');
  const bays = industry.bays.filter((bay) => !bay).length;
  const berth = here
    ? undefined
    : s.freeFlight
      ? 'Aurora is off her berth. Dock at a station at ' + worldName(d, s.reference) + ' first.'
      : 'Her craft and cargo are worked from a berth. She is under way.';
  // On a course already, the next one starts where it ends.
  const course = flying(d);
  const bounty = hunts?.cards.find(card => card.stage === 'fixed');
  const live = story?.raid ? 'First Command · Defend the claim' : bounty ? 'Contract · ' + bounty.name : undefined;
  // A raid, a signal or a fight comes before a plan, and the plan holds the clock.
  const planned = s.planning && (story?.raid || story?.signals.length || d.fight);
  const rows: Offer[] = [
    planned
      ? {
          id: 'course',
          name: 'Course to ' + (s.onward?.name ?? s.plot?.name ?? worldName(d, s.target)),
          note: 'Planned. The clock is held for it',
          word: 'Fly or cancel',
          deed: { to: 'course' },
        }
      : {
          id: 'course',
          name: course ? 'Plan the next leg' : 'Set a course',
          note: course ? 'From ' + worldName(d, course.target) + ', once she is there' : 'Worlds, stations and ships',
          word: 'Destinations',
          deed: { to: 'destinations' },
          hold: holds.course,
        },
  ];
  if (d.refuel)
    rows.push({
      id: 'refuel',
      name: 'Refuel',
      note: Math.round((100 * s.liveFuel) / TANK_CAPACITY) + '% aboard',
      word: 'Fill the tanks',
      deed: { to: 'refuel' },
    });
  if (story && !story.complete) {
    const joined = story.fleet.ships.filter((ship) => ship.state === 'joined');
    const free = joined.filter((ship) => !story.work.hold[ship.id]).length;
    rows.push({
      id: 'force',
      name: 'Command the task force',
      note: joined.length
        ? plural(joined.length, 'ship') + ' · ' + formations[story.fleet.formation].name
        : plural(story.fleet.room, 'place') + ' to fill',
      word: joined.length ? 'Formation' : 'Choose ships',
      deed: { to: 'story', page: 'Task force' },
    });
    rows.push({
      id: 'assign',
      name: 'Send ships on assignment',
      note: plural(story.work.postings.length, 'posting') + ' · ' + plural(free, 'ship') + ' free',
      word: 'Assign',
      deed: { to: 'story', page: 'Assignments' },
      hold: !story.workOpen
        ? 'The companies ask for ships once a claim at Ceres has its stores.'
        : (story.work.shut ??
          (!story.work.postings.length
            ? 'Nothing is asked for just now.'
            : !free
              ? 'Every ship is busy or under repair.'
              : undefined)),
    });
  } else if (!story)
    rows.push({
      id: 'force',
      name: 'First Command',
      note: 'Story · Raise a task force and defend Ceres',
      word: 'Briefing',
      deed: { to: 'story' },
    });
  rows.push(
    {
      id: 'gather',
      name: 'Mine and gather',
      note: work
        ? plural(work.sites.length, 'site') + ' at ' + here + ' · ' + craft + ' craft ready'
        : 'Sites round a world',
      word: 'Send craft',
      deed: { to: 'economy', tab: 'Resources' },
      hold:
        berth ??
        (!work?.sites.length ? 'No site is known at ' + here + '.' : !craft ? 'Every craft is out.' : undefined),
    },
    {
      id: 'haul',
      name: 'Haul cargo',
      note: work ? plural(work.jobs.count, 'job') + ' · best pays ' + credits(work.jobs.best) : 'Jobs between stations',
      word: 'Cargo runs',
      deed: { to: 'economy', tab: 'Cargo jobs' },
      hold: berth ?? (!work?.jobs.count ? 'No cargo is posted at ' + here + '.' : undefined),
    },
    {
      id: 'fabricate',
      name: 'Fabricate',
      note: bays
        ? plural(bays, 'bay') + ' idle'
        : 'Bays full' + (industry.queue.length ? ' · ' + industry.queue.length + ' queued' : ''),
      word: bays ? 'Start a job' : 'Queue a job',
      deed: { to: 'industry', tab: 'Fabrication' },
    },
    {
      id: 'hunt',
      name: 'Hunt raiders',
      note: hunts?.inHand
        ? plural(hunts.inHand, 'contract') + ' in hand'
        : plural(hunts?.onOffer ?? 0, 'bounty', 'bounties') + ' posted',
      word: hunts?.inHand ? 'Open' : 'See bounties',
      deed: { to: 'hunts' },
      hold: hunts?.inHand || hunts?.onOffer ? undefined : 'The lanes are quiet. No bounty is posted.',
    },
    {
      id: 'jobs',
      name: d.mission ? 'Station job' : 'Station jobs',
      note: d.mission?.name ?? 'Courier, freight and rescue work',
      word: d.mission?.ready ? 'Review' : d.mission ? 'Mission' : 'Station board',
      deed: { to: 'jobs' },
    },
    {
      id: 'orders',
      name: 'Fleet orders',
      note: 'Direct the ships near her',
      word: 'Take command',
      deed: { to: 'fleet' },
      hold: d.muster ? undefined : (holds.battle ?? 'The ships are in a fight. Give orders from the battle.'),
    },
    {
      id: 'battle',
      name: 'Battle stations',
      note: d.fight ?? live ?? d.drill + ' · Training only',
      word: d.fight ? 'Return' : live ? 'Engage' : 'Practice',
      deed: story?.raid ? {to:'go', where:'battle'} : { to: 'battle' },
      hold: story?.raid ? holds.go('battle') : holds.battle,
    },
  );
  return rows;
}

// Two buttons that lead to the same place, whichever way they are put.
function plain(deed: Deed): string {
  if (deed.to === 'go')
    switch (deed.where) {
      case 'resources':
        return plain({ to: 'economy', tab: 'Resources' });
      case 'fabricate':
        return plain({ to: 'industry', tab: 'Fabrication' });
      case 'battle':
        return plain({ to: 'battle' });
      case 'operations':
        return plain({ to: 'story', page: 'Assignments' });
      case 'fleet':
      case 'formation':
        return plain({ to: 'story', page: 'Task force' });
    }
  return JSON.stringify(deed);
}

export function operationsPicture(d: OperationsDesk): OperationsPicture {
  const next = nextStep(d);
  next.why = sentence(next.call.hold);
  // The button that stands out is one that can be pressed.
  if (next.call.hold && next.other && !next.other.hold) [next.call, next.other] = [next.other, next.call];
  // What the card at the head already asks for is not asked for twice.
  const asked = [next.call, next.other].filter((call) => call && !call.hold).map((call) => plain(call!.deed));
  const rest = offers(d).filter((offer) => !asked.includes(plain(offer.deed)));
  const open = rest.filter((offer) => !offer.hold);
  // Surface the two starting points only on an otherwise free deck.
  if (!d.story && !d.fight && !d.mission && !d.hunts?.inHand && !flying(d)) {
    const first = (row: Offer) => Number(row.id === 'battle' || row.id === 'force');
    open.sort((a, b) => first(b) - first(a));
  }
  return {
    next,
    running: running(d),
    open,
    shut: rest.flatMap((offer) => (offer.hold ? [{ ...offer, hold: sentence(offer.hold) }] : [])),
  };
}

/** Where Aurora is, in a few words. */
export function whereabouts(s: Pick<OperationsDesk['status'], 'bodies' | 'freeFlight' | 'here' | 'reference'>) {
  const name = s.bodies.find(({ body }) => body.id === (s.here ?? s.reference))?.body.name ?? s.reference;
  return s.here ? 'at ' + name : s.freeFlight ? 'off her berth at ' + name : 'under way';
}

/** What the board would say in a word or two, for its tab. */
export function operationsWord(picture: Pick<OperationsPicture, 'next' | 'running'>) {
  switch (picture.next.kind) {
    case 'raid':
      return 'Raid';
    case 'signal':
      return 'Signal';
    case 'fight':
      return 'Battle';
    case 'course':
      return 'Plotting';
    default:
      return picture.running.length ? picture.running.length + ' active' : 'Ready';
  }
}
