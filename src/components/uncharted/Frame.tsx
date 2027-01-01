import { For, Show, createEffect, createMemo, createSignal, flush, onSettled } from 'solid-js';
import { gaugeReading } from './gauge-reading';
import { ShipKey, StationFan, type AdmiralSheet, type FanStation } from '~/components/ship/AdmiralDock';
import { DeckIcon } from '~/components/ship/deck-icons';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { Glyph } from '~/components/ui/icons';
import { stockKg } from '~/lib/uncharted/bench';
import { built } from '~/lib/uncharted/engine-room';
import { engineWord, roundsWord, waitsAft } from '~/lib/uncharted/engine-desk';
import { answerHum, heardHum, humCard, humNews, type HumChoice } from '~/lib/uncharted/hum';
import { busyStep, ceresStep, craftOut, doStep, longLeg, payday, phobosYardAdvice, pipStop, rockWork, stepKit, stepName, type Step } from '~/lib/uncharted/belt-advice';
import { recall } from '~/lib/uncharted/claims';
import { errandName, findsAt, regionsHere, survey } from '~/lib/uncharted/prospecting';
import { growthUnit, nextStep as nextGrowth, people, stationNames, wagesPerDay } from '~/lib/uncharted/crew';
import { accepting, convoyReminder, escort, inFormation, launching } from '~/lib/uncharted/convoys';
import { fares } from '~/lib/uncharted/fares';
import { isBeltPlace, seenKm, standAt } from '~/lib/uncharted/belt-chart';
import { clustersAt, looking, lookHold, reachHere, startLook } from '~/lib/uncharted/belt-scout';
import { reachStep, scoutLure, type ScoutStep } from '~/lib/uncharted/scout-advice';
import type { RailStop } from '~/engine/admiral-zoom';
import { mooredAt, spotName, type WayStation } from '~/lib/uncharted/anchorages';
import { answerSignal, cameAboard, castOffHold, hoursLeft, massOf, wentAshore } from '~/lib/uncharted/game';
import { goodsNames, usedPods } from '~/lib/uncharted/goods';
import { berthFee, crossingSupplies, daysAboard, gentlerCrossing } from '~/lib/uncharted/harbour';
import { fuelFor } from '~/lib/flight/fuel';
import { board as jobsAt, forHere, freeCabins, nextStep, payOf, settlement } from '~/lib/uncharted/jobs';
import { collectPay, warnings } from '~/lib/uncharted/outposts';
import { visitHold } from '~/lib/uncharted/rock-site';
import { isStationDoor, stationAt, type Door } from '~/lib/uncharted/stations';
import { officeName, ownerAt } from '~/lib/uncharted/owners';
import { procurement } from '~/lib/uncharted/procurement';
import { chapterOf, firstBriefing, leaveStory, nextOrder, orders, readCard, unread } from '~/lib/uncharted/story';
import { chapters, type Order } from '~/lib/uncharted/story-script';
import { berthing, marsOffer, moonArrival, moonFlight, phobosFreight, turnCall, turnOnWord } from '~/lib/uncharted/shakedown';
import { desk, desks } from '~/lib/uncharted/desks';
import { placeName, townOn, towns } from '~/lib/uncharted/towns';
import { HeatReading } from './HeatReading';
import { AskCard, Ways, type Way } from './AskCard';
import { HuntOrbit } from './HuntOrbit';
import { Jumpers } from './Jumpers';
import { LIMP_HULL } from '~/lib/uncharted/raiders';
import { RaiderOrbit } from './RaiderOrbit';
import { OrbitSensors } from './OrbitSensors';
import { installedParts } from '~/lib/uncharted/equipment';
import { showHeat, showPier, showWindfall } from '~/engine/uncharted/windfall-look';
import { hunted, radiatorLook } from '~/lib/uncharted/hunt';
import { engineHeat } from '~/lib/uncharted/thermal';
import { guestsAt } from '~/lib/uncharted/lounge';
import { jointJob, partnerHulls } from '~/lib/uncharted/partners';
import { cradleLooks } from './cradle-look';
import { cr, DAY, daysOf, type Game, type LookKind } from '~/lib/uncharted/types';
import { podWords, stowage } from '~/lib/uncharted/pods';
import { depts, figure, lines, sheet, tierOf, valueOf } from '~/lib/uncharted/upgrades';
import { Portrait } from './art';
import { Advisor, Pip, StoryCard, tipWord } from './Pip';
import { portStep } from '~/lib/uncharted/port-step';
import { plottedDelivery, previewDestination, reviewingOrder, voyageMark } from './course';
import { PortClock } from './PortFooter';
import { led, progress, quiet } from '~/lib/uncharted/moments';
import { portStop } from '~/lib/uncharted/port-clock';
import { ShipStatus } from './ShipStatus';
import { Icon } from './icons';
import { day, stepInside, tonnes, usePlay, type BoardId, type Ui } from './play';
import { Town } from './Town';
import { rumourTarget } from '~/lib/uncharted/destinations';
import { callers, captainOf, orbitName } from '~/lib/uncharted/captains';
import { incomingHail } from '~/lib/uncharted/hails';
import { HailCard, Radio } from './Hails';
import { workWaiting } from './station-pods';
import { BuoyPod, OrbitPods, ReachPods, StationPods } from './StationPods';
import { BeltBoard } from './BeltBoard';
import { CourseKey } from './CourseKey';
import { alongside, Bridge, DockKey, localStops, orbitOf } from './Bridge';
import { BoardBlank, BoardHead, boardFaces } from './BoardHead';
import { NearBoard } from './NearBoard';
import { PurseBoard } from './PurseBoard';
import { RestartCard, Settings } from './Settings';
import './uncharted.css';
import { PortWork, ShuttleWork } from './Earnings';
import { Moments } from './Moments';
import { ProspectDesk } from './ProspectDesk';
import { EngineeringDesk, HumPage } from './EngineeringDesk';
import { deskRocks } from '~/lib/uncharted/prospect-desk';
import { dronesOut } from '~/lib/uncharted/soundings';
import { BeltView } from './BeltView';
import { RockVisit } from './RockVisit';
import { ShuttleWatch } from './ShuttleWatch';
import { WayServices } from './WayStation';
import { shuttleHold, shuttleOffers } from '~/lib/uncharted/shuttle';
import { flying, runsOf } from '~/lib/uncharted/shuttle-roster';
import './bridge.css';
import './flow.css';

// The frame of the Uncharted page on the shared deck. It stands where
// Admiral's dock stands and in the same shape: the chart's tools at the top,
// a tab on the left edge, the ashore and course keys in the corner, and the
// ship's key with its fan of stations in the middle. The key and the fan are
// the deck's own parts. Her boards and shore counters share the chart.

/** One of the ship's own boards on the inner ring. */
const ship = (key: BoardId, title: string, shortcut?: string): FanStation<BoardId> =>
  ({ key, label: boardFaces[key].name, title, ink: boardFaces[key].ink, icon: () => boardFaces[key].icon(24), shortcut });
/** The stations of the fan, left to right along its arc. Navigation sits beside Helm. */
const stations: FanStation<BoardId | 'helm' | 'navigation'>[] = [
  { key: 'helm', label: 'Helm', title: 'Take the helm', ink: '#d8d5ce', icon: 'helm', shortcut: 'H' },
  { key: 'navigation', label: 'Navigation', title: 'Plot a course', ink: '#87f0c4', icon: () => <Glyph name="compass" size={24} /> },
  ship('engine', 'The engine room, the bench and what can be built'),
  ship('ship', 'Ship status, papers, decks and equipment'),
  ship('crew', 'Officers, hands and wages'),
  ship('ledger', 'The purse and the ledger', 'E'),
  ship('log', 'The story, what you heard and the ship’s log', 'M'),
];
/** Aurora's boards, asked for by a key or a link, and the board of hers that answers. */
const answer: Partial<Record<AdmiralSheet, BoardId>> = {
  operations: 'near',
  fleet: 'crew',
  economy: 'ledger',
  story: 'log',
  threats: 'ship',
  contracts: 'jobs',
  helm: 'ship',
};
interface Tab { key: BoardId; word: string; ink: string; count?: number; first?: boolean }
/** A count with its noun: 1 patch plate, 2 patch plates. */
const some = (n: number, one: string) => n + ' ' + one + (n === 1 ? '' : 's');
const worldName = (world: string) => townOn(world)?.name ?? spotName(world);

/** The ways off the deck: ashore to a town or one of its places, and to wherever an order is done. */
function useWays(deck: () => DeckFrame, ui: () => Ui) {
  const { game, act, change, now, fuel, skipOn, watchOn, listen, plot, workOn, last } = usePlay(deck, ui);
  const town = () => game().call?.town;
  function ashore(place?: Door) {
    const here = town();
    if (!here) return deck().tell('She lies at no port. A town is reached from a berth.');
    ui().watch(undefined);
    ui().setSaid('');
    const door = place && (isStationDoor(place) || towns[here].places.includes(place)) ? place : undefined;
    ui().setPlace(door);
    const landing = !ui().ashore();
    if (landing || door) change((game) => {
      const g = landing ? wentAshore(game) : game;
      return door && !isStationDoor(door) ? stepInside(g, door) : g;
    });
    ui().setAshore(true);
  }
  function go(order: Order) {
    // Under way the sheet shows the course she is on. At a berth it is laid to where the story points.
    if (order.go === 'course') {
      const target = order.to && game().inPort && order.to !== game().world ? order.to : undefined;
      const port = townOn(target);
      if (port) return plot(port.id);
      ui().setBoard(undefined);
      return target ? deck().course(target) : deck().change('course');
    }
    if (order.go === 'ship' || order.go === 'engine' || order.go === 'belt') return ui().setBoard(order.go);
    if (!order.go) return deck().tell(order.hint);
    if (order.at && order.at !== town()) return deck().tell(order.hint + ' That is at ' + towns[order.at].name + '.');
    ashore(order.go === 'town' ? undefined : order.go);
  }
  /** What the key that does an order says. */
  function goWord(order: Order) {
    if (order.go === 'course') return order.to && game().inPort && order.to !== game().world ? 'Plot ' + worldName(order.to) : 'Course';
    if (order.go === 'ship') return 'Ship';
    if (order.go === 'engine') return 'Go aft';
    if (order.go === 'belt') return 'Belt';
    const here = town();
    if (!order.go) return 'Hint';
    if (!here || (order.at && order.at !== here)) return 'Where';
    return order.go !== 'town' && towns[here].places.includes(order.go) ? placeName(towns[here], order.go) : 'Go ashore';
  }
  const where = () => {
    const g = game();
    if (g.call) return 'Berthed at ' + towns[g.call.town].name;
    const status = deck().status();
    const flight = status.passage;
    if (flight?.to.startsWith('fleet/')) {
      if (flight.state === 'keeping') return (flight.hardDock ? 'Docked with ' : 'Alongside ') + flight.name;
      return (flight.hardDock ? 'Docking with ' : 'Meeting ') + flight.name;
    }
    const to = status.course && status.course.arrival > now() ? status.course.target : undefined;
    if (to) return 'Bound for ' + worldName(to) + ' · ' + hoursLeft(status.course!.arrival - now()) + ' to go';
    const stop = mooredAt(g);
    if (stop) return 'Moored at ' + stop.name;
    const reach = reachHere(g);
    if (reach) return 'At the buoys of ' + reach.name;
    return g.inPort ? 'Lying at ' + (g.world ?? 'a world') + ', where there is no port' : 'Under way';
  };
  // The advisor offers this move on the deck.
  const buyer = createMemo(() => {
    const g = game(), here = g.call?.town;
    if (!here || !g.hold.some(lot => !lot.job)) return;
    const owner = stationAt(here, deck().status())?.owner ?? ownerAt(here);
    const order = procurement(g, here, owner).orders.find(o => !o.hold);
    if (order) return { owner, order };
  });
  const far = createMemo((): Step | undefined => {
    const g = game();
    if (g.call?.town !== 'phobos-yard') return ceresStep(g);
    const tip = phobosYardAdvice(g, undefined, fuel(), () => jobsAt(g, 'phobos-yard', fuel()));
    // Ready to leave: the course to Ceres is offered like any other.
    return tip?.door && tip.door !== 'aboard' ? { at: tip.door, text: tip.text, lead: tip.text, pick: tip.pick } : undefined;
  });
  /** On the first crossing she hangs at the turn until the captain gives the word. */
  const turn = createMemo(() => {
    const { course, paused, planning } = deck().status();
    if (!course || course.passage || !paused || planning || deck().preview() || !turnOnWord(game()) || Math.abs(now() - course.flip) >= 1) return;
    return {
      label: 'Turn her round', title: 'Turn the ship, engines first', hint: turnCall,
      run: () => { ui().setBoard(undefined); deck().watchShip(); deck().pause(false); },
    };
  });
  /** On the long belt: look, survey what was found, and leave while the stores last. */
  const scout = (step: ScoutStep) => ({
    label: step.label, title: step.title, hint: step.hint, skip: step.does === 'skip',
    run: () => {
      const ask = reachStep(game(), fuel()) ?? step;
      if (ask.does === 'skip') return skipOn();
      if (ask.does === 'board') return ui().setBoard('belt');
      if (ask.does === 'look') { if (!act((g) => startLook(g, ask.kind!), true)) deck().tell(last()); }
      if (ask.does === 'survey') { if (!act((g) => survey(g, ask.pick!), true)) deck().tell(last()); }
      ui().setBoard(undefined);
      ui().visit(undefined);
      ui().showBelt(ask.place ?? game().world);
    },
  });
  /** At a way station: what she needs first, then the way on. */
  const atBuoy = (g: Game, stop: WayStation) => {
    const services = () => ui().setBoard('way');
    if (g.busy) return {
      label: 'Skip ahead', title: g.busy.what, skip: true, hint: g.busy.what + ', ' + hoursLeft(g.busy.until - now()) + ' to go.', run: skipOn,
    };
    const { tankKg, provisionsDays } = sheet(g);
    if (fuel() < 0.9 * tankKg || daysAboard(g) < Math.min(20, provisionsDays / 2)) return {
      label: 'Services', title: 'Fill up at ' + stop.name, hint: stop.word + ' Fuel is ' + cr(stop.fuelPerTonne) + ' a tonne.', run: services,
    };
    if (stop.repair && g.hull < sheet(g).hullPoints) return {
      label: 'Services', title: 'Mend the hull at ' + stop.name, hint: 'There is a slip free, Captain. ' + cr(stop.repair) + ' a point.', run: services,
    };
    const job = g.jobs.find((j) => j.loaded && !j.recipient);
    if (job) return {
      label: 'Plot course', title: 'Plot a course to ' + towns[job.to].name,
      hint: 'We’re filled up, and ' + towns[job.to].name + ' is waiting for its delivery.', run: () => plot(job.to),
    };
    const scouting = reachStep(g, fuel());
    if (scouting) return scout(scouting);
    return { label: 'Navigation', title: 'Choose where to go next', hint: stop.word, run: () => { ui().setBoard(undefined); deck().destinations(); } };
  };
  const action = createMemo(() => {
    const g = game();
    const here = g.call?.town;
    if (turn()) return turn();
    const stop = mooredAt(g);
    if (stop) return atBuoy(g, stop);
    const scouting = reachStep(g, fuel());
    if (scouting) return scout(scouting);
    if (runsOf(g).length || !here) return;
    if (g.busy && !forHere(g).length) return {
      label: 'Skip ahead', title: g.busy.what, skip: true, hint: pipStop(g)?.past ? busyStep(g)!.text : g.busy.what + ', ' + hoursLeft(g.busy.until - now()) + ' to go. All hands are on it.',
      run: skipOn,
    };
    const reserved = g.convoy;
    const reminder = convoyReminder(g);
    if (reserved && reminder && !accepting(reserved, g.at)) {
      if (reserved.from !== here) return { label: 'Return to port', title: 'Return to muster', hint: reminder, run: () => plot(reserved.from) };
      if (launching(reserved, g.at)) return { label: 'Plot convoy course', title: 'Review protected departure', hint: reminder, run: () => plot(reserved.to) };
      return { label: 'Convoy', title: 'Check reservation', hint: reminder + ' Skip ahead to departure.', run: () => ui().setBoard('near') };
    }
    const report = firstBriefing(g, deck().status().plot?.name);
    if (report) return { label: report.door === 'jobs' ? 'Job board' : 'Harbour office', title: 'Go ashore at Highport', hint: report.hint, run: () => ashore(report.door) };
    const due = moonArrival(g);
    if (due) return {
      label: 'Job board', title: 'Go ashore at Shackleton Port',
      hint: `Welcome to the Moon, Captain. ${due.jobs.length === 2 ? 'Both jobs are' : 'Our delivery is'} here${due.late ? ', if not on time' : ' on time'}. Hand over at the job board and we’re ${cr(due.pay)} richer.`,
      run: () => ashore('jobs'),
    };
    const brought = forHere(g), pay = cr(brought.reduce((sum, j) => sum + settlement(g, j).total, 0));
    if (brought.length) return {
      label: 'Job board', title: 'Collect ' + pay + ' at the job board',
      hint: 'Here we are, Captain: ' + towns[here].name + '. I’ve checked the manifest, and ' + (brought.some(j => j.pods) ? 'nothing fell off.' : 'everybody is still aboard.') + ' Let’s collect our ' + pay + '.',
      run: () => ashore('jobs'),
    };
    // What the ground earned while she was away, before anybody asks for money.
    const sold = payday(g);
    if (sold) return {
      label: 'Collect ' + cr(sold.cr), title: 'Collect ' + cr(sold.cr) + ' from our ground', hint: sold.text,
      run: () => { if (act(collectPay)) deck().tell(last()); },
    };
    // Past the Moon Pip knows the next step at Phobos Yard and at Occator, and says the same here as ashore.
    const step = far();
    const sale = buyer();
    // Parts that are aboard for work on her rock go into the rock first: a room asks for goods that somebody here always wants to buy.
    if (sale && !Object.keys(stepKit(step)).length) return {
      label: officeName(sale.owner), title: 'Supply ' + sale.owner.name,
      hint: sale.owner.name + ' offers ' + cr(sale.order.total) + ' for our ' + goodsNames[sale.order.goods].toLowerCase() + '. We can sell at the office.',
      run: () => ashore('office'),
    };
    if (step) return {
      label: step.at === 'aboard' ? rockWork(step) ?? (step.move ? 'Belt' : stepName(g, step)) : stepName(g, step),
      title: step.at === 'aboard' ? stepName(g, step) : 'Go ashore: ' + stepName(g, step),
      skip: step.at === 'aboard' && !step.move,
      hint: step.at === 'aboard' ? step.text : step.lead,
      run: () => {
        const ask = far();
        if (!ask) return;
        if (ask.at !== 'aboard') return ashore(ask.at);
        // The drones are sent from the desk, and heard there.
        if (ask.move === 'sound') return void ui().setProspect(ask.pick);
        if (!ask.move && dronesOut(g)?.rock === ask.pick && listen()) return;
        // Waiting for something on a rock in sight is done on the rock.
        if (!ask.move && (ask.pick && !visitHold(g, ask.pick) ? watchOn(ask.pick) : skipOn())) return;
        // On a rock in sight the work begins at once, and the main view goes there.
        if (rockWork(ask)) {
          if (!workOn(ask.pick!, (game) => doStep(game, ask))) deck().tell(last());
          return;
        }
        ui().setBoard('belt');
      },
    };
    const waiting = g.jobs.find((j) => !j.loaded && j.from === here);
    if (waiting) return { label: 'Job board', title: 'Load ' + waiting.title, hint: 'We’re still waiting on a load for ' + towns[waiting.to].name + '. Let’s check the job board.', run: () => ashore('jobs') };
    // Work first, the bill after it. Pip has the run to Mars ready for whoever comes away from the Moon empty.
    const mars = marsOffer(g, undefined, () => jobsAt(g, here, fuel()));
    if (mars) return { label: 'Job board', title: 'Go ashore to the job board', hint: mars.text, run: () => ashore('jobs') };
    if (!g.call!.berthPaid || Math.round(g.owed) > g.purse) {
      const due = !g.call!.berthPaid ? berthFee(g, here) : Math.round(g.owed);
      // Ashore Pip looks for the next load first. He says the same here, until there is one aboard or a course is laid.
      const bound = g.jobs.some((j) => j.loaded) || deck().status().planning;
      if (due > g.purse) return { label: 'Earn credits', title: 'Earn ' + cr(due - g.purse) + ' to clear departure', hint: 'Try a local run or look for a job paid in advance.', run: () => ui().setBoard('earn') };
      if (bound) return { label: 'Harbour office', title: (!g.call!.berthPaid ? 'Pay docking fees' : 'Pay the crew') + ' · ' + cr(due), hint: 'We can’t cast off until we settle up at the harbour office.', run: () => ashore('harbour') };
    }
    if (g.hull <= LIMP_HULL && towns[here].places.includes('yard')) return { label: 'Shipyard', title: 'Repair the hull', hint: castOffHold(g), run: () => ashore('yard') };
    // She was sent out on purpose: wait for her, rather than call her in.
    const out = craftOut(g);
    if (out) return { label: 'Skip ahead', title: 'Wait for the craft', skip: true, hint: out, run: skipOn };
    const planned = plottedDelivery(deck());
    if (planned) return {
      label: 'Review course', title: 'Review the course to ' + planned.port,
      hint: planned.late ? 'We’d reach ' + planned.port + ' ' + planned.margin + '. Let’s look for a faster course before we leave.'
        : 'Our course is laid, Captain. It brings us to ' + planned.port + ' ' + planned.margin + '.',
      run: () => { ui().setBoard(undefined); deck().change('course'); },
    };
    const freight = phobosFreight(g);
    const job = freight ?? g.jobs.find((j) => j.loaded);
    if (job?.recipient && job.to === here) {
      const captain = captainOf(job.recipient);
      if (captain) return { label: 'Jobs', title: 'Hard dock with ' + captain.ship.name, hint: job.title + ' · Open Jobs to plot a course.',
        run: () => ui().setBoard('jobs') };
    }
    if (job) {
      const { fuelKg, minimum: days } = crossingSupplies(g, here, job.to);
      if (fuel() < fuelKg || daysAboard(g) < days) {
        return {
          label: 'Harbour office', title: 'Stock up for ' + towns[job.to].name,
          hint: 'I’d allow ' + fuelKg.toLocaleString('en-US') + ' kg of fuel and ' + daysOf(days) + ' of stores. Let’s visit the harbour office.',
          run: () => ashore('harbour'),
        };
      }
      return {
        label: 'Plot course', title: 'Plot a course to ' + towns[job.to].name,
        hint: freight ? 'Tanks and lockers are full, Captain. Let’s lay our course for Phobos Yard.'
          : here === 'phobos-yard' && job.to === 'occator' && g.story?.chapter === 4 ? 'Plot Occator Exchange at Ceres. The food has a deadline, and the tomatoes have opinions.'
          : 'We’re ready for ' + towns[job.to].name + ', Captain. The delivery is due in ' + daysOf(Math.max(0, Math.floor(job.days - (g.at - job.taken) / DAY))) + '.',
        run: () => plot(job.to),
      };
    }
    const lure = scoutLure(g);
    if (lure) return scout(lure);
    const tip = portStep(g, undefined, fuel(), () => jobsAt(g, here, fuel()));
    // On her own account the next job comes first. The wishes in the log wait for a day with nothing else to do.
    const order = g.story?.chapter === 8 && tip.board !== 'navigation' ? undefined : nextOrder(g);
    if (order && (!order.at || order.at === here)) return { label: goWord(order), title: order.text, hint: order.hint, run: () => go(order) };
    return { label: tipWord(tip, here), title: tip.title, hint: tip.text, skip: tip.skip, run: () => {
      if (tip.skip) { skipOn(); return; }
      if (tip.course) return plot(tip.course);
      if (tip.board === 'navigation') return deck().destinations();
      if (tip.board) return ui().setBoard(tip.board);
      ashore(tip.local ? 'jobs' : tip.door === 'aboard' ? undefined : tip.door);
      if (tip.local) ui().setJobView('local');
    } };
  });
  /** The long belt in the main view: at a place, or else where she is bound or lies. Close, it opens beside the buoys. */
  function openBelt(place?: string, close = false) {
    ui().setBoard(undefined);
    ui().visit(undefined);
    const { course } = deck().status(), bound = course && course.arrival > now() ? course.target : game().world;
    ui().showBelt(place ?? (isBeltPlace(bound) ? bound : 'ceres'), close);
  }
  return { ashore, go, goWord, where, plot, action, turn, buyer, far, openBelt };
}

export function Dock(props: { deck: DeckFrame; ui: Ui }) {
  const { game, act, fuel, last, now } = usePlay(() => props.deck, () => props.ui);
  const ways = useWays(() => props.deck, () => props.ui);
  const message = createMemo(() => {
    const g = game();
    if (!g.hail || !g.inPort || g.meeting || g.signal || unread(g) || props.ui.board() || props.deck.sheet() ||
        props.deck.preview() || props.deck.fan.open() || props.deck.status().passage?.hardDock) return;
    return incomingHail(g);
  });
  const crossing = createMemo(() => {
    const status = props.deck.status();
    const course = status.course;
    if (status.planning || !course || course.passage || course.approach || props.deck.preview()) return;
    const left = course.arrival - now();
    const moon = course.target === 'moon', docking = status.phase === 'braking' && (moon || left < DAY);
    const text = moon ? moonFlight(game(), status.phase, status.destination?.port.name, 1 - left / (course.arrival - course.departure)) : longLeg(game(), status.phase, course.target, left);
    // Engines now brake for half the way, so only the last day of a long leg is an approach. The first crossing is told all the way.
    if (!text) return;
    if (ways.turn()) return { text: turnCall, close: true };
    // On the small jets there is nothing left to choose, and nothing to follow that is not on the screen.
    const jets = docking && props.deck.phaseLabel() === 'Docking';
    return { text: jets ? berthing(course.target) : text, docking: docking && !jets, close: docking || moon, out: status.phase === 'accelerating' };
  });
  createEffect(
    () => game().log,
    (log, previous) => {
      if (!previous) return;
      const entry = log.find(row => row.who === 'Pip');
      if (entry && !previous.includes(entry)) props.deck.tell('Pip · ' + entry.text);
    },
  );
  // Her crossings are watched while Pip leads: from beside her as she leaves, and at her new berth.
  const scene = createMemo(() => {
    const g = game(), status = props.deck.status();
    if (!led(g) || g.meeting || hunted(g) || status.planning || props.deck.preview() || props.ui.board()) return;
    return g.inPort ? 'port' : status.passage ? undefined : status.phase === 'braking' ? 'approach' : 'away';
  });
  createEffect(
    () => ({ now: scene(), onRoute: props.deck.onRoute() }),
    ({ now, onRoute }, last) => {
      const before = last?.now;
      if (!before || now === before) return;
      // The world she leaves is worth a look over the shoulder.
      if (now === 'away' && before === 'port') props.deck.watchShip();
      // Close on the hull the braking burn is the better picture.
      if (now === 'approach' && onRoute) props.deck.watchArrival();
      if (now === 'port') props.deck.watchShip();
    },
  );
  const landed = createMemo(() => !!moonArrival(game()) || !!ways.buyer());
  /** Execute has been pressed, and the clamps are letting go. The game still has her at the berth. */
  const leaving = createMemo(() => {
    const { course, planning, phase } = props.deck.status();
    return !!game().call && !!course && !planning && course.arrival > now() && phase !== 'parked' && phase !== 'arrived';
  });
  const mark = createMemo(() => {
    const status = props.deck.status();
    return voyageMark(props.deck.mark(), status.planning, status.destination?.port);
  });
  // A folded briefing at departure must not silence the arrival report.
  const [choice, setChoice] = createSignal<{ seed: number; ashore: number; view: string; open: boolean }>();
  const convoyPhase = () => {
    const s = game().convoy;
    if (s && !inFormation(game()) && !accepting(s, game().at)) return launching(s, game().at) ? 'depart' : 'muster';
  };
  const view = () => props.deck.preview() ? 'preview' : props.deck.helm.shown() ? 'helm' :
    convoyPhase() ?? (props.deck.status().passage?.state === 'keeping' ? 'alongside' : message() ? 'radio' : landed() ? 'arrival' :
    crossing() ? (crossing()!.close ? 'approach' : crossing()!.out ? 'leaving' : 'crossing') : 'deck');
  // With the room for it Pip reports at every berth. On a phone he leads up to her first base, and waits to be asked after that.
  const roomy = typeof matchMedia !== 'undefined' && matchMedia('(min-width: 900px) and (min-height: 601px)').matches;
  const briefing = createMemo(() => {
    const g = game();
    if (g.meeting || hunted(g) || g.signal || (unread(g) && quiet(g, props.deck.status().phase))) return false;
    if (leaving() && !props.deck.preview()) return false;
    const last = choice();
    if (last?.seed === g.seed && last.ashore === g.tally.ashore && last.view === view()) return last.open;
    if (!props.ui.prefs().pip) return false;
    return !!convoyPhase() || view() === 'arrival' || view() === 'leaving' || view() === 'approach' ||
      // Up to the first base Pip keeps the next step in view at every berth. Folded, he stays folded there.
      (view() === 'deck' && !!g.call && (roomy || led(g)) && !!ways.action());
  });
  // View opens clear of Pip. The card stays up, so the zoom rail above it keeps its length.
  const expanded = createMemo(() => briefing() && !props.ui.board() && !props.deck.sheet() && !props.deck.fan.open());
  const togglePip = () => {
    if (props.ui.board()) props.ui.setBoard(undefined);
    if (props.deck.sheet() || props.deck.fan.open() || props.deck.camera.open()) props.deck.change();
    setChoice({ seed: game().seed, ashore: game().tally.ashore, view: view(), open: !expanded() });
  };
  const toggleCourse = () => {
    props.ui.setBoard(undefined);
    props.deck.change(props.deck.sheet() === 'course' ? undefined : 'course');
  };
  const advice = createMemo(() => {
    if (props.deck.preview()) return {
      label: 'Course', title: 'Review course', hint: 'This is a preview, Captain. We can check the route before we cast off.',
      run: toggleCourse,
    };
    if (leaving()) return { label: 'Course', title: 'View the course', hint: 'The clamps are off, Captain. Junia’s taking us out.', idle: true, run: toggleCourse };
    const captain = alongside(props.deck, false);
    if (captain) return {
      label: 'Nearby', title: 'Ships in this orbit', hint: 'We’re alongside ' + captain.ship.name + '. Choose Hard dock to meet the captain.', idle: true,
      run: () => board('near', false),
    };
    if (message()) return {
      label: 'Answer', title: 'Answer the call', hint: 'A captain is hailing us. Shall I put them through?',
      run: () => board('near', false),
    };
    const turn = ways.turn();
    if (turn) return turn;
    const flight = crossing();
    // Beside the ship it is all there to be seen. From a chart Pip shows the way.
    if (flight?.docking && !props.deck.onShip()) return {
      label: 'Watch docking', title: 'Follow the approach', hint: flight.text,
      run: () => { props.deck.watchArrival(); togglePip(); },
    };
    // A long crossing is when there is time for what waits aft.
    const aft = flight && !flight.docking ? waitsAft(game()) : undefined;
    if (aft) return { label: 'Go aft', title: aft.title, hint: aft.hint, run: () => board('engine', false) };
    if (flight) return { label: 'Course', title: 'View the course', hint: flight.text, idle: true, run: toggleCourse };
    const step = ways.action();
    if (step) return step;
    const g = game();
    const run = runsOf(g)[0];
    const hint = run ? 'The shuttle is out for another ' + hoursLeft(run.until - now()) + '. I’ll track the flight.' :
      g.busy ? g.busy.what + '. Use Skip ahead to reach the next event.' :
      ways.where() + '. ' + (g.inPort ? 'Choose our next destination, Captain.' : 'I’ll keep an eye on our fuel and stores.');
    const reminder = convoyReminder(g);
    return { label: 'Ship', title: 'Ship status', hint: reminder ? reminder + ' ' + hint : hint, idle: true, run: () => board('ship', false) };
  });
  // The chart writes its names and its close-up where Pip’s card is not.
  createEffect(() => expanded() && advice().hint, () => { props.deck.redraw(); });
  const trackOrder = createMemo(() => {
    const status = props.deck.status();
    if (status.passage?.to.startsWith('fleet/')) return;
    const order = nextOrder(game());
    if (order?.go === 'course' && crossing()) return;
    if (order && status.planning && props.deck.sheet() === 'course' && reviewingOrder(order, props.deck.mark())) return;
    return order;
  });
  const berth = () => !props.deck.preview() && game().call?.town;
  const portStation = createMemo(() => {
    const here = berth();
    return here ? stationAt(here, props.deck.status()) : undefined;
  });
  const canSupply = createMemo(() => {
    const here = berth();
    return !!here && props.deck.fan.open() &&
      procurement(game(), here, portStation()?.owner ?? ownerAt(here)).orders.some(order => !order.hold);
  });
  /** Where she is bound, and how long yet. The flight strip on a phone says the second. */
  const bound = () => ways.where().split(' · ');
  const shuttleSummary = () => {
    const runs = runsOf(game());
    return runs.length ? runs.length + ' flying · ' + hoursLeft(runs[0].until - now()) : undefined;
  };
  const hull = () => (100 * game().hull) / sheet(game()).hullPoints;
  const tank = () => (100 * fuel()) / sheet(game()).tankKg;
  const reach = createMemo(() => props.deck.preview() ? undefined : reachHere(game()));
  const ringed = () => !!berth() || !!reach() || !!buoy() || stops().length > 0;
  const lookout = (kind?: LookKind) => {
    const at = reach();
    if (props.deck.fan.open()) props.deck.fan.toggle();
    props.deck.change();
    ways.openBelt(at?.id, !!kind);
    if (!kind || looking(game())) return;
    act((g) => startLook(g, kind), true);
    if (last()) props.deck.tell(last());
  };
  /** One of her boards, with whatever sheet or fan the deck had up put away. */
  const board = (key: BoardId, toggle = true) => {
    props.deck.change();
    props.ui.setAim(undefined);
    if (toggle) props.ui.toggle(key);
    else props.ui.setBoard(key);
  };
  const boardTitle = () => {
    const key = props.ui.board();
    return !key ? 'Flight deck' : boardFaces[key].name;
  };
  /** The world whose orbit she shares with other ships. */
  const orbit = createMemo(() => props.deck.fan.open() || !berth() ? orbitOf(props.deck) : undefined);
  const stops = createMemo(() => orbit() ? localStops(props.deck, orbit()!) : []);
  /** A way station has one counter for everything it sells. */
  const buoy = createMemo(() => props.deck.preview() ? undefined : mooredAt(game()));
  const calling = () => game().inPort ? game().hail && incomingHail(game()) : undefined;
  return (
    <Show when={!props.ui.ashore() && !props.ui.watching() && !alongside(props.deck, true)}>
      <nav class="am-tools uc-bar" aria-label="Chart tools">
        <button
          data-tool="view"
          class="uc-view-key"
          // A tooltip would lie over the fan that has just opened under the key.
          title={props.deck.camera.open() ? undefined : 'Your view tools'}
          aria-label="View"
          aria-expanded={props.deck.camera.open() ? 'true' : 'false'}
          onClick={() => {
            props.ui.setBoard(undefined);
            props.deck.camera.toggle();
          }}
        >
          <DeckIcon name={props.deck.camera.open() ? 'close' : 'look'} size={22} />
          <span>View</span>
        </button>
        <button
          data-tool="settings"
          title="Settings"
          aria-label="Settings"
          aria-expanded={props.ui.board() === 'settings' ? 'true' : 'false'}
          onClick={() => board('settings')}
        >
          <Icon name="settings" size={21} />
          <span>Settings</span>
        </button>
      </nav>
      <button
        class="am-fleet"
        data-tool="jobs"
        aria-label="Jobs"
        title="Jobs in hand and where they go"
        aria-expanded={props.ui.board() === 'jobs' ? 'true' : 'false'}
        onClick={() => board('jobs')}
      >
        <Glyph name="jobs" size={21} />
        <span>Jobs</span>
        <Show when={game().jobs.length}>
          <em title="Jobs in hand">{game().jobs.length}</em>
        </Show>
      </button>
      <Show when={game().inPort && !props.deck.preview() && !props.deck.status().passage?.hardDock &&
          (props.ui.skip() || (!props.deck.status().planning && portStop(game())))}>
        <PortClock deck={props.deck} ui={props.ui} room={boardTitle()} />
      </Show>
      <nav class="am-shortcuts uc-shortcuts" aria-label="Captain’s shortcuts" data-first={chapterOf(game())?.n === 1}>
        <Advisor
          mark={mark()} open={expanded()} held={briefing()} toggle={togglePip}
          whole={(game().story?.chapter ?? 9) <= 1} town={game().call?.town}
          purse={cr(game().purse)} ledger={() => board('ledger')}
          chapter={progress(game())} story={() => board('log')}
          course={toggleCourse} courseOpen={props.deck.sheet() === 'course'} step={advice()}
          port={game().call && towns[game().call!.town].name} ashore={() => ways.ashore()}
        />
        <Show when={props.ui.board() !== 'near'}>
          <DockKey compact deck={props.deck} ui={props.ui} />
        </Show>
      </nav>
      <div class="sb-hud" data-open={props.ui.board() === 'log'}>
        <Show when={!expanded() && props.ui.board() !== 'log' && !berth()}>
          <Show when={!props.deck.preview()} fallback={
            <div class="sb-track uc-track uc-preview" role="status">
              <Glyph name="orbit" size={17} />
              <small>Preview · {day(now())}</small>
              <b>{props.deck.phaseLabel()}<Show when={mark()}>{target => ' → ' + previewDestination(target())}</Show></b>
            </div>
          }>
            <div class="sb-track uc-track" data-complete={!!game().story?.ended}>
              <button class="sb-track-say" title={crossing() ? 'The course she is on' : 'What lies near'} onClick={() => crossing() ? toggleCourse() : reach() ? lookout() : board(orbit() ? 'near' : buoy() ? 'way' : 'ship', false)}>
                <Icon name="hull" size={17} />
                <span>
                  <small>{day(now())}</small>
                  <b>{shuttleSummary() ?? bound()[0]}<Show when={!shuttleSummary() && bound()[1]}>{left => <i> · {left()}</i>}</Show></b>
                </span>
              </button>
              <button class="sb-track-go uc-track-purse" aria-label={'Purse ' + cr(game().purse)} title="The purse and the ledger · E" onClick={() => board('ledger')}>
                <Icon name="purse" size={15} />
                {cr(game().purse)}
              </button>
              <Show when={trackOrder()}>
                {(order) => (
                  <button class="sb-track-go" title={order().hint} onClick={() => ways.go(order())}>
                    {ways.goWord(order())}
                  </button>
                )}
              </Show>
            </div>
          </Show>
        </Show>
        <Show when={props.deck.orbitView() && !props.ui.board() && !props.ui.skip() && props.deck.status().watch}>
          {watch => <OrbitSensors deck={props.deck} ui={props.ui} watch={watch()} yard={() => {
            ways.ashore('yard');
            props.ui.setOpenSystems(true);
          }} />}
        </Show>
        <Show when={!props.ui.board() && !props.deck.sheet() && !props.deck.preview() && !props.deck.status().planning && !game().inPort && !props.deck.status().passage}>
          <HeatReading deck={props.deck} ui={props.ui} />
        </Show>
        <Show when={!props.ui.board() && !props.deck.sheet() && inFormation(game())}>
          {s => (
            <aside class="uc-screen" aria-label="Convoy in formation">
              <Icon name="convoy" size={22} />
              <div><strong>Convoy · {escort(s()).lead} + {escort(s()).wing}</strong>
                <span>Protected to {towns[s().to].name} · Capt. {escort(s()).captain}</span>
              </div>
            </aside>
          )}
        </Show>
        <Show when={!props.ui.board() && !props.deck.sheet() && !game().inPort && !inFormation(game()) && jointJob(game())}>
          {job => (
            <aside class="uc-screen" aria-label="Partners in formation">
              <Icon name="convoy" size={22} />
              <div><strong>In company · {job().joint!.partners.map(p => p.ship).join(' + ')}</strong>
                <span>Joint contract to {towns[job().to].name}</span>
              </div>
            </aside>
          )}
        </Show>
        <Show when={message()}>
          {(call) => <Radio call={call()} open={() => board('near', false)} />}
        </Show>
      </div>
      <div class="am-dock uc-fan" data-berthed={ringed()}>
        {props.deck.leg()}
        <ShipKey
          open={props.deck.fan.open()} toggle={props.deck.fan.toggle}
          berth={berth() ? [ways.where(), day(now()), cr(game().purse), shuttleSummary()].filter(Boolean).join(' · ') : undefined}
          controls={ringed() ? 'uc-stations uc-keepers' : 'uc-stations'}
          hull={hull()} fuel={tank()}
        />
        <StationFan
          id="uc-stations"
          reading={gaugeReading}
          open={props.deck.fan.open()}
          stations={stations}
          disabled={(key) => key === 'helm' && !props.deck.helm.ready()}
          hull={hull()}
          fuel={tank()}
          pick={(key) => {
            if (key !== 'helm' && key !== 'navigation') return board(key, false);
            props.ui.setBoard(undefined);
            if (key === 'helm') props.deck.helm.take();
            else props.deck.destinations();
          }}
        />
        <Show when={berth()} fallback={<Show when={reach()} fallback={
          <Show when={stops().length} fallback={
            <Show when={buoy()}>{stop => <BuoyPod stop={stop()} open={props.deck.fan.open()} enter={() => board('way', false)} />}</Show>
          }>
            <OrbitPods open={props.deck.fan.open()} stops={stops()} waits={calling()?.captain.to}
              pick={to => { board('near', false); props.ui.setAim(to); }} all={() => board('near', false)} />
          </Show>
        }>
          {at => (
            <ReachPods reach={at()} stop={buoy()} open={props.deck.fan.open()} running={looking(game())?.kind} hold={kind => lookHold(game(), kind)}
              found={clustersAt(game(), at().id).filter(c => c.state === 'chart').length}
              enter={() => board('way', false)} belt={() => lookout()} look={lookout} ground={() => board('belt', false)} />
          )}
        </Show>}>
          {port => (
            <StationPods
              town={towns[port()]} station={portStation()} owner={portStation()?.owner ?? ownerAt(port())}
              waits={door => props.deck.fan.open() && workWaiting(game(), port(), door, canSupply(), portStation()?.key)}
              guests={portStation() ? guestsAt(game(), portStation()!.key).map(g => g.visitor) : []}
              open={props.deck.fan.open()}
              near={{ ships: callers.filter(c => c.to !== props.deck.status().passage?.to && c.ship.id === orbit()), waits: !!calling(), open: () => board('near', false) }}
              enter={place => {
                props.deck.change();
                props.ui.setBoard(undefined);
                ways.ashore(place);
              }}
            />
          )}
        </Show>
      </div>
    </Show>
  );
}

function Pips(props: { n: number; of: number }) {
  return (
    <span class="uc-pips" aria-label={props.n + ' of ' + props.of}>
      <For each={Array.from({ length: props.of }, (_, i) => i)}>{(i) => <i data-on={i < props.n} />}</For>
    </span>
  );
}

export function Boards(props: { deck: DeckFrame; ui: Ui }) {
  const { game, act, change, now, fuel, ui, last, passTime, plot: plotTo } = usePlay(() => props.deck, () => props.ui);
  const reports = createMemo(() => game().rumours.filter((r) => rumourTarget(r, game().at)));
  const s = () => sheet(game());
  const stowed = createMemo(() => stowage(game().hold, tierOf(game(), 'hold')));
  const town = () => game().call?.town;
  const station = createMemo(() => {
    const here = town();
    return here && stationAt(here, props.deck.status());
  });
  const bridge = createMemo(() => alongside(props.deck, true));
  const [leaving, setLeaving] = createSignal(false);
  const [told, setTold] = createSignal('');

  const { ashore, go, where, plot, far, openBelt } = useWays(() => props.deck, () => props.ui);
  const say = (made: boolean) => {
    setTold(last());
    if (!made && last()) props.deck.tell(last());
  };
  const answerRaider = (move: Parameters<typeof act>[0]) => {
    act(move);
    props.deck.tell(last());
    props.deck.pause(false);
  };
  const reply = (word: Parameters<typeof answerSignal>[1]) => {
    change((g) => answerSignal(g, word));
    props.deck.pause(false);
  };
  /** A course asked for from a berth that the tanks cannot fly: the planner has only a figure for it, so Pip has the way out. */
  const dry = createMemo(() => {
    const { planning, course, error, needed, drive } = props.deck.status();
    // On the list of places the figures say so themselves, and another is a press away.
    if (!town() || !planning || course || props.deck.picking() || props.ui.board() || props.ui.ashore() || game().meeting || hunted(game())) return;
    if (!/^Insufficient fuel\b/.test(error)) return;
    const to = townOn(props.deck.mark()?.world ?? '')?.id;
    const trip = to && to !== town() ? 'The trip to ' + towns[to].name : 'The crossing';
    // The planner's own figure, for her load and this setting. It is rounded up and the tank down, so they never read the same.
    const kg = needed && Math.ceil(fuelFor(needed, massOf(game()), drive) / 100) * 100;
    return {
      to,
      drive,
      word: trip + (kg ? ' takes ' + tonnes(kg) + ' at ' + drive + ' G.' : ' takes more than we carry.'),
      gentler: to && gentlerCrossing(game(), massOf(game()), town()!, to, drive, fuel()),
    };
  });
  const dryWays = createMemo((): Way[] => {
    const drop = (then: () => void) => () => {
      props.deck.session().nav.discard();
      props.deck.change();
      // Planning stops the clock, so no frame would show the plan gone: have the deck read the flight again.
      props.deck.play((state) => state);
      then();
    };
    const fill: Way = { key: 'fill', icon: () => <Icon name="fuel" size={18} />, title: 'Take on fuel', note: 'At the harbour office, ' + cr(towns[town()!]?.fuelPerTonne ?? 0) + ' a tonne.', run: drop(() => ashore('harbour')) };
    const { to, gentler: slow } = dry() ?? {};
    const ease: Way[] = to && slow ? [{ key: 'ease', icon: () => <Glyph name="clock" size={18} />, title: 'Ease the engine to ' + slow.drive + ' G', note: 'About ' + tonnes(slow.fuelKg) + ' and ' + daysOf(Math.ceil(slow.days)) + '.', run: () => plotTo(to, slow.drive) }] : [];
    const other: Way = { key: 'other', icon: () => <Glyph name="compass" size={18} />, title: 'Choose another port', note: 'See what each crossing takes.', run: drop(() => props.deck.destinations()) };
    const stay: Way = { key: 'stay', icon: () => <Glyph name="close" size={18} />, title: 'Stay here', note: 'Forget this course.', run: drop(() => {}) };
    // Full tanks are the most she carries: more fuel is no answer then.
    return fuel() < s().tankKg - 50 ? [fill, ...ease, other, stay] : [...ease, other, stay];
  });
  const signals: Way[] = [
    { key: 'fee', icon: () => <Icon name="purse" size={18} />, title: 'Take the fee · 150 cr', note: 'Paid now, for a job on our way.', run: () => reply('fee') },
    { key: 'favour', icon: () => <Glyph name="signal" size={18} />, title: 'No charge', note: 'They owe us one.', run: () => reply('favour') },
  ];

  onSettled(() => {
    props.deck.boards((asked, toggle) => {
      const board = answer[asked] ?? 'near';
      // Between two worlds nothing is near. The ship herself answers then.
      const next = board !== 'near' || near() ? board : stop() ? 'way' : 'ship';
      if (toggle) ui().toggle(next);
      else ui().setBoard(next);
    });
    // A region, a rock or a craft picked on the chart opens the Belt board at its own row.
    props.deck.marks((id) => {
      ui().setAim(undefined);
      ui().setBoard('belt');
      flush();
      ui().setAim(id.replace(/^region\//, ''));
    });
    // In a town the keys are the town's: a number is a door, Escape is the way back.
    const keys = (event: KeyboardEvent) => {
      if (props.ui.watching() || props.ui.dispatch() || document.querySelector('.uc-veil, dialog[open]')) return;
      if ((event.target as Element | null)?.closest?.('input,select,textarea')) return;
      // Enter is Pip's key, aboard and in port. In port it goes to what he means, and the next press does that.
      if (event.key === 'Enter' && !event.repeat && !(event.target as Element | null)?.closest?.('a,button,summary,[tabindex],[role]')) {
        const seen = (key: string) => {
          const found = document.querySelector<HTMLElement>(key);
          return found?.checkVisibility({ visibilityProperty: true }) ? found : undefined;
        };
        const pips = seen('.uc-bubble .uc-pip-action[aria-keyshortcuts]');
        // With a course on the table he is folded, and what he means is to go.
        const launch = pips ? undefined : seen('.uc-launch:enabled');
        if (!pips && !launch) return;
        event.preventDefault();
        event.stopPropagation();
        launch?.focus({ preventScroll: true });
        return pips?.click();
      }
      if (!props.ui.ashore()) {
        // Aboard, Escape closes the board in front. Every other key is the deck's, or another ship's on her bridge.
        if (event.key !== 'Escape' || !props.ui.board() || bridge()) return;
        event.preventDefault();
        event.stopPropagation();
        return props.ui.setBoard(undefined);
      }
      const here = town();
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (props.ui.place() === 'lounge' && props.ui.guest()) {
          props.ui.setSaid('');
          props.ui.setGuest(undefined);
        } else if (props.ui.place()) props.ui.setPlace(undefined);
        else if (props.ui.decks() || props.ui.street()) props.ui.setDecks();
        else {
          props.ui.setAshore(false);
          change(cameAboard);
        }
      } else if (here && (event.key === '7' || (event.key === '8' && station()))) {
        event.preventDefault();
        event.stopPropagation();
        props.ui.setSaid('');
        props.ui.setPlace(event.key === '7' ? 'office' : 'lounge');
      } else if (here && /^[1-6]$/.test(event.key)) {
        const door = towns[here].places[Number(event.key) - 1];
        if (door) {
          event.preventDefault();
          event.stopPropagation();
          ashore(door);
        }
      }
    };
    // A town or a card in front holds the keyboard: the deck's own keys wait. It stops them on the way
    // out and not on the way in, so a key still reaches what has the focus, a room on her plan for one.
    const hold = (event: KeyboardEvent) => {
      if (props.ui.ashore() || document.querySelector('.uc-veil, .uc-portrait-view[open]')) event.stopPropagation();
    };
    window.addEventListener('keydown', keys, true);
    document.addEventListener('keydown', hold);
    return () => {
      window.removeEventListener('keydown', keys, true);
      document.removeEventListener('keydown', hold);
    };
  });
  // Casting off closes the town behind her.
  createEffect(
    () => game().call?.since,
    (since) => {
      if (since !== undefined) return;
      props.ui.setAshore(false);
      props.ui.setPlace(undefined);
    },
  );
  // In the belt, and on the way along it, the zoom rail has a stop for the whole of it.
  const inBelt = createMemo(() => {
    const g = game(), { course } = props.deck.status();
    return isBeltPlace(g.world) || (!!course && !course.passage && course.arrival > now() && isBeltPlace(course.target));
  });
  const beltStop: RailStop = { name: 'Belt', km: seenKm(standAt('belt', [])), title: 'The long belt, both ways round from Ceres', press: () => openBelt() };
  createEffect(() => inBelt(), (on) => { props.deck.railStops(on ? [beltStop] : undefined); });
  // A way station has no town: its services open by themselves where there is room, and close as she leaves.
  createEffect(
    () => mooredAt(game())?.id,
    (stop, before) => {
      if (stop === before) return;
      if (!stop) {
        if (before) props.ui.setBoard(now => now === 'way' ? undefined : now);
        return;
      }
      const g = props.deck.session().extra as Game;
      if (before === undefined && !g.meeting && matchMedia('(min-width: 900px)').matches) props.ui.setBoard('way');
    },
  );
  // A reach has nothing to show but the belt itself: she comes in, and the view of it opens. A saved game opens on the ship.
  let loaded = false;
  createEffect(
    () => reachHere(game())?.id,
    (reach, before) => {
      const opening = !loaded;
      loaded = true;
      if (opening || reach === before || !reach) return;
      const g = props.deck.session().extra as Game;
      if (!g.meeting && (!mooredAt(g) || props.ui.belt())) openBelt(reach, true);
    },
  );
  // Another game has begun: the boards of the old one go, and the first page of the story stands in front.
  createEffect(
    () => game().seed,
    (seed, before) => {
      if (before === undefined || seed === before) return;
      props.ui.setBoard(undefined);
      props.ui.setAshore(false);
      setLeaving(false);
    },
  );
  // Partners of a joint contract keep station on the crossing. Near a port everybody docks on their own.
  const crossing = createMemo(() => !['parked', 'arrived'].includes(props.deck.status().phase));
  // Her racks and cradles show what she carries, and her hull what the yards and the fights have done to her.
  createEffect(
    () => ({
      pods: usedPods(game()),
      cargo: game().hold.map(({ goods, pods }) => ({ goods, pods })),
      // The intercept chart positions and names the two escorts itself.
      escorts: game().meeting ? undefined : inFormation(game()) ? escort(game().convoy!) : crossing() ? partnerHulls(game()) : undefined,
      cradles: cradleLooks(game(), sheet(game()).cradles, props.ui.ashore()),
      flying: runsOf(game()).map((r) => r.cradle),
      upgrades: game().upgrades,
      fit: installedParts(game()),
      hull: game().hull / sheet(game()).hullPoints,
      // It goes round her, one place a day.
      crawler: built(game(), 'crawler') ? Math.floor(now() / DAY) % 5 : undefined,
    }),
    (look) => {
      showWindfall(look);
    },
  );
  // Her radiators glow with what she gives off, and go dark when she seals them.
  createEffect(
    () => radiatorLook(game(), engineHeat(props.deck.status().course ?? undefined, sheet(game()).drives.at(-1)!, now())),
    (look) => {
      showHeat(look);
    },
  );
  // The ships at the other berths, by the timetable and in their own paint.
  createEffect(
    () => game(),
    (now) => showPier((station) => Object.fromEntries(guestsAt(now, station).map((g) => [g.berth, g.visitor.paint]))),
  );
  /** The captain is at Engineering. Whoever calls, hunts or hails brings them forward again. */
  const aft = createMemo(() => props.ui.board() === 'engine' && !props.ui.ashore() && !bridge() && !game().meeting && !hunted(game()) && !game().signal && !props.deck.preview());
  createEffect(() => props.ui.board() === 'engine' && !aft(), (called) => { if (called) props.ui.setBoard(undefined); });
  // The page turns where the chapter ended, at a counter as well as aboard. A flight or a skip on show ends first.
  // Two pages never open on top of each other: after the sum of the first claim, chapter 6 waits until we are back aboard.
  const storyPage = createMemo(() => {
    if (bridge() || game().meeting || hunted(game()) || props.ui.settling() || props.ui.skip() || props.ui.paid() || props.ui.prospect() || aft() || props.ui.watching() || props.ui.dispatch()) return;
    const page = unread(game());
    // Nor does one stand in front of the way out, or of the way in.
    if (page && !quiet(game(), props.deck.status().phase)) return;
    return page?.kind === 'chapter' && page.chapter.n === 6 && props.ui.ashore() ? undefined : page;
  });
  // The engineer comes forward with a part of the tale when it is new, and after a page of the story, never on top of it.
  const humPage = createMemo(() => {
    if (storyPage() || unread(game()) || bridge() || game().meeting || hunted(game()) || game().signal || props.ui.settling() || props.ui.skip() || props.ui.paid() || props.ui.prospect() || aft() || props.ui.watching() || props.ui.ashore() || props.deck.preview()) return;
    const card = humNews(game());
    return card && quiet(game(), props.deck.status().phase) ? card : undefined;
  });
  const answerTale = (choice: HumChoice) => {
    act((g) => choice === 'later' ? { game: heardHum(g) } : answerHum(g, choice), true);
    if (last()) props.deck.tell(last());
    // What she takes apart or builds is worth a look.
    if (choice === 'open' || choice === 'collar') props.ui.setBoard('engine');
    if (heldForCard) props.deck.pause(false);
    heldForCard = false;
  };
  // A page of the story stops a clock that was running, and Carry on starts it again.
  let heldForCard = false;
  createEffect(
    () => (storyPage() && 'page ' + game().story?.chapter + (game().story?.ended ? ' end' : '')) || (humPage() && 'hum ' + humPage()!.part),
    (page) => {
      if (!page || props.deck.session().ship.clock.paused) return;
      heldForCard = true;
      props.deck.pause(true);
    },
  );
  // While the engineer asks something at the desk the clock waits too, and runs on with the answer, or when the desk closes.
  let heldAft = false;
  createEffect(
    () => aft() && !!humCard(game()),
    (asks) => {
      if (asks) {
        if (props.deck.session().ship.clock.paused) return;
        heldAft = true;
        props.deck.pause(true);
      } else if (heldAft) {
        heldAft = false;
        props.deck.pause(false);
      }
    },
  );
  const carryOn = () => {
    // Up to the first base Pip's next step follows the page, over the ship.
    const chapter = chapterOf(game())?.n ?? 0;
    // A course already on the table stays there, and so do the counter she stands at and the Belt board.
    if (!props.ui.ashore() && props.ui.board() !== 'belt') props.ui.setBoard(undefined);
    change(readCard);
    // Her first departure is worth a look at the engines.
    if (chapter === 2 && !game().inPort) props.deck.watchShip();
    if (heldForCard) props.deck.pause(false);
    heldForCard = false;
  };
  // Somebody astern stops the clock until she is answered. Being hunted, being
  // caught and having got away each stop it once, and a hunt then runs on.
  const caller = createMemo(() => game().meeting?.id ?? hunted(game()) ?? game().signal?.id);
  createEffect(
    () => caller(),
    (id) => {
      if (id) props.deck.pause(true);
    },
  );

  const local = createMemo(() => alongside(props.deck, false));
  const earnings = createMemo(() => {
    if (shuttleHold(game())) return 0;
    return Math.max(0, ...shuttleOffers(game(), bridge() ?? local()).filter((r) => r.cradle >= 0).map((r) => r.net));
  });
  /** The mining desk stands among the boards in the belt, and wherever she is once she owns or found something there. */
  const beltOpen = () => props.ui.board() === 'belt' || inBelt() || !!regionsHere(game()).length || !!game().deeds.length || !!findsAt(game()).length;
  /** The rock on the prospecting desk, for as long as it lies near the berth and nobody has filed it. */
  const prospected = createMemo(() => {
    const id = props.ui.prospect();
    return id && !props.ui.ashore() && !game().meeting && !props.deck.preview() && deskRocks(game()).some((find) => find.id === id) ? id : undefined;
  });
  createEffect(() => !!props.ui.prospect() && !prospected(), (gone) => { if (gone) props.ui.setProspect(undefined); });
  /** Work is found at a port or beside another ship. On the way there is none, and nothing that points to it. */
  const work = createMemo(() => !!town() || !!runsOf(game()).length || !!alongside(props.deck, false) || props.ui.board() === 'earn');
  /** The way station she is moored at. */
  const stop = createMemo(() => mooredAt(game()));
  /** A port, other ships or a booked convoy. */
  const near = createMemo(() => !!town() || !!orbitOf(props.deck) || !!local() || !!game().convoy || props.ui.board() === 'near');
  /** The boards are one desk, and each carries the same switch at its head: first the ship’s own, then what lies within reach, as on the two rings of the fan. */
  const postings = createMemo(() => props.ui.board() === 'jobs' && town() ? some(jobsAt(game(), town()!).length, 'job') + ' posted' : '');
  const tabs = (): Tab[] => [
    { key: 'ship', word: 'Hull ' + game().hull, ink: game().hull < s().hullPoints / 2 ? '#ff9274' : '#edece8' },
    { key: 'engine', word: engineWord(game(), now()), ink: '#ffc79a' },
    { key: 'crew', word: game().crew.length + ' hands', ink: '#c3abff' },
    { key: 'ledger', word: cr(game().purse), ink: '#ffe08a' },
    { key: 'log', word: chapterOf(game()) ? 'Chapter ' + chapterOf(game())!.n : day(now()), ink: '#ffb994' },
    ...(near() ? [{ key: 'near' as const, word: orbitOf(props.deck) ? orbitName(orbitOf(props.deck)!) : 'Convoy', ink: '#d8d5cd', first: true }] : []),
    ...(stop() ? [{ key: 'way' as const, word: 'Fuel', ink: stop()!.point.color, first: !near() }] : []),
    ...(work() ? [{ key: 'earn' as const, word: runsOf(game()).length ? runsOf(game()).length + ' out' : 'Work', ink: '#87f0c4', first: !near() && !stop() }] : []),
    { key: 'jobs', word: game().jobs.length ? game().jobs.length + ' held' : 'None', ink: '#ffd277', count: game().jobs.length, first: !near() && !stop() && !work() },
    ...(beltOpen() ? [{ key: 'belt' as const, word: warnings(game()).length ? 'Jumpers' : game().deeds.length ? game().deeds.length + ' held' : 'Survey', ink: warnings(game()).length ? '#ff9274' : '#d3d0c8' }] : []),
  ];

  return (
    <>
      <RockVisit deck={props.deck} ui={props.ui} />
      <BeltView deck={props.deck} ui={props.ui} />
      <Moments deck={props.deck} ui={props.ui} page={!!storyPage()} />
      <Show when={prospected()}>{(id) =>
        <ProspectDesk deck={props.deck} ui={props.ui} id={id()} office={!!town() && towns[town()!].places.includes('claims')} onFile={(rock) => {
          ashore('claims');
          props.ui.setAim(rock);
        }} />
      }</Show>
      <ShuttleWatch deck={props.deck} ui={props.ui} ashore={() => ashore()}
        more={earnings() > 0 && !props.ui.ashore()} onMore={() => { if (!bridge()) props.ui.setBoard('earn'); }} />
      <Show when={aft()}><EngineeringDesk deck={props.deck} ui={props.ui} /></Show>
      <Show when={!props.ui.watching() && props.ui.board() && props.ui.board() !== 'engine' && !props.ui.ashore() && !bridge()}>
        <Show when={props.ui.board() !== 'settings'} fallback={<Settings deck={props.deck} ui={props.ui} />}>
        <section class="am-board uc-board" aria-label={boardFaces[props.ui.board()!].name}>
          <div class="bs">
            <nav class="bs-tabs" aria-label="Boards">
              <For each={tabs()} keyed={false}>
                {(tab) => (
                  <button aria-pressed={props.ui.board() === tab().key ? 'true' : 'false'} data-first={tab().first} title={boardFaces[tab().key].name + ' · ' + tab().word}
                    aria-label={boardFaces[tab().key].name} style={{ '--ink': tab().ink }} onClick={() => props.ui.setBoard(tab().key)}>
                    {boardFaces[tab().key].icon(20)}
                    <b>{boardFaces[tab().key].name}</b>
                    <small>{tab().word}</small>
                    <Show when={tab().count}>{(n) => <em>{n()}</em>}</Show>
                  </button>
                )}
              </For>
            </nav>
          </div>
          <Show when={props.ui.board() === 'near'}>
            <NearBoard deck={props.deck} ui={props.ui} station={station()} where={where()} ashore={ashore} plot={plot} />
          </Show>

          <Show when={props.ui.board() === 'way' && stop()}>{stop => <>
            <BoardHead board="way" title={stop().name} sub={stop().point.designation + ' · ' + cr(game().purse)} onClose={() => props.ui.setBoard(undefined)} />
            <div class="uc-scroll">
              <Show when={told()}><p class="uc-told">{told()}</p></Show>
              <WayServices deck={props.deck} ui={props.ui} stop={stop()} />
            </div>
          </>}</Show>

          <Show when={props.ui.board() === 'earn'}>
            <BoardHead board="earn" title={'Earn credits · ' + cr(game().purse)} sub={day(now()) + ' · ' + where()} onClose={() => props.ui.setBoard(undefined)} />
            <div class="uc-scroll uc-income">
              <ShuttleWork deck={props.deck} ui={props.ui} />
              <Show when={town()}>
                <Show when={runsOf(game()).length}>
                  <button class="uc-go" onClick={() => ashore()}><Icon name="street" size={18} />Go ashore at {towns[town()!].name}</button>
                </Show>
                <PortWork town={town()!} deck={props.deck} ui={props.ui} ashore={ashore} />
              </Show>
            </div>
          </Show>

          <Show when={props.ui.board() === 'ship'}>
            <BoardHead board="ship" title="Ship status" sub={where()} onClose={() => props.ui.setBoard(undefined)} />
            <div class="uc-scroll">
              <Show when={told()}><p class="uc-told">{told()}</p></Show>
              <Show when={game().busy}>
                {(busy) => <p class="uc-busy"><Icon name="clock" size={16} /> {busy().what} · {hoursLeft(busy().until - now())}</p>}
              </Show>
              <ShipStatus deck={props.deck} ui={props.ui} />
              <For each={depts}>
                {(dept) => (
                  <details class="uc-reports">
                    <summary>{dept} · {Object.values(lines).filter((l) => l.dept === dept && tierOf(game(), l.id)).length || 'none'} refitted</summary>
                    <ul class="uc-lines">
                      <For each={Object.values(lines).filter((l) => l.dept === dept)}>
                        {(line) => (
                          <li title={line.word}>
                            <span>
                              <b>{line.name}</b>
                              <small>{tierOf(game(), line.id) ? line.seen[tierOf(game(), line.id) - 1] : 'as she was built'}</small>
                            </span>
                            <Pips n={tierOf(game(), line.id)} of={3} />
                            <em>{figure(line, valueOf(game(), line.id))}</em>
                          </li>
                        )}
                      </For>
                    </ul>
                  </details>
                )}
              </For>
              <p class="uc-hint">A yard fits the next tier. Highport and Phobos Yard fit all three, Shackleton two, and the outfitter at Occator the first of Operations and Engineering.</p>

              <h3>Cradles · {game().craft.length} of {s().cradles}</h3>
              <Show when={work()}><button class="uc-go" data-quiet onClick={() => props.ui.setBoard('earn')}><Icon name="wren" size={18} />Shuttle runs · Earn credits</button></Show>
              <ul class="uc-craft">
                <For each={game().craft}>
                  {(craft, i) => (
                    <li>
                      <Icon name="wren" size={22} />
                      <span>
                        <b>{craft.name}</b>
                        <small>
                          {flying(game(), i()) ? 'On a paid shuttle run' : craft.away ? 'Out at ' + errandName(craft.away) + ' · back in ' + hoursLeft(craft.away.until - now()) : craft.pack ? 'In the cradle, drill pack fitted' : 'In the cradle'}
                        </small>
                      </span>
                      <Show when={craft.away}>
                        {(away) => (
                          <>
                            <Show when={game().inPort}>
                              <button class="uc-deal" onClick={() => passTime(away().until - now() + 1)}>Skip ahead</button>
                            </Show>
                            <button class="uc-deal" onClick={() => say(act((g) => recall(g, i())))}>Recall</button>
                          </>
                        )}
                      </Show>
                    </li>
                  )}
                </For>
                <For each={Array.from({ length: Math.max(0, s().cradles - game().craft.length) }, (_, i) => i)}>
                  {() => <li class="uc-empty"><Icon name="cradle" size={22} /><span><b>Empty cradle</b><small>Room for a craft of 25 m. Shackleton and the yards sell them.</small></span></li>}
                </For>
              </ul>

              <Show when={game().deeds.length || findsAt(game()).length}>
                <button class="uc-go" data-quiet onClick={() => props.ui.setBoard('belt')}>
                  <Icon name="claim" size={18} /> {warnings(game()).length ? 'Jumpers on the way · Belt board' : 'Claims, rocks and bases · Belt board'}
                </button>
              </Show>

              <h3>Engineering</h3>
              <p class="uc-hint">{roundsWord(game())}. Bunker {Math.round(stockKg(game()))} of {s().bunkerKg} kg. The bench and the list of things to build are there too.</p>
              <button class="uc-go" data-quiet onClick={() => props.ui.setBoard('engine')}>
                <Icon name="engine" size={18} />Go aft · {engineWord(game(), now())}
              </button>

              <h3>In the hold · {usedPods(game())} of {s().pods} pods</h3>
              <ul class="uc-list">
                <For each={game().hold} fallback={<li>Empty.</li>}>
                  {(lot, i) => (
                    <li>
                      <small>{lot.job ? 'For a job: not yours to sell' : lot.cost ? 'Yours · cost ' + cr(lot.cost) : 'Yours · dug'}</small>
                      {lot.pods} pods of {goodsNames[lot.goods].toLowerCase()} <small>{podWords(stowed()[i()] ?? [])}</small>
                    </li>
                  )}
                </For>
              </ul>
            </div>
          </Show>

          <Show when={props.ui.board() === 'belt'}>
            <BoardHead board="belt" title={regionsHere(game()).length ? 'The belt round ' + (townOn(game().world)?.worldName ?? 'her') : 'Claims and rocks'} sub={day(now()) + ' · ' + where()} onClose={() => props.ui.setBoard(undefined)} />
            <BeltBoard deck={props.deck} ui={props.ui} step={town() === 'phobos-yard' ? undefined : far() ?? busyStep(game())} ashore={ashore}
              office={(site) => { ashore('claims'); props.ui.setAim(site); }} />
          </Show>

          <Show when={props.ui.board() === 'jobs'}>
            <BoardHead board="jobs" title="Jobs in hand" sub={game().jobs.length + ' of 3 · cabins ' + (s().cabins - freeCabins(game())) + ' of ' + s().cabins} onClose={() => props.ui.setBoard(undefined)} />
            <div class="uc-scroll">
              <HailCard deck={props.deck} ui={props.ui} />
              <div class="uc-jobs">
                <For each={game().jobs} fallback={
                  <BoardBlank icon="jobs" title="No jobs in hand" text={town() ? postings() + ' at ' + towns[town()!].name + '. You can hold three jobs at a time, and each pays when you deliver.' :
                    'You can hold three jobs at a time, and each pays when you deliver. We’ll look for work at the next port.'}>
                    <Show when={town()}>
                      <button class="uc-go" onClick={() => ashore('jobs')}><Icon name="jobs" size={20} />{placeName(towns[town()!], 'jobs')}</button>
                    </Show>
                    <Show when={work()}>
                      <button class="uc-go" data-quiet onClick={() => props.ui.setBoard('earn')}><Icon name="wren" size={18} />Shuttle runs</button>
                    </Show>
                  </BoardBlank>
                }>
                  {(job) => (
                    <article>
                      <header>
                        <b>{job.title}</b>
                        <em>{cr(payOf(game(), job))}</em>
                      </header>
                      <Show when={captainOf(job.recipient)} fallback={
                        <small>{job.client} · {job.id.startsWith('fleet-') ? 'Deliver to ' : towns[job.from].name + ' to '}{towns[job.to].name}</small>
                      }>
                        {(recipient) => <small>Captain {recipient().name} · {towns[job.to].worldName} orbit</small>}
                      </Show>
                      <p class="uc-sums">{nextStep(game(), job)}</p>
                      <Show when={job.loaded && (job.recipient || job.to !== town())}>
                        <CourseKey target={job.recipient ?? job.to} deck={props.deck} ui={props.ui} />
                      </Show>
                      <Show when={job.party}>
                        <small>They ask: {fares[job.party!].asks.toLowerCase()}.</small>
                      </Show>
                    </article>
                  )}
                </For>
              </div>
              <Show when={town() && game().jobs.length}>
                <button class="uc-go" onClick={() => ashore('jobs')}>
                  <Icon name="jobs" size={20} /> {forHere(game()).length ? 'Hand over at ' + towns[town()!].name : placeName(towns[town()!], 'jobs') + ' at ' + towns[town()!].name}
                </button>
              </Show>
            </div>
          </Show>

          <Show when={props.ui.board() === 'crew'}>
            <BoardHead board="crew" title="The crew" sub={game().crew.length + ' of ' + s().bunks + ' bunks · ' + cr(wagesPerDay(game())) + ' a day · ' + cr(game().owed) + ' owed'} onClose={() => props.ui.setBoard(undefined)} />
            <div class="uc-scroll">
              <Show when={game().short}><p class="uc-ready" data-held>Short rations: every skill counts one lower until the next port.</p></Show>
              <div class="uc-people">
                <For each={game().crew}>
                  {(mate) => (
                    <article>
                      <Portrait id={mate.id} size={56} label={mate.name} />
                      <div>
                        <header><b>{mate.name}</b><Pips n={mate.skill} of={5} /></header>
                        <small>{stationNames[mate.station]} · {cr(mate.wage)} a day</small>
                        <p class="uc-effect">{desk(game(), mate.station).effect}</p>
                        <details class="uc-more-of">
                          <summary>More about {mate.name.split(' ')[0]}</summary>
                          <Show when={people[mate.id]?.trait}><p class="uc-effect">{people[mate.id]!.trait}.</p></Show>
                          <p>{people[mate.id]?.was}</p>
                          <Show when={people[mate.id]?.wants}><small>Would like: {lines[people[mate.id]!.wants!].name.toLowerCase()}</small></Show>
                          <Show when={nextGrowth(mate)}>
                            <small>{Math.floor(mate.work).toLocaleString('en-GB')} of {nextGrowth(mate)!.toLocaleString('en-GB')} {growthUnit[mate.station]} to the next point</small>
                          </Show>
                        </details>
                      </div>
                    </article>
                  )}
                </For>
              </div>
              <For each={desks(game()).filter((d) => d.empty)}>{(d) => <p class="uc-hint">{d.effect}</p>}</For>
              <p class="uc-hint">Two bunks are free for a shuttle pilot, a prospector, a steward or a gunner. People looking for a berth sit in the bar of each port.</p>
            </div>
          </Show>

          <Show when={props.ui.board() === 'ledger'}>
            <PurseBoard deck={props.deck} ui={props.ui} earn={work() ? () => props.ui.setBoard('earn') : undefined} />
          </Show>

          <Show when={props.ui.board() === 'log'}>
            <BoardHead board="log" title={chapterOf(game()) ? 'Chapter ' + chapterOf(game())!.n + ' · ' + chapterOf(game())!.title : 'Your own account'} sub={chapterOf(game())?.where ?? 'The story is left. The flight is your own.'} onClose={() => props.ui.setBoard(undefined)} />
            <div class="uc-scroll">
              <Show when={chapterOf(game())} fallback={<p class="uc-hint">You left the story. Everything else is as it was: the purse, the crew, the claims.</p>}>
                {(chapter) => (
                  <>
                    <Pip />
                    <p class="uc-card-text">{chapter().card}</p>
                    <ul class="uc-orders">
                      <For each={orders(game())}>
                        {(order) => (
                          <li data-done={order.done} data-skipped={order.skipped}>
                            <button onClick={() => go(order)} disabled={order.done || order.skipped}>
                              <i />
                              <span>
                                <b>{order.text}</b>
                                <small>{order.skipped ? 'No longer asked for' : order.hint}</small>
                              </span>
                            </button>
                          </li>
                        )}
                      </For>
                    </ul>
                    <p class="uc-hint">{chapters.map((c) => c.n + ' ' + c.title).join(' · ')}</p>
                    <Show when={leaving()} fallback={<button class="uc-deal" data-quiet onClick={() => setLeaving(true)}>Leave the story</button>}>
                      <p class="uc-hint">Leave the story? The flight, the purse and the claims stay. The orders do not come back.</p>
                      <button class="uc-deal" onClick={() => { change(leaveStory); setLeaving(false); }}>Yes, leave it</button>{' '}
                      <button class="uc-deal" data-quiet onClick={() => setLeaving(false)}>Stay</button>
                    </Show>
                  </>
                )}
              </Show>
              <Show when={reports().length}>
                <details class="uc-reports" open>
                  <summary>Heard on the way · {reports().length}</summary>
                  <ul class="uc-list">
                    <For each={reports()}>
                      {(lead) => (
                        <li>
                          <small>{lead.source ?? towns[lead.town].name} · {day(lead.heard)} · {lead.premium ? 'Private' : lead.lead === 'ship' ? 'Ship' : 'Port'}</small>
                          {lead.text}
                          <CourseKey target={rumourTarget(lead, game().at)} deck={props.deck} ui={props.ui} />
                        </li>
                      )}
                    </For>
                  </ul>
                </details>
              </Show>
              <details class="uc-reports">
                <summary>Ship’s log</summary>
                <ul class="uc-list uc-log">
                  <For each={game().log.slice(0, 20)} fallback={<li>Nothing yet. She has not left the pier.</li>}>
                    {(note) => (
                      <li>
                        <small>{day(note.at)}{note.who ? ' · ' + note.who : ''}</small>
                        {note.text}
                      </li>
                    )}
                  </For>
                </ul>
              </details>
            </div>
          </Show>
        </section>
        </Show>
      </Show>

      <Show when={!props.ui.watching() && bridge()}>
        {(captain) => <Bridge deck={props.deck} captain={captain()} ui={props.ui} />}
      </Show>
      <Show when={!props.ui.watching() && props.ui.ashore() && town()}>
        {(here) => <Town deck={props.deck} ui={props.ui} town={here()} station={station()} />}
      </Show>

      <Show when={storyPage()}>
        {(card) => <StoryCard card={card()} game={game()} onContinue={carryOn} />}
      </Show>
      <Show when={humPage()}>{(card) => <HumPage card={card()} answer={answerTale} />}</Show>

      <Show when={!game().meeting && hunted(game())}>
        <HuntOrbit deck={props.deck} ui={props.ui} />
      </Show>
      <Show when={game().meeting && !game().meeting?.site}>
        <RaiderOrbit deck={props.deck} ui={props.ui} answer={answerRaider} />
      </Show>
      <Show when={!!game().meeting?.site}>
        <Jumpers game={game()} answer={answerRaider} />
      </Show>

      <Show when={props.ui.restarting()}>
        <RestartCard deck={props.deck} ui={props.ui} />
      </Show>

      <Show when={dry()}>
        <AskCard label="Not enough fuel" topic="Fuel" title={dry()?.gentler ? 'Not enough fuel at ' + dry()!.drive + ' G' : 'That’s further than our fuel will take us'} leave={() => dryWays().at(-1)!.run()}>
          <p>{dry()?.word} We have {tonnes(Math.floor((fuel() + 1) / 100) * 100)} of {tonnes(s().tankKg)} aboard.</p>
          <Ways ways={dryWays()} />
        </AskCard>
      </Show>

      <Show when={!game().meeting && !hunted(game()) && game().signal}>
        <AskCard label="A signal" topic="A signal" title="The liner Calliope">
          <p>“Our relay is down and we carry mail for Mars. You will be at Phobos Yard before we are. Will you send it on for us?”</p>
          <Ways ways={signals} />
        </AskCard>
      </Show>
    </>
  );
}
