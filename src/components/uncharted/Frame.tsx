import { Match, Show, Switch, createEffect, createMemo, createSignal, flush, onSettled } from 'solid-js';
import { gaugeReading } from './gauge-reading';
import { ShipKey, StationFan, type AdmiralSheet } from '~/components/ship/AdmiralDock';
import { DeckIcon } from '~/components/ship/deck-icons';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { Says } from '~/components/ship/deck-words';
import { Glyph } from '~/components/ui/icons';
import { built } from '~/lib/uncharted/engine-room';
import { waitsAft } from '~/lib/uncharted/engine-desk';
import { answerHum, heardHum, humCard, humNews, type HumChoice } from '~/lib/uncharted/hum';
import { busyStep, ceresStep, craftOut, doStep, longLeg, payday, phobosYardAdvice, pipStop, rockWork, stepKit, stepName, type Step } from '~/lib/uncharted/belt-advice';
import { findsAt, regionsHere, survey } from '~/lib/uncharted/prospecting';
import { accepting, convoyReminder, escort, inFormation, launching } from '~/lib/uncharted/convoys';
import { mooredAt, spotName, wayPicture, type WayStation } from '~/lib/uncharted/anchorages';
import { offers, readyHere, trialAt } from '~/lib/uncharted/labs';
import { collectFleet, fleetPay, shipsFor, waitingAt } from '~/lib/uncharted/old-ships';
import { isBeltPlace, isFarPort, seenKm, standAt } from '~/lib/uncharted/belt-chart';
import { farShown } from '~/lib/uncharted/far-ground';
import { clustersAt, looking, lookHold, reachHere, startLook } from '~/lib/uncharted/belt-scout';
import { reachStep, scoutLure, type ScoutStep } from '~/lib/uncharted/scout-advice';
import type { RailStop } from '~/engine/admiral-zoom';
import { answerSignal, cameAboard, castOffHold, massOf, wentAshore } from '~/lib/uncharted/game';
import { freePods, goodsNames, usedPods } from '~/lib/uncharted/goods';
import { berthFee, crossingSupplies, daysAboard, gentlerCrossing } from '~/lib/uncharted/harbour';
import { fuelFor } from '~/lib/flight/fuel';
import { facilityKey } from '~/lib/flight/ship-stations';
import { board as jobsAt, forHere, settlement } from '~/lib/uncharted/jobs';
import { collectPay, warnings } from '~/lib/uncharted/outposts';
import { visitHold } from '~/lib/uncharted/rock-site';
import { isStationDoor, stationAt, type Door } from '~/lib/uncharted/stations';
import { officeName, ownerAt } from '~/lib/uncharted/owners';
import { procurement } from '~/lib/uncharted/procurement';
import { companyStep, offerTip } from '~/lib/uncharted/company-advice';
import { ringClosed } from '~/lib/uncharted/ring-orders';
import { chapterOf, firstBriefing, nextOrder, readCard, unread } from '~/lib/uncharted/story';
import { type Order } from '~/lib/uncharted/story-script';
import { berthing, marsOffer, moonArrival, moonFlight, phobosFreight, turnCall, turnOnWord } from '~/lib/uncharted/shakedown';
import { deskOf, deskWord, many, pagesOf, type PageId } from '~/lib/uncharted/ship-desks';
import { captainPays } from '~/lib/uncharted/fuel-market';
import { placeName, townOn, towns } from '~/lib/uncharted/towns';
import { groundTip, townFor } from '~/lib/uncharted/moon-office';
import { groundRead } from './MoonParts';
import { HeatReading } from './HeatReading';
import { AskCard, Ways, type Way } from './AskCard';
import { HuntOrbit } from './HuntOrbit';
import { Jumpers } from './Jumpers';
import { TankerRaid } from './TankerConvoy';
import { LIMP_HULL } from '~/lib/uncharted/raiders';
import { RaiderOrbit } from './RaiderOrbit';
import { OrbitSensors } from './OrbitSensors';
import { engineIn, markOf } from '~/lib/uncharted/engines';
import { installedParts } from '~/lib/uncharted/equipment';
import { showCompany } from '~/engine/uncharted/company-look';
import { showHost } from '~/engine/uncharted/port-host';
import { showHeat, showPier, showWindfall } from '~/engine/uncharted/windfall-look';
import { hunted, radiatorLook } from '~/lib/uncharted/hunt';
import { engineHeat } from '~/lib/uncharted/thermal';
import { guestsAt } from '~/lib/uncharted/lounge';
import { leading, ledHulls } from '~/lib/uncharted/convoy-lead';
import { raidAsked } from '~/lib/uncharted/tanker-convoy';
import { jointJob, partnerHulls } from '~/lib/uncharted/partners';
import { cradleLooks } from './cradle-look';
import { cr, DAY, daysOf, type Game, type LookKind, type TownId } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { Advisor, StoryCard, tipWord } from './Pip';
import { portStep } from '~/lib/uncharted/port-step';
import { plottedDelivery, previewDestination, reviewingOrder, voyageMark } from './course';
import { PortClock } from './PortFooter';
import { led, progress, quiet } from '~/lib/uncharted/moments';
import { portStop } from '~/lib/uncharted/port-clock';
import { seals } from './Seal';
import { ShipDesk, type DeskTab } from './ShipDesk';
import { BenchPage, CrewPage, HelmPage, HoldPage, JobsPage, NewsPage, ShipPage, StoryPage, TacticalPage } from './ShipPages';
import { Icon } from './icons';
import { stepInside, usePlay, type BoardId, type Ui } from './play';
import { useBack } from './step-back';
import { Town } from './Town';
import { rumourTarget } from '~/lib/uncharted/destinations';
import { callers, captainOf, orbitName } from '~/lib/uncharted/captains';
import { incomingHail } from '~/lib/uncharted/hails';
import { Radio } from './Hails';
import { workWaiting } from './station-pods';
import { BackMark, BuoyPods, OrbitPods, ReachPods, StationPods } from './StationPods';
import { StationRing } from './StationRing';
import { showPart } from './RingMenu';
import { atPart, isDesk, orders as ringOrders } from './ring-options';
import { focusNext, lostFocus } from './focus';
import { BeltBoard } from './BeltBoard';
import { BasesPage } from './BasesPage';
import { offerRead, PowersPage } from './PowersPage';
import { CompanyPage } from './CompanyPage';
import { isFalling, openAbout, openAt, openStep } from './company-open';
import { callersAt, callsAt } from '~/lib/uncharted/company-callers';
import { allCallers, rivalCallers } from '~/lib/uncharted/rival-callers';
import { stationNamed } from '~/lib/uncharted/visitors';
import { pressing } from '~/lib/uncharted/company-views';
import { LinesPage } from './LinesPage';
import { alerts as companyCalls, rankOf } from '~/lib/uncharted/company';
import { alongside, Bridge, DockKey, localStops, orbitOf } from './Bridge';
import { boardFaces } from './BoardHead';
import { shipSeats } from './CrewPods';
import { NearBoard } from './NearBoard';
import { PurseBoard } from './PurseBoard';
import { RestartCard, Settings } from './Settings';
import './uncharted.css';
import { PortWork } from './Earnings';
import { ShuttleRuns, aheadName, useOutlook } from './ShuttleRuns';
import { Moments } from './Moments';
import { ProspectDesk } from './ProspectDesk';
import { DrillDesk } from './DrillDesk';
import { EngineeringDesk, HumPage } from './EngineeringDesk';
import { deskRocks } from '~/lib/uncharted/prospect-desk';
import { drillCalls, hasDrill } from '~/lib/uncharted/drill';
import { dronesOut } from '~/lib/uncharted/soundings';
import { BeltView } from './BeltView';
import { StarView } from './StarView';
import { farStops } from '~/lib/uncharted/star-cards';
import { AU_KM } from '~/lib/astro/constants';
import { RockVisit } from './RockVisit';
import { MoonVisit } from './MoonVisit';
import { ShuttleWatch } from './ShuttleWatch';
import { WayServices } from './WayStation';
import type { WayTab } from './way-tabs';
import { localRuns, shuttleHold } from '~/lib/uncharted/shuttle';
import { bestPlan, netOf, planFor } from '~/lib/uncharted/shuttle-plan';
import { runsOf } from '~/lib/uncharted/shuttle-roster';
import { left, dateAt, spoken, tonnes } from '~/lib/uncharted/readings';
import './bridge.css';
import './flow.css';

// The frame of the Uncharted page on the shared deck. It stands where
// Admiral's dock stands and in the same shape: the chart's tools at the top,
// a tab on the left edge, the ashore and course keys in the corner, and the
// ship's key with its fan of stations in the middle. The key and the fan are
// the deck's own parts. Her boards and shore counters share the chart.

/** Aurora's boards, asked for by a key or a link, and the board of hers that answers. */
const answer: Partial<Record<AdmiralSheet, BoardId>> = {
  operations: 'near',
  fleet: 'crew',
  economy: 'ledger',
  story: 'log',
  threats: 'tactical',
  contracts: 'jobs',
  helm: 'ship',
};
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
    const door = place && (isStationDoor(place) || townFor(game(), here).places.includes(place)) ? place : undefined;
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
    if (order.go === 'company' || order.go === 'lines' || order.go === 'bases') return ui().setBoard(order.go);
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
    if (order.go === 'company' || order.go === 'lines' || order.go === 'bases') return ({ company: 'Company', lines: 'Lines', bases: 'Bases' } as const)[order.go];
    const here = town();
    if (!order.go) return 'Hint';
    if (!here || (order.at && order.at !== here)) return 'Where';
    return order.go !== 'town' && townFor(game(), here).places.includes(order.go) ? placeName(towns[here], order.go) : 'Go ashore';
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
    if (to) return 'Bound for ' + worldName(to) + ' · ' + left(status.course!.arrival - now()) + ' to go';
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
    const at = (page?: WayTab) => () => { ui().setWayPage(page); ui().setBoard('way'); };
    const services = at('supplies');
    if (g.busy) return {
      label: 'Skip ahead', title: g.busy.what, skip: true, hint: g.busy.what + ', ' + spoken(g.busy.until - now()) + ' to go.', run: skipOn,
    };
    const [trial] = readyHere(g, stop);
    if (trial) return {
      label: 'Hand it in', title: 'Hand in an experiment for ' + cr(trialAt(g, trial, stop).pay),
      hint: trial.name + ' is for this laboratory. I haven’t touched it, Captain. I only looked.', run: at('lab'),
    };
    const earned = fleetPay(g);
    if (earned.cr >= 300) return collectShips(earned);
    const [hull] = waitingAt(g, stop);
    if (hull) return {
      label: 'Give the order', title: 'Say what ' + hull.name + ' will be',
      hint: 'There she lies, Captain. They can begin today, as soon as somebody tells them what to make of her.', run: at('works'),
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
    // Nothing is waiting, so he shows her round: once, and only what she could take up.
    if (stop.dealer && !g.oldShips?.length && shipsFor(g, stop).some((ship) => ship.price * 1.8 < g.purse)) return {
      label: 'See the ships', title: 'Look at the old ships', hint: stop.word, run: at('ships'),
    };
    if (stop.lab && !g.trials?.length && offers(g, stop).some((offer) => offer.pods <= freePods(g))) return {
      label: 'Laboratory', title: 'Ask at the laboratory',
      hint: 'They have things to be flown, and no ship. We have a ship, and ' + (freePods(g) === 1 ? 'one pod' : freePods(g) + ' pods') + ' to spare.', run: at('lab'),
    };
    const scouting = reachStep(g, fuel());
    if (scouting) return scout(scouting);
    return { label: 'Navigation', title: 'Choose where to go next', hint: stop.word, run: () => { ui().setBoard(undefined); deck().destinations(); } };
  };
  const collectShips = (earned: ReturnType<typeof fleetPay>) => ({
    label: 'Collect ' + cr(earned.cr), title: 'Collect ' + cr(earned.cr) + ' from our old ships',
    hint: (earned.rows.length === 1 ? earned.rows[0].name + ' has' : 'Our ' + earned.rows.length + ' old ships have') + ' been busy, Captain. We were told they would never fly again.',
    run: () => { if (act(collectFleet)) deck().tell(last()); },
  });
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
      label: 'Skip ahead', title: g.busy.what, skip: true, hint: pipStop(g)?.past ? busyStep(g)!.text : g.busy.what + ', ' + spoken(g.busy.until - now()) + ' to go. All hands are on it.',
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
    const earned = fleetPay(g);
    if (earned.cr >= 300) return collectShips(earned);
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
      label: step.company ? boardFaces[step.company.page].name : step.at === 'aboard' ? rockWork(step) ?? (step.move ? 'Belt' : stepName(g, step)) : stepName(g, step),
      title: step.at === 'aboard' ? stepName(g, step) : 'Go ashore: ' + stepName(g, step),
      skip: step.at === 'aboard' && !step.move && !step.company,
      hint: step.at === 'aboard' ? step.text : step.lead,
      run: () => {
        const ask = far();
        if (!ask) return;
        if (ask.at !== 'aboard') return ashore(ask.at);
        if (ask.company) return openStep(ui(), game(), ask.company);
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
          hint: 'I’d allow ' + tonnes(fuelKg, 'up') + ' of fuel and ' + daysOf(days) + ' of stores. Let’s visit the harbour office.',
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
    const own = (g.story?.chapter ?? 0) >= 8, company = companyStep(g);
    if (company) return { label: company.label === 'Answer them' ? company.label : boardFaces[company.page].name, title: company.label, hint: company.text, run: () => openStep(ui(), game(), company) };
    const offer = own && offerTip(g, offerRead());
    if (offer) return { label: boardFaces[offer.page].name, title: offer.label, hint: offer.text, run: () => openAt(ui(), offer.page, offer.about) };
    const ground = own && groundRead() !== here && groundTip(g);
    if (ground) return { label: placeName(towns[here], 'claims'), title: 'Go ashore to the ground office', hint: ground, run: () => ashore('claims') };
    const order = own && tip.board !== 'navigation' ? undefined : nextOrder(g);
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
    ui().showBelt(place ?? (isBeltPlace(bound) || isFarPort(bound) ? bound : 'ceres'), close);
  }
  return { ashore, go, goWord, where, plot, action, turn, buyer, far, openBelt };
}

/** At such a place, or on the way to one. */
const along = (is: (id: string | undefined) => boolean, game: Game, deck: DeckFrame, now: number) => {
  const { course } = deck.status();
  return is(game.world) || (!!course && !course.passage && course.arrival > now && is(course.target));
};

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
  const outlook = useOutlook(props);
  /** She waits for her burn. That is time a shuttle can earn in. */
  const wait = createMemo(() => {
    const burn = game().leaves;
    return burn !== undefined && burn > now() && !props.deck.preview() ? { burn, fit: bestPlan(game(), undefined, outlook.captain(), burn) } : undefined;
  });
  const briefing = createMemo(() => {
    const g = game();
    if (g.meeting || hunted(g) || g.signal || (unread(g) && quiet(g, props.deck.status().phase))) return false;
    if (leaving() && !wait() && !props.deck.preview()) return false;
    const last = choice();
    if (last?.seed === g.seed && last.ashore === g.tally.ashore && last.view === view()) return last.open;
    if (!props.ui.prefs().pip) return false;
    if (wait()) return roomy && !!wait()!.fit.length;
    return !!convoyPhase() || view() === 'arrival' || view() === 'leaving' || view() === 'approach' ||
      // Up to the first base Pip keeps the next step in view at every berth. Folded, he stays folded there.
      (view() === 'deck' && (!!g.call || !!mooredAt(g)) && (roomy || led(g)) && !!ways.action());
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
  /** The rush call the captain has looked at. Pip speaks of it once, and then of the next step again. */
  const [heard, setHeard] = createSignal<string>();
  const advice = createMemo(() => {
    if (props.deck.preview()) return {
      label: 'Course', title: 'Review course', hint: 'This is a preview, Captain. We can check the route before we cast off.',
      run: toggleCourse,
    };
    const waiting = wait();
    if (waiting) {
      const { burn, fit } = waiting;
      const out = runsOf(game()).length + planFor(game(), outlook.here()).length;
      const word = 'We burn in ' + spoken(burn - now()) + ', Captain. ';
      if (fit.length) return { label: 'Shuttles', title: 'Plan the shuttles',
        hint: word + (fit.length === 1 ? 'One shuttle run fits' : fit.length + ' shuttle runs fit') + ' before that, for ' + cr(fit.reduce((n, run) => n + netOf(run), 0)) + '.', run: () => board('earn', false) };
      if (out) return { label: 'Shuttles', title: 'View the shuttles', hint: word + 'Every boat is home before that.', idle: true, run: () => board('earn', false) };
      return { label: 'Course', title: 'View the course', hint: word + 'Nothing holds us here.', idle: true, run: toggleCourse };
    }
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
    // A long crossing is when there is time for what waits aft: a question first, and what is badly worn after the work ahead.
    const aft = flight && !flight.docking ? waitsAft(game()) : undefined;
    const goAft = aft && { label: 'Go aft', title: aft.title, hint: aft.hint, run: () => board('engine', false) };
    if (goAft && humCard(game())) return goAft;
    const next = outlook.ahead();
    if (flight && next && !game().plan?.length && !flight.docking) {
      const runs = bestPlan(game(), next);
      if (runs.length) return { label: 'Shuttles', title: 'Book work ahead',
        hint: flight.text + ' There is shuttle work where we’re going: ' + runs.length + (runs.length === 1 ? ' run' : ' runs') + ' for ' + cr(runs.reduce((n, run) => n + netOf(run), 0)) + '.',
        idle: true, run: () => { props.ui.setBound(true); board('earn', false); } };
    }
    if (goAft) return goAft;
    if (flight) return { label: 'Course', title: 'View the course', hint: flight.text, idle: true, run: toggleCourse };
    const call = outlook.rush();
    if (call && call.slot !== heard() && !led(game())) return { label: 'Rush call', title: 'Answer the rush call',
      hint: call.client.name + ' needs a boat in a hurry: ' + call.load + ', for ' + cr(call.net) + '. The call stands for another ' + spoken(call.by - now()) + '.',
      run: () => { setHeard(call.slot); board('earn', false); props.ui.setAim(call.slot); } };
    const step = ways.action();
    if (step) return step;
    const g = game();
    const run = runsOf(g)[0];
    const hint = run ? 'The shuttle is out for another ' + spoken(run.until - now()) + (g.plan?.length ? ', with ' + many(g.plan.length, 'more run') + ' booked behind it.' : '. I’ll track the flight.') :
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
    const runs = runsOf(game()), booked = game().plan?.length ?? 0;
    return runs.length ? runs.length + ' flying · ' + (booked ? booked + ' booked' : left(runs[0].until - now())) : undefined;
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
  /** A way station has no town: its counters are the pages of one board. */
  const buoy = createMemo(() => props.deck.preview() ? undefined : mooredAt(game()));
  const waitsAt = (stop: WayStation, tab: WayTab) =>
    tab === 'lab' ? !!readyHere(game(), stop).length : tab === 'works' && !!waitingAt(game(), stop).length;
  /** The ships in this orbit, beside the one she keeps station with. */
  const nearby = createMemo(() => callers.filter((c) => c.to !== props.deck.status().passage?.to && c.ship.id === orbit()));
  // A station picked on the fan folds it in, and fans out again as that station.
  const ring = () => props.deck.fan.open() ? props.ui.ring() : undefined;
  // The chart keeps its names clear of the fan and of a ring, which stand still on a stopped clock as well. They are in their place by then.
  createEffect(
    () => [props.deck.fan.open(), ring(), props.deck.picking()].join(),
    () => {
      const late = setTimeout(() => props.deck.redraw(), 200);
      return () => clearTimeout(late);
    },
  );
  const posted = createMemo(() => {
    const here = berth();
    return here && ring() === 'jobs' ? jobsAt(game(), here, fuel()).length : 0;
  });
  createEffect(() => !props.deck.fan.open() && !props.ui.ashore(), (folded) => { if (folded) props.ui.setRing(undefined); });
  createEffect(
    () => ({ now: ring() ?? (props.deck.picking() ? 'navigation' : undefined), fan: props.deck.fan.open() }),
    ({ now, fan }, last) => {
      // Back on the fan the keyboard is on the key it came from.
      const before = last?.now;
      if (now || !before || !fan) return;
      const key = before === 'navigation' || (isDesk(before) && before !== 'near') ? '#uc-stations [data-station="' + before + '"]' : '#uc-keepers [data-place="' + before + '"]';
      focusNext(() => document.querySelector(key));
    },
  );
  const stepBack = useBack(() => props.deck, () => props.ui);
  const back = () => !!ring() || props.deck.picking();
  /** The ship's key: one step back from a ring, and otherwise the fan with every desk on it. The board in front goes. */
  const turnKey = () => {
    if (back()) return void stepBack();
    if (props.ui.board()) props.ui.setBoard(undefined);
    props.deck.fan.toggle();
  };
  createEffect(
    () => ({ picking: props.deck.picking(), course: props.deck.sheet() === 'course' }),
    ({ picking }, before) => { if (picking && !before?.picking) props.ui.setOverCourse(!!before?.course); },
  );
  // A tap beside the ring of places puts it away, as it does the fan. What was looked at stays on the course key.
  onSettled(() => {
    const beside = (event: MouseEvent) => {
      if (!props.deck.picking() || !(event.target as Element | null)?.closest?.('canvas,.sd-window')) return;
      props.deck.change(props.ui.overCourse() ? 'course' : undefined);
    };
    window.addEventListener('click', beside, true);
    return () => window.removeEventListener('click', beside, true);
  });
  // What opens takes the keyboard where its key has gone, and what closes gives it back to the key it was opened with.
  let opener: Element | null = null;
  createEffect(
    () => ({ front: props.ui.ashore() ? 'town' : props.ui.board() ? 'board' : undefined, fan: props.deck.fan.open() }),
    ({ front, fan }, last) => {
      const before = last?.front;
      if (front === before) return;
      const lost = lostFocus();
      if (front && !before) opener = lost ? null : document.activeElement;
      // The key may only go with the next picture, such as the tab for jobs under its own board.
      if (front === 'board') focusNext(() => (lostFocus() || !document.activeElement?.checkVisibility({ visibilityProperty: true }) ? document.querySelector('.uc-board') : undefined));
      if (front || !before || !lost || fan) return;
      const key = opener;
      focusNext(() => key?.isConnected && key.checkVisibility({ visibilityProperty: true }) ? key : document.querySelector(before === 'town' ? '[data-tool=ashore],.am-ship' : '.am-ship'));
    },
  );
  const calling = () => game().inPort ? game().hail && incomingHail(game()) : undefined;
  const seats = shipSeats(game);
  return (
    <>
    {/* The bar of the chart stands in its place ashore as well: nobody goes back aboard to set a clock. */}
    <Show when={!props.ui.watching() && !alongside(props.deck, true)}>
      <Says word="bar" />
      <Says word="first" when={chapterOf(game())?.n === 1} />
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
    </Show>
    <Show when={!props.ui.ashore() && !props.ui.watching() && !alongside(props.deck, true)}>
      <Says word="dock" />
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
      {/* In port the clock is the same one aboard and ashore, with Skip ahead under it. */}
      <Show when={game().inPort && !props.deck.preview() && !props.deck.status().passage?.hardDock}>
        <Says word="port-clock" />
        <Says word="skip-key" when={!!portStop(game())} />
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
          <Says word="track" />
          <Show when={!props.deck.preview()} fallback={
            <div class="sb-track uc-track uc-preview" role="status">
              <Glyph name="orbit" size={17} />
              <small>Preview · {dateAt(game(), now())}</small>
              <b>{props.deck.phaseLabel()}<Show when={mark()}>{target => ' → ' + previewDestination(target())}</Show></b>
            </div>
          }>
            <div class="sb-track uc-track" data-complete={!!game().story?.ended}>
              <button class="sb-track-say" title={crossing() ? 'The course she is on' : 'What lies near'} onClick={() => crossing() ? toggleCourse() : reach() ? lookout() : board(orbit() ? 'near' : buoy() ? 'way' : 'ship', false)}>
                <Icon name="hull" size={17} />
                <span>
                  <small>{dateAt(game(), now())}</small>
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
        <Show when={!props.ui.board() && !props.deck.sheet() && !game().inPort && leading(game())}>
          {convoy => (
            <aside class="uc-screen" aria-label="Our convoy in formation">
              <Icon name="convoy" size={22} />
              <div><strong>We lead {convoy().name}</strong>
                <span>{convoy().ships.length} ships behind us, to {towns[convoy().lane!.to as TownId].name}</span>
              </div>
            </aside>
          )}
        </Show>
        <Show when={!props.ui.board() && !props.deck.sheet() && !game().inPort && !inFormation(game()) && !leading(game()) && jointJob(game())}>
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
      <div class="am-dock uc-fan uc-crew-fan" data-berthed={ringed()} data-ring={back()}>
        <Says word="berthed" when={ringed()} />
        <i class="uc-fan-ground" aria-hidden="true" data-over-chart={props.deck.fan.open() && !back()} />
        {props.deck.leg()}
        <ShipKey
          open={props.deck.fan.open() && !ring()} toggle={turnKey} label={back() ? 'Back to the ship’s stations' : undefined}
          berth={berth() ? [ways.where(), dateAt(game(), now()), cr(game().purse), shuttleSummary()].filter(Boolean).join(' · ') : undefined}
          controls={ringed() ? 'uc-stations uc-keepers' : 'uc-stations'}
          hull={hull()} fuel={tank()}
        />
        <BackMark on={back()} />
        <StationFan
          id="uc-stations" open={props.deck.fan.open() && !ring()} stations={seats} reading={gaugeReading} hull={hull()} fuel={tank()}
          pick={(seat) => {
            if (seat !== 'navigation') return props.ui.setRing(seat);
            props.ui.setBoard(undefined);
            props.deck.destinations();
          }}
        />
        <Show when={berth()} fallback={<Show when={reach()} fallback={
          <Show when={stops().length} fallback={
            <Show when={buoy()}>{stop => <BuoyPods stop={stop()} open={props.deck.fan.open() && !ring()} waits={tab => waitsAt(stop(), tab)}
              enter={tab => { props.ui.setWayPage(tab); board('way', false); }} />}</Show>
          }>
            <OrbitPods open={props.deck.fan.open() && !ring()} stops={stops()} waits={calling()?.captain.to}
              pick={to => { board('near', false); props.ui.setAim(to); }} all={() => board('near', false)} />
          </Show>
        }>
          {at => (
            <ReachPods reach={at()} stop={buoy()} open={props.deck.fan.open() && !ring()} running={looking(game())?.kind} hold={kind => lookHold(game(), kind)}
              found={clustersAt(game(), at().id).filter(c => c.state === 'chart').length}
              enter={() => board('way', false)} belt={() => lookout()} look={lookout} ground={() => board('belt', false)} />
          )}
        </Show>}>
          {port => (
            <StationPods
              town={townFor(game(), port())} station={portStation()} owner={portStation()?.owner ?? ownerAt(port())}
              waits={door => props.deck.fan.open() && workWaiting(game(), port(), door, canSupply(), portStation()?.key)}
              guests={portStation() ? guestsAt(game(), portStation()!.key).map(g => g.visitor) : []}
              open={props.deck.fan.open() && !ring()}
              near={{ ships: nearby(), waits: !!calling(), open: () => nearby().length ? props.ui.setRing('near') : board('near', false) }}
              enter={props.ui.setRing}
            />
          )}
        </Show>
        <StationRing
          ready={props.deck.fan.open()} station={ring()} game={game()} offers={posted()}
          aboard={{
            fuel: fuel(), stick: props.deck.helm.ready(), ships: nearby().map(c => c.to), calling: calling()?.captain.to,
            bound: !game().inPort ? props.deck.status().course?.target : undefined,
            work: !!berth() || runsOf(game()).length > 0 || !!game().plan?.length || !!outlook.ahead(),
            belt: along(isBeltPlace, game(), props.deck, now()) || !!regionsHere(game()).length || !!game().deeds.length || !!findsAt(game()).length,
          }}
          port={berth() ? {
            town: townFor(game(), berth() as TownId), station: portStation(), owner: portStation()?.owner ?? ownerAt(berth() as TownId),
            guests: portStation() ? guestsAt(game(), portStation()!.key) : [],
          } : undefined}
          turn={props.ui.setRing}
          enter={(place, part) => props.ui.through(place, () => {
            props.deck.change();
            props.ui.setBoard(undefined);
            ways.ashore(place);
            atPart(props.ui, place, part);
          })}
          board={(key) => {
            if (key === ringOrders.stick || key === ringOrders.course) {
              props.ui.setBoard(undefined);
              if (key === ringOrders.stick) return props.deck.helm.take();
              return game().inPort || !props.deck.status().course ? props.deck.destinations() : props.deck.change('course');
            }
            props.ui.through(ring()!, () => {
              if (key === ringOrders.aft) return board('engine', false);
              const cut = key.indexOf('/'), part = key.slice(cut + 1), page = key.slice(0, cut);
              board(isDesk(page) ? pagesOf[page][0] : page as BoardId, false);
              if (key.startsWith('near/')) props.ui.setAim(part || undefined);
              else props.ui.setPart(part || undefined);
            });
          }}
        />
      </div>
    </Show>
    </>
  );
}

export function Boards(props: { deck: DeckFrame; ui: Ui }) {
  const { game, act, change, now, fuel, ui, last, plot: plotTo } = usePlay(() => props.deck, () => props.ui);
  const reports = createMemo(() => game().rumours.filter((r) => rumourTarget(r, game().at)));
  const s = () => sheet(game());
  const town = () => game().call?.town;
  const station = createMemo(() => {
    const here = town();
    return here && stationAt(here, props.deck.status());
  });
  const bridge = createMemo(() => alongside(props.deck, true));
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
    // On the list of places the figures say so themselves, and another is a press away. A place that was only looked at is no course yet.
    if (!town() || !planning || course || props.deck.sheet() !== 'course' || props.deck.picking() || props.ui.board() || props.ui.ashore() || game().meeting || hunted(game())) return;
    if (!/^Insufficient fuel\b/.test(error)) return;
    const to = townOn(props.deck.mark()?.world ?? '')?.id;
    const trip = to && to !== town() ? 'The trip to ' + towns[to].name : 'The crossing';
    // The planner's own figure, for her load and this setting.
    const kg = needed && fuelFor(needed, massOf(game()), drive);
    return {
      to,
      drive,
      word: trip + (kg ? ' takes ' + tonnes(kg, 'up') + ' at ' + drive + ' G.' : ' takes more than we carry.'),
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
    const fill: Way = { key: 'fill', icon: () => <Icon name="fuel" size={18} />, title: 'Take on fuel', note: 'At the harbour office, ' + cr(town() ? captainPays(game(), town()!) : 0) + ' a tonne.', run: drop(() => ashore('harbour')) };
    const { to, gentler: slow } = dry() ?? {};
    const ease: Way[] = to && slow ? [{ key: 'ease', icon: () => <Glyph name="clock" size={18} />, title: 'Ease the engine to ' + slow.drive + ' G', note: 'About ' + tonnes(slow.fuelKg, 'up') + ' and ' + daysOf(Math.ceil(slow.days)) + '.', run: () => plotTo(to, slow.drive) }] : [];
    const other: Way = { key: 'other', icon: () => <Glyph name="compass" size={18} />, title: 'Choose another port', note: 'See what each crossing takes.', run: drop(() => props.deck.destinations()) };
    const stay: Way = { key: 'stay', icon: () => <Glyph name="close" size={18} />, title: 'Stay here', note: 'Forget this course.', run: drop(() => {}) };
    // Full tanks are the most she carries: more fuel is no answer then.
    return fuel() < s().tankKg - 50 ? [fill, ...ease, other, stay] : [...ease, other, stay];
  });
  const signals: Way[] = [
    { key: 'fee', icon: () => <Icon name="purse" size={18} />, title: 'Take the fee · 150 cr', note: 'Paid now, for a job on our way.', run: () => reply('fee') },
    { key: 'favour', icon: () => <Glyph name="signal" size={18} />, title: 'No charge', note: 'They owe us one.', run: () => reply('favour') },
  ];

  const stepBack = useBack(() => props.deck, () => props.ui);
  onSettled(() => {
    props.ui.returns({
      unfold: (ring) => {
        if (!props.deck.fan.open()) props.deck.fan.toggle();
        props.ui.setRing(ring);
      },
      aboard: () => { change(cameAboard); },
    });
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
      // A ship of ours on her line: her page is the one about the lines.
      if (id.startsWith('line/rival/')) return openAt(ui(), 'powers', id.split('/').slice(1, 3).join('/'));
      if (id.startsWith('line/')) return openAt(ui(), 'lines', id.slice('line/'.length));
      // A comet lies in no region. The Belt view shows it, and what can be done about it.
      if (isFalling(game(), id)) return openAbout(ui(), game(), id);
      ui().setBoard('belt');
      flush();
      ui().setAim(id.replace(/^region\//, ''));
    });
    // In a town a number is a door. Escape is one step back, aboard and ashore.
    const keys = (event: KeyboardEvent) => {
      // The free view hides all of this, so its keys are its own.
      if (props.ui.watching() || props.ui.dispatch() || document.querySelector('.uc-veil, dialog[open], .sd-free')) return;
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
      if (event.key === 'Escape') {
        // On the bridge of another ship Escape is hers, and with nothing open it is the deck's.
        if (bridge() || !stepBack()) return;
        event.preventDefault();
        return event.stopPropagation();
      }
      // A ring that is open has its own keys. Aboard, every other key is the deck's.
      if (props.ui.ring() || !props.ui.ashore()) return;
      const here = town();
      if (here && (event.key === '7' || (event.key === '8' && station()))) {
        event.preventDefault();
        event.stopPropagation();
        props.ui.setSaid('');
        props.ui.setPlace(event.key === '7' ? 'office' : 'lounge');
      } else if (here && /^[1-6]$/.test(event.key)) {
        const door = townFor(game(), here).places[Number(event.key) - 1];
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
      if (document.querySelector('.sd-free')) return;
      if (props.ui.ashore() || document.querySelector('.uc-veil, .uc-portrait-view[open]')) event.stopPropagation();
    };
    window.addEventListener('keydown', keys, true);
    document.addEventListener('keydown', hold);
    return () => {
      window.removeEventListener('keydown', keys, true);
      document.removeEventListener('keydown', hold);
    };
  });
  // A pod of the ring opens a board at its own section.
  createEffect(
    () => (props.ui.board() && !props.ui.ashore() ? props.ui.part() : undefined),
    (part) => {
      if (!part) return;
      showPart(() => document.querySelector('.uc-board'), part);
      props.ui.setPart(undefined);
    },
  );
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
  const inBelt = createMemo(() => along(isBeltPlace, game(), props.deck, now()));
  // At the ports past it, one for everything that goes round out there.
  const farOut = createMemo(() => !inBelt() && farShown(game()) && along(isFarPort, game(), props.deck, now()));
  const beltStop: RailStop = { name: 'Belt', km: seenKm(standAt('belt', [])), title: 'The long belt, both ways round from Ceres', press: () => openBelt() };
  const farStop: RailStop = { name: 'Far', km: seenKm(standAt('far', [])), title: 'The far ports, the Kuiper belt and the comets', press: () => openBelt() };
  const starRail = createMemo(() => farStops(game(), inBelt() || farOut()));
  createEffect(() => [inBelt() ? beltStop : farOut() ? farStop : undefined, starRail()] as const, ([own, far]) => {
    props.deck.railStops([...(own ? [own] : []), ...far.map(({ name, title, au }): RailStop => ({ name, title, km: au * AU_KM, press: () => props.deck.lookOut(au * AU_KM) }))]);
  });
  // A way station has no town: its services open by themselves where there is room, and close as she leaves.
  createEffect(
    () => mooredAt(game())?.id,
    (stop, before) => {
      if (stop === before) return;
      if (!stop) {
        if (before) props.ui.leaveBoard('way');
        return;
      }
      props.ui.setWayPage(undefined);
      props.ui.setSaid('');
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
      escorts: game().meeting ? undefined : inFormation(game()) ? escort(game().convoy!) : crossing() ? (ledHulls(game()) ?? partnerHulls(game())) : undefined,
      cradles: cradleLooks(game(), sheet(game()).cradles, props.ui.ashore()),
      flying: runsOf(game()).map((r) => r.cradle),
      upgrades: game().upgrades,
      engine: engineIn(game()).id,
      mark: markOf(game()),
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
    () => radiatorLook(game(), engineHeat(props.deck.status().course ?? undefined, sheet(game()).plume, now())),
    (look) => {
      showHeat(look);
    },
  );
  // The ships at the other berths, by the timetable and in their own paint.
  createEffect(
    () => game(),
    (now) => showPier((station) => Object.fromEntries(guestsAt(now, station).map((g) => [g.berth, g.visitor.paint]))),
  );
  // Whose port it is, on the sign at its pier.
  showHost((port) => {
    const station = stationNamed(facilityKey(port));
    return station && { ...station.owner, place: station.name, seal: seals[station.owner.id] };
  });
  // Our own ships, where she lies: at a berth, standing off, or on their way in and out. The other companies’ lie there too.
  createEffect(
    () => ({ game: game(), now: now() }),
    ({ game: g, now: at }) => showCompany({ at: (world) => allCallers(callersAt(g, world), rivalCallers(g, world, at), world), calls: (world) => callsAt(g, world), now: at }),
  );
  /** The captain is in the engine room. Whoever calls, hunts or hails brings them forward again. */
  const aft = createMemo(() => props.ui.board() === 'engine' && !props.ui.ashore() && !bridge() && !game().meeting && !hunted(game()) && !game().signal && !props.deck.preview());
  createEffect(() => props.ui.board() === 'engine' && !aft(), (called) => { if (called) props.ui.setBoard(undefined); });
  // The page turns where the chapter ended, at a counter as well as aboard. A flight or a skip on show ends first.
  // Two pages never open on top of each other: after the sum of the first claim, chapter 6 waits until we are back aboard.
  const storyPage = createMemo(() => {
    if (bridge() || game().meeting || hunted(game()) || props.ui.settling() || props.ui.skip() || props.ui.paid() || props.ui.prospect() || props.ui.drill() || aft() || props.ui.watching() || props.ui.dispatch()) return;
    const page = unread(game());
    // Nor does one stand in front of the way out, or of the way in.
    if (page && !quiet(game(), props.deck.status().phase)) return;
    return page?.kind === 'chapter' && page.chapter.n === 6 && props.ui.ashore() ? undefined : page;
  });
  // The engineer comes forward with a part of the tale when it is new, and after a page of the story, never on top of it.
  const humPage = createMemo(() => {
    if (storyPage() || unread(game()) || bridge() || game().meeting || hunted(game()) || game().signal || props.ui.settling() || props.ui.skip() || props.ui.paid() || props.ui.prospect() || props.ui.drill() || aft() || props.ui.watching() || props.ui.dispatch() || props.ui.ashore() || props.deck.preview()) return;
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
    () => (storyPage() && 'page ' + game().story?.chapter + (game().story?.ended ? ' end' : '') + (ringClosed(game()) ? ' whole' : '')) || (humPage() && 'hum ' + humPage()!.part),
    (page) => {
      if (!page || props.deck.session().ship.clock.paused) return;
      heldForCard = true;
      props.deck.pause(true);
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
  // Somebody astern stops the clock until she is answered. Being hunted, being
  // caught and having got away each stop it once, and a hunt then runs on.
  const caller = createMemo(() => game().meeting?.id ?? hunted(game()) ?? game().signal?.id);
  createEffect(
    () => caller(),
    (id) => {
      if (id) props.deck.pause(true);
    },
  );

  // Somebody is alongside a convoy of ours, somewhere else. The clock waits for the answer, or for her to say that it can wait.
  const [putOff, setPutOff] = createSignal('');
  const raided = createMemo(() => {
    const raid = raidAsked(game())?.raid;
    return !raid || raid.id === putOff() || props.ui.board() === 'lines' || storyPage() || humPage() || unread(game()) || game().meeting || hunted(game()) || game().signal || props.ui.skip() || props.ui.paid() || !quiet(game(), props.deck.status().phase) ? undefined : raid.id;
  });
  let heldForRaid = false;
  createEffect(
    () => raided(),
    (id) => {
      if (id) {
        if (props.deck.session().ship.clock.paused) return;
        heldForRaid = true;
        props.deck.pause(true);
      } else if (heldForRaid) {
        heldForRaid = false;
        props.deck.pause(false);
      }
    },
  );

  const local = createMemo(() => alongside(props.deck, false));
  const earnings = createMemo(() => {
    if (shuttleHold(game())) return 0;
    return Math.max(0, ...localRuns(game(), bridge() ?? local()).filter((r) => r.cradle >= 0).map((r) => r.net));
  });
  /** The mining desk stands among the boards in the belt, and wherever she is once she owns or found something there. */
  const beltOpen = () => props.ui.board() === 'belt' || inBelt() || !!regionsHere(game()).length || !!game().deeds.length || !!findsAt(game()).length;
  /** The rock on the prospecting desk, for as long as it lies near the berth and nobody has filed it. */
  const prospected = createMemo(() => {
    const id = props.ui.prospect();
    return id && !props.ui.ashore() && !game().meeting && !props.deck.preview() && deskRocks(game()).some((find) => find.id === id) ? id : undefined;
  });
  createEffect(() => !!props.ui.prospect() && !prospected(), (gone) => { if (gone) props.ui.setProspect(undefined); });
  /** The claim on the drill desk. Its crew hears us wherever we are. */
  const drilled = createMemo(() => {
    const id = props.ui.drill();
    return id && !props.ui.ashore() && !game().meeting && !props.deck.preview() && hasDrill(game(), game().deeds.find((deed) => deed.site === id)) ? id : undefined;
  });
  createEffect(() => !!props.ui.drill() && !drilled(), (gone) => { if (gone) props.ui.setDrill(undefined); });
  const outlook = useOutlook(props);
  /** Work is found at a port or beside another ship, and can be booked on the way to one. */
  const work = createMemo(() => !!town() || !!runsOf(game()).length || !!game().plan?.length || !!alongside(props.deck, false) || !!outlook.ahead() || props.ui.board() === 'earn');
  /** The way station she is moored at. */
  const stop = createMemo(() => mooredAt(game()));
  /** A port, other ships or a booked convoy. */
  const near = createMemo(() => !!town() || !!orbitOf(props.deck) || !!local() || !!game().convoy || props.ui.board() === 'near');
  const page = () => props.ui.board() as PageId;
  /** A page of a desk is open, and not the settings or the engine room. */
  const paged = () => !!props.ui.board() && props.ui.board() !== 'settings' && props.ui.board() !== 'engine';
  /** What waits for an answer on each page of the company. */
  const calls = createMemo((): Partial<Record<PageId, number>> => {
    const list = pressing(companyCalls(game())), of = (kind: string) => list.filter((call) => call.kind === kind).length;
    return { company: list.length, lines: of('ship'), bases: of('base'), powers: of('power'), belt: drillCalls(game()).filter((call) => call.kind === 'stuck').length || undefined };
  });
  /** The pages of the desk that is open: what there is nothing of now has no tab. */
  const tabs = createMemo((): DeskTab[] => {
    if (!paged()) return [];
    const there: Partial<Record<PageId, boolean>> = { earn: work(), belt: beltOpen(), near: near(), way: !!stop() };
    return pagesOf[deskOf(page())].filter((id) => there[id] !== false || id === page()).map((id) => ({
      id, count: id === 'jobs' ? game().jobs.length : id === 'earn' ? runsOf(game()).length + (game().plan?.length ?? 0) : calls()[id], alarm: id === 'belt' && !!warnings(game()).length,
    }));
  });
  const word = createMemo(() => {
    if (!paged()) return '';
    const { course } = props.deck.status();
    return deskWord(game(), page(), {
      now: now(), fuelKg: fuel(), calling: !!game().inPort && !!game().hail && !!incomingHail(game()), leads: reports().length,
      bound: !game().inPort && course && course.arrival > now() ? { to: worldName(course.target), left: course.arrival - now() } : undefined,
      burn: outlook.burn(), ahead: outlook.ahead() && { to: aheadName(outlook.ahead()!), left: outlook.ahead()!.at - now() },
      rush: outlook.rush() && { who: outlook.rush()!.client.name, left: outlook.rush()!.by - now() },
      ships: orbitOf(props.deck) ? localStops(props.deck, orbitOf(props.deck)!).filter((to) => captainOf(to)).length : 0,
    });
  });
  // An answer belongs to the page it was given on.
  createEffect(() => props.ui.board(), () => { setTold(''); props.ui.setSaid(''); });
  const open = (to: PageId) => { props.ui.turnPage(to); };
  const desk = { get deck() { return props.deck; }, get ui() { return props.ui; }, run: (move: Parameters<typeof act>[0]) => say(act(move)), open, ashore };

  return (
    <>
      <RockVisit deck={props.deck} ui={props.ui} />
      <MoonVisit deck={props.deck} ui={props.ui} />
      <BeltView deck={props.deck} ui={props.ui} />
      <StarView deck={props.deck} ui={props.ui} />
      <Moments deck={props.deck} ui={props.ui} page={!!storyPage()} />
      <Show when={prospected()}>{(id) =>
        <ProspectDesk deck={props.deck} ui={props.ui} id={id()} office={!!town() && towns[town()!].places.includes('claims')} onFile={(rock) => {
          ashore('claims');
          props.ui.setAim(rock);
        }} />
      }</Show>
      <Show when={drilled()}>{(id) => <DrillDesk deck={props.deck} ui={props.ui} id={id()} />}</Show>
      <ShuttleWatch deck={props.deck} ui={props.ui} ashore={() => ashore()}
        more={earnings() > 0 && !props.ui.ashore()} onMore={() => { if (!bridge()) props.ui.setBoard('earn'); }} />
      <Show when={aft()}><EngineeringDesk deck={props.deck} ui={props.ui} /></Show>
      <Show when={!props.ui.watching() && props.ui.board() && props.ui.board() !== 'engine' && !props.ui.ashore() && !bridge()}>
        <Show when={props.ui.board() !== 'settings'} fallback={<Settings deck={props.deck} ui={props.ui} />}>
        <ShipDesk game={game()} page={page()} tabs={tabs()} word={word()} said={page() === 'way' ? props.ui.said() : told()}
          title={page() === 'way' ? stop()?.name : page() === 'near' && orbitOf(props.deck) ? orbitName(orbitOf(props.deck)!) + ' orbit' : deskOf(page()) === 'company' ? game().company?.name : undefined}
          place={page() === 'way' ? stop()?.point.designation : deskOf(page()) === 'company' && game().company ? rankOf(game()).name : undefined}
          room={page() === 'way' && stop() ? wayPicture(stop()!.id) : undefined}
          open={open} back={props.ui.from() && stepBack} close={() => props.ui.setBoard(undefined)}>
          <Switch>
            <Match when={page() === 'near'}>
              <NearBoard deck={props.deck} ui={props.ui} station={station()} ashore={ashore} plot={plot} />
            </Match>
            <Match when={page() === 'way' && stop()}>
              {stop => <div class="uc-scroll uc-own-page"><WayServices deck={props.deck} ui={props.ui} stop={stop()} /></div>}
            </Match>
            <Match when={page() === 'company'}><CompanyPage {...desk} /></Match>
            <Match when={page() === 'lines'}><LinesPage {...desk} /></Match>
            <Match when={page() === 'bases'}><BasesPage {...desk} /></Match>
            <Match when={page() === 'powers'}><PowersPage {...desk} /></Match>
            <Match when={page() === 'helm'}><HelmPage {...desk} where={where()} /></Match>
            <Match when={page() === 'tactical'}><TacticalPage {...desk} /></Match>
            <Match when={page() === 'ship'}><ShipPage {...desk} /></Match>
            <Match when={page() === 'bench'}><BenchPage {...desk} /></Match>
            <Match when={page() === 'hold'}><HoldPage {...desk} work={work()} /></Match>
            <Match when={page() === 'jobs'}><JobsPage {...desk} work={work()} /></Match>
            <Match when={page() === 'crew'}><CrewPage {...desk} /></Match>
            <Match when={page() === 'log'}><StoryPage {...desk} go={go} /></Match>
            <Match when={page() === 'news'}><NewsPage {...desk} /></Match>
            <Match when={page() === 'earn'}>
              <div class="uc-scroll uc-income">
                <ShuttleRuns deck={props.deck} ui={props.ui} laid={outlook.laid()} sent={(cradle) => props.ui.watch(cradle)} />
                <Show when={town()}>
                  <Show when={runsOf(game()).length}>
                    <button class="uc-go" onClick={() => ashore()}><Icon name="street" size={18} />Go ashore at {towns[town()!].name}</button>
                  </Show>
                  <PortWork town={town()!} deck={props.deck} ui={props.ui} ashore={ashore} />
                </Show>
              </div>
            </Match>
            <Match when={page() === 'belt'}>
              <BeltBoard deck={props.deck} ui={props.ui} step={town() === 'phobos-yard' ? undefined : far() ?? busyStep(game())} ashore={ashore}
                office={(site) => { ashore('claims'); props.ui.setAim(site); }} />
            </Match>
            <Match when={page() === 'ledger'}>
              <PurseBoard deck={props.deck} ui={props.ui} earn={work() ? () => open('earn') : undefined} />
            </Match>
          </Switch>
        </ShipDesk>
        </Show>
      </Show>

      <Show when={!props.ui.watching() && bridge()}>
        {(captain) => <Bridge deck={props.deck} captain={captain()} ui={props.ui} />}
      </Show>
      <Show when={!props.ui.watching() && props.ui.ashore() && town()}>
        {(here) => <Town deck={props.deck} ui={props.ui} town={here()} station={station()} />}
      </Show>
      {/* Over the town: whatever the captain was doing there is still behind it. */}
      <Show when={!props.ui.watching() && props.ui.ashore() && town() && props.ui.board() === 'settings'}>
        <Settings deck={props.deck} ui={props.ui} />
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

      <Show when={raided()}>
        <TankerRaid game={game()} answer={(move) => { act(move); props.deck.tell(last()); }} later={() => setPutOff(raidAsked(game())?.raid?.id ?? '')} />
      </Show>

      <Show when={props.ui.restarting()}>
        <RestartCard deck={props.deck} ui={props.ui} />
      </Show>

      <Show when={dry()}>
        <AskCard label="Not enough fuel" topic="Fuel" title={dry()?.gentler ? 'Not enough fuel at ' + dry()!.drive + ' G' : 'That’s further than our fuel will take us'} leave={() => dryWays().at(-1)!.run()}>
          <p>{dry()?.word} We have {tonnes(fuel(), 'down')} of {tonnes(s().tankKg)} aboard.</p>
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
