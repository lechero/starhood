import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';

import { BeltLayer } from '~/engine/belt-layer';
import { keyOf } from '~/lib/world/belt';
import { OutpostDesk } from './OutpostDesk';
import { BeltDesk } from './BeltDesk';
import { IndustryLayer } from '~/engine/industry-layer';
import { industryReport, type IndustryFilter } from '~/lib/world/industry';
import { IndustryDesk, IndustryKey } from './IndustryDesk';
import { TradeChart } from '~/engine/trade-chart';
import { freightOverlay } from '~/engine/freight-overlay';
import { FleetDesk, type FleetView } from './FleetDesk';
import { sampleCourse } from '~/lib/flight/navigation';
import { AU_KM, SECONDS_PER_DAY as DAY } from '~/lib/astro/constants';
import type { Vec3 } from '~/lib/astro/kepler';
import { fuelAt } from '~/lib/flight/fuel';
import { marketsFor, terminalIndex, type Command } from '~/lib/world/trading';
import { inFormation, raidEffects } from '~/lib/world/contracts';
import type { ContractCommand } from '~/lib/world/desk';
import { LentPlace, type LentCommand } from '~/lib/world/lent-ship';
import { ownShipWaits } from '~/lib/world/aboard';
import { PLAYER_SIGNAL } from '~/lib/world/watch';
import { lentOverlay } from './living-lent';
import { TradingIntel, type IntelStart } from './TradingIntel';
import type { Schedule } from '~/lib/world/fleet';
import { terminals, type Good } from '~/lib/economy/traffic';
import { MarketSession } from './market-session';
import { TradeDesk } from './TradeDesk';
import { Glyph } from '~/components/ui/icons';
import type { Engine, EngineSnapshot, Layers } from '~/engine';
import { DEFAULT_LAYERS } from '~/engine/layers';
import { ScaleBar } from '~/components/viewer/ScaleBar';
import {
  AWAY_RATE,
  CAREER_RATES,
  DEFAULT_CAREER_RATE,
  type Career,
  addLog,
  formatDays,
  STARTER_PORT,
  newCareer,
  resumeCareer,
} from '~/lib/world/career';
import { PORTS, PORT_IDS, type PortId } from '~/lib/world/ports';
import { type PortSecurity, SecurityMap } from '~/lib/world/security';
import { livingSol } from '~/lib/world/system';
import {
  CareerStore,
  type SaveState,
  type SessionInfo,
  fetchSession,
  signInAsTestCaptain,
  signOut,
  writeGuest,
} from './career-sync';
import { LivingForces } from './living-forces';
import { LentSection } from './LentShipCard';
import { saveText, CaptainCard, PortCard, PortList, PowersCard, SolClock } from './panels';
import { PortForces, TrafficCard } from './TrafficCard';
import { JobsCard } from './JobsCard';
import { contactAhead } from './contact';
import { CHOICES, CHOICE_HINT, CHOICE_LABEL } from '~/lib/world/encounters';
import { FirstRunGuide } from './FirstRunGuide';
import { GUIDE, type GuideStep, guideOf, markStep, nextStep, observe } from '~/lib/world/guide';
import './living.css';
import './guide.css';

/** Wide enough for the belt: Pallas reaches 3.4 AU from the Sun. */
const FRAME_AU = 3.8;
const AUTOSAVE_MS = 30_000;
/** A sensor contact drops the clock to an hour a second, so the choice can be made in time. */
const CONTACT_RATE = 2;
const LAYERS: Layers = { ...DEFAULT_LAYERS, minor: true, stars: false };

const SIGN_IN_FAILED: Record<string, string> = {
  cancelled: 'Sign-in was cancelled. Your career is still here, in this browser.',
  expired: 'That sign-in took too long or was opened twice. Try again.',
  unavailable: 'Sign-in with Google is not set up on this server.',
  failed: 'Sign-in with Google did not go through. Try again in a moment.',
};

/** The control in an open panel that a step of the guide asks for. */
const IN_PANEL: Partial<Record<GuideStep, string>> = {
  buy: '.lv-quantity .lv-primary',
  fly: '.lv-castoff',
  sell: '.lv-tabs button:last-child[aria-pressed=false], .lv-quantity .lv-primary',
  jobs: '.lv-job-actions .lv-primary:not(:disabled)',
};

const bodyName = (id: string) => livingSol.bodies.find((b) => b.id === id)?.name ?? id;
const portAtBody = (bodyId: string) => PORT_IDS.find((id) => PORTS[id].bodyId === bodyId) ?? null;

/**
 * The living Sol: the explorer's view of the solar system, with its ports,
 * the powers that run them and the player's career. Sol's clock carries on
 * while nobody watches, so coming back finds it further along.
 */
export function LivingSol(props: { commissioned?: boolean }) {
  let viewport!: HTMLDivElement;
  let labels!: HTMLDivElement;
  let overlay!: HTMLCanvasElement;
  let map!: HTMLCanvasElement;
  let detail: HTMLDivElement | undefined;
  let chart: TradeChart | undefined;
  const [career, setCareer] = createSignal<Career | null>(null);
  const [chartOpen, setChartOpen] = createSignal(false);
  const [market, setMarket] = createSignal<MarketSession | null>(null);
  const [busy, setBusy] = createSignal('');
  const [message, setMessage] = createSignal('');
  const [elapsed, setElapsed] = createSignal(0);
  const [destination, setDestination] = createSignal<PortId | null>(null);
  /** Where a job asked the lent ship to go, for her card's planner. */
  const [lentTo, setLentTo] = createSignal<PortId | null>(null);
  const [index, setIndex] = createSignal(0);
  const [fleetView, setFleetView] = createSignal<FleetView>('fleet');
  const [suggestion, suggest] = createSignal<Schedule>();
  const [intel, setIntel] = createSignal<Required<IntelStart>>();
  function openIntel(options: IntelStart) {
    if (!current?.trade) return;
    const bins = marketsFor(current.trade);
    const dock =
      options.port ?? current.ships[selection].dockedAt ?? current.trade.fleet[selection].trip?.to ?? 'rheasilvia';
    const id =
      options.good && !bins[terminalIndex(dock)].some((b) => b.good === options.good)
        ? (PORT_IDS.find((p) => bins[terminalIndex(p)].some((b) => b.good === options.good)) ?? dock)
        : dock;
    setIntel({ ...options, port: id, good: options.good ?? bins[terminalIndex(id)][0].good });
  }
  const [yard, setYard] = createSignal<PortId | null>(null);
  const course = createMemo(() => {
    const world = market();
    return world && career()?.trade?.fleet[index()]?.trip ? world.ships[world.player - 1 + index()]?.course : null;
  });
  const [contact, inspect] = createSignal(0);
  const tracked = createMemo(() => {
    career();
    return market()?.ships[contact() - 1];
  });

  const [session, setSession] = createSignal<SessionInfo | null>(null);
  const [where, setWhere] = createSignal<'account' | 'browser'>('browser');
  const [save, setSave] = createSignal<SaveState>({ status: 'idle' });
  const [awayDays, setAwayDays] = createSignal(0);
  const [loadError, setLoadError] = createSignal('');
  const [startJd, setStartJd] = createSignal<number | null>(null);
  const [engine, setEngine] = createSignal<Engine | null>(null);
  const [snapshot, setSnapshot] = createSignal<EngineSnapshot | null>(null);
  const [failure, setFailure] = createSignal('');
  const [security, setSecurity] = createSignal<PortSecurity[]>([]);
  const [port, setPort] = createSignal<PortId | null>(null);
  const [panel, setPanel] = createSignal<
    'captain' | 'powers' | 'port' | 'trade' | 'fleet' | 'traffic' | 'industry' | 'jobs' | 'belt' | null
  >(typeof window !== 'undefined' && window.innerWidth < 760 ? null : 'trade');
  const [listOpen, setListOpen] = createSignal<boolean | null>(null);
  const [commodity, filter] = createSignal<IndustryFilter>('All');
  const [facility, highlight] = createSignal<PortId | null>(null);
  const [expanded, expand] = createSignal(false);
  const [rock, selectRock] = createSignal(2);
  const [beltMessage, setBeltMessage] = createSignal('');
  const [siteKey, setSiteKey] = createSignal<string | null>(null);
  const hauling = () => career()?.trade?.fleet[index()]?.shuttle;
  const site = createMemo(() => {
    const key = panel() === 'trade' ? hauling()?.site : siteKey();
    return career()?.trade?.belt?.outposts?.find((s) => keyOf(s) === key);
  });
  const prospecting = () => panel() === 'belt' || (panel() === 'trade' && (miner() || !!hauling()));
  const survey = new BeltLayer(selectRock, manageSite);
  const miner = () =>
    !!career()?.trade?.belt?.run?.shipId && career()?.trade?.belt?.run?.shipId === career()?.ships[index()].id;
  createEffect(
    () => {
      const c = career(),
        world = market();
      if (!prospecting() || !c?.trade || !world) return null;
      return {
        id: c.id,
        epoch: c.trade.epoch,
        belt: c.trade.belt,
        course: world.beltCourse,
        choice: rock(),
        site: site(),
      };
    },
    (view) => {
      const firstSite = view?.site && !survey.view?.site;
      survey.view = view;
      if (firstSite) requestAnimationFrame(() => frameBelt(!map.hidden));
    },
  );
  function frameBelt(flat: boolean) {
    const run = current?.trade?.belt?.run;
    if (!survey.view?.site && (run?.phase === 'haul' || run?.phase === 'sale')) {
      if (flat) chart?.reset();
      else engine()?.resetView();
    } else if (flat) chart?.survey();
    else engine()?.setFocus('vesta', 3600000 / AU_KM);
  }
  function closeBelt() {
    setPanel(null);
    if (chartOpen()) chart?.reset();
    else engine()?.resetView();
  }
  function manageSite(key: string | null) {
    setListOpen(null);
    inspect(0);
    setSiteKey(key);
    setPanel('belt');
    setBeltMessage('');
    detail?.scrollTo(0, 0);
    requestAnimationFrame(() => frameBelt(!map.hidden));
  }
  function followShuttle(i: number) {
    if (!simulation) return;
    chooseShip(i);
    setPanel(null);
    setChartOpen(true);
    requestAnimationFrame(() => chart?.reset());
  }
  function openBelt() {
    setSiteKey(current?.trade?.fleet[selection]?.shuttle?.site ?? null);
    setListOpen(null);
    inspect(0);
    setPanel('belt');
    setChartOpen(true);
    detail?.scrollTo(0, 0);
    requestAnimationFrame(() => frameBelt(true));
  }
  const industrial = () => panel() === 'industry';
  const network = createMemo(() => {
    const save = industrial() ? career()?.trade : null;
    return save ? industryReport(save) : null;
  });
  const layer = createMemo(() => {
    const report = network();
    return report ? { report, good: commodity(), port: facility() } : null;
  });
  const inspectStation = (id: PortId | null) => {
    highlight(id);
    expand(true);
    detail?.scrollTo(0, 0);
  };
  const economy = new IndustryLayer(inspectStation);
  createEffect(layer, (v) => {
    economy.view = v;
  });
  function toggleIndustry() {
    if (industrial()) {
      setPanel(null);
      return;
    }
    setListOpen(null);
    setPanel('industry');
    highlight(null);
    filter('All');
    expand(false);
    inspect(0);
    detail?.scrollTo(0, 0);
    if (chartOpen()) chart?.reset();
    else engine()?.resetView();
  }
  const [notice, setNotice] = createSignal('');
  const [squadron, setSquadron] = createSignal<string | null>(null);
  /** The last word from the contract desk, and what just happened to a job. */
  const [jobMessage, setJobMessage] = createSignal('');
  const [toast, setToast] = createSignal('');
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  const showToast = (text: string) => {
    clearTimeout(toastTimer);
    setToast(text);
    toastTimer = setTimeout(() => setToast(''), 9000);
  };
  /** The date the panels last looked at the powers' ships: once a second. */
  const [watchJd, setWatchJd] = createSignal(0);

  // Plain values the save path reads: signals lag their writes until the next microtask.
  let current: Career | null = null;
  let store: CareerStore | null = null;
  let simulation: MarketSession | undefined;
  let hiddenAt: number | null = null;
  let selection = 0;
  /** The player's ship at a date near now: its port when docked, its course in flight. */
  const shipKm = (jd: number): Vec3 | null => {
    const docked = current?.ships[selection].dockedAt;
    if (docked) return forces.watch.bodyKm(PORTS[docked].bodyId, jd);
    const active = simulation?.ships[simulation.player - 1 + selection]?.course;
    if (!active || !simulation) return null;
    const t = simulation.time + (jd - simulation.jd) * DAY;
    return sampleCourse(active, Math.min(active.arrival, Math.max(active.departure, t))).position;
  };
  // The lent ship, while a navy lends her: her course is flown once per trip, for the map and her sensors.
  const lentPlace = new LentPlace();
  const lentAt = (jd: number) => (current?.loan ? lentPlace.km(current.loan, jd, (b, t) => forces.watch.bodyKm(b, t)) : null);
  // The powers' ships, as the captain's ships see them: the one in hand, and the lent ship.
  const forces = new LivingForces((jd) => [shipKm(jd), lentAt(jd)].filter((p): p is Vec3 => p !== null));
  const securityMap = new SecurityMap(livingSol, forces.schedule);

  const update = (next: Career) => {
    // The save shows some steps of the guide done: cargo aboard, a ship away, a job signed.
    const guide = observe(guideOf(next), next);
    if (guide !== next.guide) next = { ...next, guide };
    if (
      next.id !== current?.id ||
      next.trade?.belt?.outposts?.map(keyOf).join() !== current?.trade?.belt?.outposts?.map(keyOf).join()
    ) {
      survey.updateSites(next.id, next.trade?.epoch ?? next.clock.jd, next.trade?.belt?.outposts ?? []);
    }
    current = next;
    // The war's fronts follow what the captain did in it: line them up before anything reads them.
    forces.syncWar(next.contracts?.war?.deeds);
    setCareer(next);
    // The raids follow what the captain did; the escorted ship flies beside theirs.
    forces.sync(raidEffects(next.contracts, next.relations));
    forces.escorted = inFormation(next.contracts);
  };
  const nowJd = () => simulation?.jd ?? current?.clock.jd ?? 0;
  const latest = () => {
    if (!current) return null;
    const c = { ...current, clock: { ...current.clock, jd: nowJd(), atMs: hiddenAt ?? Date.now() } };
    const world = simulation;
    if (world)
      c.ships = c.ships.map((ship, i) => {
        const flight = world.ships[world.player - 1 + i]?.course;
        return flight ? { ...ship, fuelKg: fuelAt(flight, world.time) } : ship;
      });
    return c;
  };
  const begin = (next: Career) => {
    simulation?.dispose();
    setMarket(null);
    if (next.trade?.fleet[0]?.shuttle && window.innerWidth >= 760) setChartOpen(true);
    setSiteKey(null);
    setBeltMessage('');
    selectRock(2);
    setElapsed(0);
    setBusy('');
    setMessage('');
    setDestination(null);
    inspect(0);
    selection = 0;
    setIntel(undefined);
    suggest(undefined);
    setIndex(0);
    setFleetView('fleet');
    setYard(null);
    update(next);
    const world = new MarketSession(
      next,
      (result) => {
        if (world !== simulation || !current) return;
        const i = selection;
        const inBelt = !!survey.view;
        const priorSites = current.trade?.belt?.outposts?.length ?? 0;
        const lastPulse = current.trade?.belt?.pulse;
        const previous = current.trade?.fleet[i];
        const state = result.career.trade!.fleet[i];
        const launched = !previous?.trip && !!state.trip && !state.service;
        const arrived = result.arrivals.includes(state.id);
        setMarket(world);
        setElapsed(world.time);
        const clock = {
          ...result.career.clock,
          atMs: Date.now(),
          rateIndex: arrived || (result.beltNotice && inBelt) ? DEFAULT_CAREER_RATE : current.clock.rateIndex,
        };
        // The page owns the guide, as it owns the clock's rate: the exchange's copy is the one it opened with.
        update({ ...result.career, clock, guide: current.guide });
        if (result.purchased) {
          chooseShip(result.career.ships.length - 1);
          setFleetView('fleet');
          setPanel('fleet');
          detail?.scrollTo(0, 0);
        }
        if (result.handled === 'assign' && state.service) {
          setFleetView('fleet');
          world.selected = world.player + i;
          setChartOpen(true);
          requestAnimationFrame(() => frameTrip(world));
          detail?.scrollTo(0, 0);
        }
        if (result.handled === 'outpost') {
          if (inBelt) detail?.scrollTo(0, 0);
          const sites = result.career.trade?.belt?.outposts ?? [];
          if (sites.length !== priorSites) manageSite(sites.length ? keyOf(sites.at(-1)!) : null);
          setBeltMessage(result.message);
        }
        if (result.beltNotice || result.handled === 'belt') {
          const note = result.handled === 'belt' ? result.message : result.beltNotice!;
          setBeltMessage(result.career.trade?.belt?.pulse !== lastPulse ? '' : note);
          if (!inBelt && result.beltNotice) showToast(note);
          if (inBelt && (result.beltNotice || result.beltCourse !== undefined || !result.career.trade?.belt?.run)) {
            detail?.scrollTo(0, 0);
            requestAnimationFrame(() => frameBelt(!map.hidden));
          }
        }
        if (result.handled === 'contract' || result.handled === 'lent') setJobMessage(result.message);
        else if ((result.handled && result.handled !== 'belt' && result.handled !== 'outpost') || arrived)
          setMessage(result.message);
        if (result.handled) setBusy('');
        if (result.notes.length) showToast(result.notes[result.notes.length - 1]);
        if ((launched || arrived) && !inBelt) {
          detail?.scrollTo(0, 0);
          world.selected = world.player + i;
          inspect(0);
          setDestination(null);
          setChartOpen(true);
          if (launched) requestAnimationFrame(() => frameTrip(world));
          if (arrived || window.innerWidth < 760) setPanel('trade');
        }
        if (result.save) void store?.save();
      },
      (error) => {
        setBusy('');
        setLoadError(error);
        setNotice(error);
      },
    );
    simulation = world;
  };
  let handingOver = false;
  async function switchBridge(to: '/admiral?career=1' | '/living?captain=1') {
    if (!store || handingOver || busy() || store.isStopped) return;
    handingOver = true;
    try {
      await store.save();
      if (!store.canLeave) return;
      // The completed save includes this order. A second pagehide write
      // would race the destination page's account revision.
      store = null;
      window.location.assign(to);
    } finally {
      handingOver = false;
    }
  }
  const submit = (command: Command | ContractCommand | LentCommand) => {
    if (handingOver || !simulation || store?.isStopped || loadError() || busy()) return;
    setMessage('');
    setJobMessage('');
    setBusy(
      command.kind === 'fly' ||
        (command.kind === 'lent' && command.action === 'fly') ||
        (command.kind === 'outpost' && command.action === 'assign') ||
        command.kind === 'assign' ||
        (command.kind === 'belt' && (command.action === 'approach' || command.action === 'haul'))
        ? 'Solving orbital transfer…'
        : command.kind === 'contract'
          ? command.action === 'hunt'
            ? 'Hunting…'
            : ['buy', 'sell', 'refit', 'stop'].includes(command.action)
              ? 'At the yard…'
              : 'At the contracts office…'
          : command.kind === 'lent'
            ? 'At the berth…'
            : 'Checking order…',
    );
    simulation.order(command);
  };
  const refreshSecurity = () => {
    if (!current) return;
    const jd = nowJd();
    setSecurity(securityMap.at(jd, current.relations));
    forces.promote(jd);
    setWatchJd(jd);
  };
  const byPort = createMemo(() => new Map(security().map((s) => [s.port, s])));
  // The ships near the lent ship, as /ship's Tactical lists them: the same picture, the same sensor rules.
  const nearLent = createMemo(() => {
    const jd = watchJd();
    if (!jd || !career()?.loan) return [];
    const position = lentAt(jd);
    return position ? forces.contactsAround(jd, { id: PLAYER_SIGNAL, position, burn: 0, pulse: null }) : [];
  });

  onSettled(() => {
    let disposed = false;
    // Google sends the player back with ?signin=<reason> when sign-in did not finish.
    const url = new URL(location.href);
    const reason = url.searchParams.get('signin');
    if (reason) {
      setNotice(SIGN_IN_FAILED[reason] ?? SIGN_IN_FAILED.failed);
      url.searchParams.delete('signin');
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    }
    void (async () => {
      const info = await fetchSession();
      if (disposed) return;
      setSession(info);
      try {
        const opened = await CareerStore.open(info, latest, setSave, Date.now());
        if (disposed) return;
        store = opened.store;
        setWhere(opened.store.where);
        const resumed = resumeCareer(opened.career, Date.now());
        const next = opened.adopted
          ? addLog(resumed.career, resumed.career.clock.jd, 'Signed in: this career now lives in your account.')
          : resumed.career;
        begin(next);
        if (props.commissioned || url.searchParams.has('captain')) {
          setPanel('captain');
          setGuideMin(true);
        }
        setAwayDays(resumed.awayDays);
        refreshSecurity();
        setStartJd(next.clock.jd);
        void store.save();
      } catch (error) {
        setLoadError(error instanceof Error ? error.message : String(error));
      }
    })();

    // A hidden tab stops drawing, and Sol must not stop with it.

    const onVisibility = () => {
      if (!current) return;
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
        void store?.save(true);
      } else if (hiddenAt) {
        const seconds = (Math.max(0, Date.now() - hiddenAt) / 1000) * AWAY_RATE;
        hiddenAt = null;
        simulation?.catchUp(seconds);
        if (seconds >= 86400) setAwayDays(seconds / 86400);
      }
    };
    const onPageHide = () => void store?.save(true);
    // Browser Back can restore a whole page from memory, including the
    // old career revision. Reopen the authoritative career on that path.
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    const autosave = setInterval(() => void store?.save(), AUTOSAVE_MS);
    const tick = setInterval(refreshSecurity, 1000);
    let frame = 0,
      previous = performance.now(),
      report = 0;
    const animate = (now: number) => {
      if (current && simulation && hiddenAt === null && !store?.isStopped && !loadError()) {
        simulation.advance(Math.min(0.15, (now - previous) / 1000) * CAREER_RATES[current.clock.rateIndex]);
        if (now - report > 90) {
          setElapsed(simulation.time);
          report = now;
        }
        if (chartOpen()) chart?.draw(now);
      }
      previous = now;
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      simulation?.dispose();
      clearInterval(autosave);
      clearInterval(tick);
      clearTimeout(toastTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
      void store?.save(true);
      forces.dispose();
    };
  });

  // The engine starts once the career has said what date Sol has reached.
  createEffect(
    () => startJd(),
    (jd) => {
      if (jd === null) return;
      let disposed = false;
      let instance: Engine | undefined;
      const canvas = document.createElement('canvas');
      canvas.className = 'sh-canvas';
      viewport.insertBefore(canvas, labels);
      const forcesCanvas = document.createElement('canvas');
      forcesCanvas.className = 'lv-forces';
      forcesCanvas.setAttribute('aria-hidden', 'true');
      viewport.insertBefore(forcesCanvas, labels);
      const lentCanvas = document.createElement('canvas');
      lentCanvas.className = 'lv-forces';
      lentCanvas.setAttribute('aria-hidden', 'true');
      viewport.insertBefore(lentCanvas, labels);
      let removeOverlay: (() => void) | undefined;
      let removeLent: (() => void) | undefined;
      import('~/engine')
        .then(({ createEngine }) => {
          if (disposed) return;
          instance = createEngine({
            viewport,
            canvas,
            labels,
            system: livingSol,
            frameAu: FRAME_AU,
            jd,
            playing: false,
            rate: CAREER_RATES[current?.clock.rateIndex ?? 0],
            distance: 'linear',
            size: 'enlarged',
            layers: { ...LAYERS },
            onSnapshot(next) {
              setSnapshot(next);
            },
            onSystems() {},
            onPick: pickBody,
            onPickStar() {},
          });
          const patrols = forces.overlay(forcesCanvas, selectSquadron);
          removeOverlay = instance.addOverlay({
            pick: (x, y) => !survey.view && !economy.view && !!patrols.pick?.(x, y),
            draw: (w, h, project, visible, jd) =>
              patrols.draw(w, h, project, visible && !survey.view && !economy.view, jd),
          });
          const lent = lentOverlay(
            lentCanvas,
            () => current?.loan,
            (body, at) => forces.watch.bodyKm(body, at),
            () => setPanel('captain'),
            lentPlace,
          );
          removeLent = instance.addOverlay({
            pick: (x, y) => !survey.view && !economy.view && !!lent.pick?.(x, y),
            draw: (w, h, project, visible, at) => lent.draw(w, h, project, visible && !survey.view && !economy.view, at),
          });
          setEngine(instance);
          requestAnimationFrame(() => requestAnimationFrame(() => (canvas.dataset.live = '')));
        })
        .catch((error: unknown) => {
          console.error(error);
          setFailure('This view needs WebGL, which is not available in this browser.');
        });
      return () => {
        disposed = true;
        removeOverlay?.();
        removeLent?.();
        instance?.dispose();
        canvas.remove();
        forcesCanvas.remove();
        lentCanvas.remove();
        setEngine(null);
      };
    },
  );

  function frameTrip(world: MarketSession) {
    const ship = world.ships[world.selected - 1];
    if (ship?.course && (ship.from >= 2 || ship.to >= 2)) chart?.reset();
    else chart?.focus();
  }

  function chooseShip(i: number) {
    if (!simulation) return;
    simulation.selected = simulation.player + i;
    selection = i;
    setIndex(i);
    setDestination(null);
    setMessage('');
    setYard(null);
    inspect(0);
    chart?.center();
  }
  function showFleet(view: FleetView = 'fleet', at: PortId | null = null, proposal?: Schedule) {
    suggest(proposal);
    closePanels();
    setPanel('fleet');
    setYard(at);
    setFleetView(view);
    setMessage('');
    detail?.scrollTo(0, 0);
  }
  function track(id: number) {
    if (!simulation) return;
    simulation.selected = id;
    if (id >= simulation.player) {
      chooseShip(id - simulation.player);
      if (current?.trade?.fleet[selection].shuttle) return openBelt();
      setPanel('trade');
    } else {
      inspect(id);
      chart?.center();
      if (window.innerWidth < 760) setPanel(null);
    }
  }
  createEffect(
    () => market(),
    (world) => {
      if (!world) return;
      const instance = new TradeChart(map, world, track, economy, survey);
      chart = instance;
      if (survey.view?.site) instance.survey();
      else if (world.ships[world.player - 1].course) frameTrip(world);
      return () => {
        instance.dispose();
        chart = undefined;
      };
    },
  );
  createEffect(
    () => [engine(), market(), chartOpen()] as const,
    ([view, world, flat]) => {
      if (!view || !world || flat) return;
      view.setTraffic({
        ...freightOverlay(overlay, world, track, world.player, economy, survey),
        advance: () => world.jd,
      });
      return () => view.setTraffic(null);
    },
  );
  const closePanels = () => {
    if (window.innerWidth < 760) {
      setPanel(null);
      setListOpen(null);
    }
  };
  const selectPort = (id: PortId) => {
    closePanels();
    markGuide('ports');
    setPort(id);
    setChartOpen(false);
    setPanel('port');
    engine()?.setFocus(PORTS[id].bodyId);
  };
  function pickBody(id: string) {
    const at = portAtBody(id);
    if (prospecting()) return;
    if (industrial()) {
      if (at) inspectStation(at);
      return;
    }
    if (at) return selectPort(at);
    setPort(null);
    engine()?.setFocus(id);
  }
  function selectSquadron(id: string | null) {
    forces.selected = id;
    setSquadron(id);
    if (id) {
      closePanels();
      setPanel('traffic');
      forces.promote(nowJd());
    }
  }
  const togglePanel = (next: 'captain' | 'powers' | 'trade' | 'traffic' | 'jobs') => {
    if (next === 'trade' && miner()) return openBelt();
    const open = panel() !== next;
    closePanels();
    setPanel(open ? next : null);
    if (open && next === 'powers') markGuide('powers');
  };
  const openPanel = (next: 'powers' | 'trade' | 'jobs') => {
    if (panel() !== next) togglePanel(next);
    detail?.scrollTo(0, 0);
  };
  const setRate = (index: number) => {
    if (!current) return;
    const changed = index !== current.clock.rateIndex;
    update({ ...current, clock: { ...current.clock, rateIndex: index } });
    if (changed) markGuide('clock');
    void store?.save();
  };

  // ── Trouble on the way in: choose before the odds roll ──────────────
  const trouble = createMemo(() => {
    const c = career();
    return c ? contactAhead(c, watchJd(), forces, (id) => byPort().get(id)?.level) : null;
  });
  /** The trip whose contact already slowed the clock: once a trip, so the captain can hurry it on again. */
  let slowedFor: number | null = null;
  createEffect(trouble, (x) => {
    if (!x || slowedFor === x.trip || !current) return;
    slowedFor = x.trip;
    if (current.clock.rateIndex > CONTACT_RATE) setRate(CONTACT_RATE);
  });

  // ── The captain's guide ──────────────────────────────────────────────
  const [guideMin, setGuideMin] = createSignal(false);
  const guide = () => (career() ? guideOf(career()!) : null);
  /** The guide on screen: not put away, and not over the economy or the belt, which bring their own keys. */
  const guideShown = () => !!guide() && !guide()!.closed && !industrial() && !prospecting() && !intel();
  const guideStep = () => (guideShown() ? (nextStep(guide()!) ?? undefined) : undefined);
  const guideAt = () => {
    const step = guideStep();
    return step ? (GUIDE[step].target ?? undefined) : undefined;
  };
  const setGuide = (next: Career['guide']) => {
    if (!current || !next || next === current.guide) return;
    update({ ...current, guide: next });
    void store?.save();
  };
  function markGuide(step: GuideStep) {
    if (current) setGuide(markStep(guideOf(current), step));
  }
  const guideAction = (step: GuideStep) => {
    switch (step) {
      case 'welcome':
        return markGuide('welcome');
      case 'ports':
        return selectPort(current?.ships[selection].dockedAt ?? STARTER_PORT);
      case 'clock':
        return setRate(CAREER_RATES.indexOf(86_400));
      case 'powers':
        return openPanel(step);
      default: {
        openPanel(step === 'jobs' ? 'jobs' : 'trade');
        // The panel is open: bring the control the step needs into view.
        const control = IN_PANEL[step];
        if (control)
          requestAnimationFrame(() =>
            detail?.querySelector(control)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
          );
      }
    }
  };
  const showGuide = (closed: boolean) => {
    if (!current) return;
    setGuide({ ...guideOf(current), closed });
    setGuideMin(false);
    if (!closed && window.innerWidth < 760) setPanel(null);
  };
  const startOver = () => {
    if (!confirm('Start a new career? This one is replaced, wherever it is saved.')) return;
    const fresh = newCareer(Date.now());
    setLoadError('');
    setGuideMin(false);
    begin(fresh);
    setPanel('trade');
    setChartOpen(false);
    engine()?.setJd(fresh.clock.jd);
    setAwayDays(0);
    refreshSecurity();
    void store?.save();
  };
  const testSignIn = async () => {
    const now = latest();
    if (now) writeGuest(now);
    try {
      await signInAsTestCaptain();
      location.reload();
    } catch (error) {
      setSave({ status: 'error', message: error instanceof Error ? error.message : String(error) });
    }
  };
  const leaveAccount = async () => {
    await store?.save();
    await signOut();
    location.reload();
  };

  return (
    <main
      class={[
        'sh-viewer lv-viewer absolute inset-0 overflow-hidden',
        { 'ind-active': industrial(), 'belt-active': prospecting() },
      ]}
      data-guide-at={guideAt()}
      data-guide-step={guideStep()}
    >
      <div
        ref={(el) => (viewport = el)}
        tabindex="0"
        role="application"
        aria-label="3D view of the living Sol and its ports. Drag to rotate, scroll to zoom."
        class="lv-scene absolute inset-0 cursor-grab touch-none outline-none active:cursor-grabbing"
        onPointerDown={() => {
          if (!industrial() && !prospecting()) closePanels();
        }}
      >
        <div ref={(el) => (labels = el)} class="pointer-events-none absolute inset-0 overflow-hidden" />
      </div>

      <canvas class="lv-freight" hidden={chartOpen()} ref={(el) => (overlay = el)} aria-hidden="true" />
      <canvas
        class="lv-chart"
        hidden={!chartOpen()}
        ref={(el) => (map = el)}
        aria-label="Orbital freight chart. Select a vessel, drag to pan, scroll or pinch to zoom."
      />
      <Show when={!engine() && !chartOpen()}>
        <div class="pointer-events-none absolute inset-0 grid place-items-center">
          <p class="tabular text-xs tracking-widest text-subtle uppercase">
            {failure() || loadError() || (career() ? 'Loading Sol…' : 'Finding your career…')}
          </p>
        </div>
      </Show>

      <Show when={career()}>
        {(c) => (
          <div class="sh-hud">
            <Show when={notice()}>
              <div class="lv-away panel" role="alert">
                <Glyph name="info" size={16} />
                <span>{notice()}</span>
                <button type="button" class="sh-icon" aria-label="Dismiss" onClick={() => setNotice('')}>
                  <Glyph name="close" size={15} />
                </button>
              </div>
            </Show>
            <Show when={!notice() && trouble()}>
              {(x) => (
                <div class="lv-contact panel" role="alert">
                  <p class="lv-kicker">
                    <Glyph name="radar" size={14} /> Sensor contact
                  </p>
                  <p>{x().text}</p>
                  <div class="lv-choice" role="radiogroup" aria-label="If trouble comes">
                    <For each={CHOICES}>
                      {(id) => (
                        <button
                          type="button"
                          role="radio"
                          aria-checked={(career()?.choice ?? 'fight') === id ? 'true' : 'false'}
                          disabled={!!busy()}
                          onClick={() => submit({ kind: 'contract', action: 'choose', id })}
                        >
                          {CHOICE_LABEL[id]}
                        </button>
                      )}
                    </For>
                  </div>
                  <p class="lv-note">{CHOICE_HINT[career()?.choice ?? 'fight']}</p>
                </div>
              )}
            </Show>
            <Show when={!notice() && !trouble() && toast()}>
              <div class="lv-away panel" role="status">
                <Glyph name="jobs" size={16} />
                <span>{toast()}</span>
                <button type="button" class="sh-icon" aria-label="Dismiss" onClick={() => setToast('')}>
                  <Glyph name="close" size={15} />
                </button>
              </div>
            </Show>
            <Show when={!notice() && !trouble() && !toast() && awayDays() >= 1 / 24}>
              <div class="lv-away panel" role="status">
                <Glyph name="calendar" size={16} />
                <span>
                  While you were away, <strong>{formatDays(awayDays())}</strong> went by in Sol.
                </span>
                <button type="button" class="sh-icon" aria-label="Dismiss" onClick={() => setAwayDays(0)}>
                  <Glyph name="close" size={15} />
                </button>
              </div>
            </Show>

            <Show when={guideShown() && !props.commissioned}>
              <FirstRunGuide
                guide={guide()!}
                minimized={guideMin()}
                saveNote={
                  where() === 'account'
                    ? 'It is saved to your account.'
                    : session()?.google
                      ? 'It is saved in this browser; sign in from the Captain card to keep it on every device.'
                      : 'It is saved in this browser.'
                }
                onMinimize={(min) => {
                  // On a phone an open panel folds the guide; asking for it back closes the panel.
                  if (window.innerWidth < 760 && panel()) {
                    setPanel(null);
                    setGuideMin(false);
                  } else setGuideMin(min);
                }}
                targetOpen={!!guideAt() && panel() === guideAt()}
                onAction={guideAction}
                onClose={() => showGuide(true)}
              />
            </Show>

            <Show when={layer()}>
              {(v) => (
                <IndustryKey
                  view={v()}
                  filter={(g) => {
                    filter(g);
                    highlight(null);
                    detail?.scrollTo(0, 0);
                  }}
                />
              )}
            </Show>
            <aside class={['sh-list', { 'is-open': listOpen() === true, 'is-closed': listOpen() === false }]}>
              <PortList
                security={security()}
                selected={port()}
                docked={c().ships[index()].dockedAt}
                onSelect={selectPort}
                onCollapse={() => setListOpen(false)}
              />
            </aside>
            <button
              type="button"
              class="sh-list-open sh-tool panel"
              aria-label="Show ports"
              onClick={() => {
                closePanels();
                if (window.innerWidth <= 1050) setPanel(null);
                setListOpen(true);
              }}
            >
              <Glyph name="panel" /> <span class="hidden sm:inline">Ports</span>
            </button>

            <div class="sh-tools">
              <button
                type="button"
                class="sh-tool panel"
                aria-pressed={panel() === 'fleet' ? 'true' : 'false'}
                onClick={() => (panel() === 'fleet' ? setPanel(null) : showFleet())}
              >
                <Glyph name="layers" size={16} /> Fleet
              </button>
              <button
                type="button"
                class="sh-tool panel"
                aria-pressed={panel() === 'trade' ? 'true' : 'false'}
                data-guide-mark="trade"
                onClick={() => togglePanel('trade')}
              >
                <Glyph name="route" size={16} /> Trade
              </button>
              <button
                type="button"
                class="sh-tool panel"
                aria-pressed={panel() === 'jobs' ? 'true' : 'false'}
                data-guide-mark="jobs"
                onClick={() => togglePanel('jobs')}
              >
                <Glyph name="jobs" size={16} /> Jobs
              </button>
              <button
                type="button"
                class="sh-tool panel"
                aria-pressed={panel() === 'captain' ? 'true' : 'false'}
                onClick={() => togglePanel('captain')}
              >
                <Glyph name="rocket" size={16} /> Captain
              </button>
              <button
                type="button"
                class="sh-tool panel"
                aria-pressed={panel() === 'powers' ? 'true' : 'false'}
                data-guide-mark="powers"
                onClick={() => togglePanel('powers')}
              >
                <Glyph name="shield" size={16} /> Powers
              </button>
              <button
                type="button"
                class="sh-tool panel"
                aria-pressed={panel() === 'traffic' ? 'true' : 'false'}
                onClick={() => togglePanel('traffic')}
              >
                <Glyph name="radar" size={16} /> Traffic
              </button>
            </div>

            <div class="sh-detail" ref={(el) => (detail = el)}>
              <Show when={layer()}>
                {(v) => (
                  <IndustryDesk
                    intel={() =>
                      openIntel({
                        tab: 'Markets',
                        port: v().port ?? undefined,
                        good: v().good === 'All' ? undefined : (v().good as Good),
                      })
                    }
                    view={v()}
                    tick={c().trade!.production}
                    time={elapsed()}
                    docked={c().ships[index()].dockedAt}
                    filter={(g) => {
                      filter(g);
                      highlight(null);
                      expand(false);
                      detail?.scrollTo(0, 0);
                    }}
                    select={inspectStation}
                    expanded={expanded()}
                    expand={() => {
                      expand(!expanded());
                      detail?.scrollTo(0, 0);
                    }}
                    onClose={() => setPanel(null)}
                    onTrade={(id) => {
                      setDestination(id);
                      setPanel('trade');
                    }}
                    onYard={(id) => showFleet('yard', id)}
                    onTrack={(id) => {
                      setPanel(null);
                      if (simulation && current?.trade?.fleet[id - simulation.player]?.shuttle)
                        return followShuttle(id - simulation.player);
                      track(id);
                      setChartOpen(true);
                      chart?.focus();
                    }}
                  />
                )}
              </Show>
              <Show when={prospecting()}>
                <Show
                  when={market() && c().trade}
                  fallback={<section class="panel lv-card">Opening survey array…</section>}
                >
                  <Show
                    when={site()}
                    fallback={
                      <BeltDesk
                        manage={manageSite}
                        career={c()}
                        course={c().trade?.belt?.run?.flight ? market()!.beltCourse : null}
                        selected={rock()}
                        choose={selectRock}
                        time={elapsed()}
                        rate={setRate}
                        busy={
                          save().status === 'conflict'
                            ? 'Newer save found. Reload before mining.'
                            : loadError() || busy()
                        }
                        message={beltMessage()}
                        submit={submit}
                        close={closeBelt}
                        shipyard={() => showFleet('yard')}
                        intel={(id) => openIntel({ tab: 'Markets', port: id, good: 'Ore' })}
                        inspect={(id) => {
                          toggleIndustry();
                          filter('Ore');
                          inspectStation(id);
                        }}
                      />
                    }
                  >
                    {(mine) => (
                      <OutpostDesk
                        site={mine()}
                        career={c()}
                        time={elapsed()}
                        rate={setRate}
                        busy={
                          save().status === 'conflict'
                            ? 'Newer save found. Reload before mining.'
                            : loadError() || busy()
                        }
                        message={beltMessage()}
                        submit={submit}
                        close={closeBelt}
                        track={followShuttle}
                        select={manageSite}
                        shipyard={() => showFleet('yard')}
                        inspect={(id) => {
                          toggleIndustry();
                          filter('Ore');
                          inspectStation(id);
                        }}
                      />
                    )}
                  </Show>
                </Show>
              </Show>
              <Show when={panel() === 'fleet'}>
                <Show when={market() && c().trade} fallback={<section class="panel lv-card">Opening fleet…</section>}>
                  <FleetDesk
                    suggestion={suggestion()}
                    performance={() => openIntel({ tab: 'Performance' })}
                    career={c()}
                    index={index()}
                    view={fleetView()}
                    yard={yard()}
                    time={elapsed()}
                    busy={
                      save().status === 'conflict' ? 'Newer save found. Reload before trading.' : loadError() || busy()
                    }
                    message={message()}
                    choose={chooseShip}
                    navigate={(v) => showFleet(v)}
                    pilot={() => {
                      if (miner() || hauling()) return openBelt();
                      setDestination(null);
                      setMessage('');
                      setPanel('trade');
                    }}
                    track={() => {
                      if (hauling()) return followShuttle(index());
                      if (miner()) return openBelt();
                      if (!simulation) return;
                      chooseShip(index());
                      setChartOpen(true);
                      chart?.focus();
                      if (window.innerWidth < 760) setPanel(null);
                    }}
                    close={() => setPanel(null)}
                    submit={submit}
                  />
                </Show>
              </Show>
              <Show when={panel() === 'trade' && !miner() && !hauling()}>
                <Show
                  when={market() && c().trade}
                  fallback={<section class="panel lv-card">Opening station markets…</section>}
                >
                  <TradeDesk
                    intel={(p, g) => openIntel({ tab: 'Markets', port: p, good: g })}
                    shipIndex={index()}
                    fleet={() => showFleet()}
                    career={c()}
                    course={course()}
                    time={elapsed()}
                    route={destination()}
                    setRoute={setDestination}
                    busy={
                      (index() === 0 && ownShipWaits(c())) ||
                      (save().status === 'conflict' ? 'Newer save found. Reload before trading.' : loadError() || busy())
                    }
                    message={message()}
                    order={submit}
                    close={() => setPanel(null)}
                    track={(id) => {
                      track(id);
                      setChartOpen(true);
                      if (simulation) frameTrip(simulation);
                    }}
                    fast={() => setRate(CAREER_RATES.length - 1)}
                  />
                </Show>
              </Show>
              <Show when={panel() === 'jobs'}>
                <JobsCard
                  career={c()}
                  jd={watchJd()}
                  forces={forces}
                  security={(id) => byPort().get(id)?.level}
                  busy={
                    save().status === 'conflict' ? 'Newer save found. Reload before signing.' : loadError() || busy()
                  }
                  message={jobMessage()}
                  onCommand={submit}
                  onFly={(order) =>
                    // Aboard the lent ship, she is the one that sails.
                    c().loan
                      ? submit({ kind: 'lent', action: 'fly', to: order.to, drive: order.drive, longCoast: order.longCoast })
                      : submit({ ...order, shipId: c().ships[0].id })
                  }
                  onPlot={(id) => {
                    if (c().loan) {
                      setLentTo(id);
                      return setPanel('captain');
                    }
                    setDestination(id);
                    setPanel('trade');
                  }}
                  onFocusPort={selectPort}
                  onClose={() => setPanel(null)}
                />
              </Show>
              <Show when={panel() === 'captain' && props.commissioned}>
                <section class="panel lv-card" aria-label="Commissioned bridge">
                  <header class="lv-card-head">
                    <div><p class="lv-kicker">Admiral · Living Sol</p><h2>Naval commission</h2></div>
                    <span class="lv-credits tabular">¢ {Math.floor(c().credits).toLocaleString('en-US')}</span>
                  </header>
                  <p class="lv-note" role="status">{saveText(where(), save())} · Sol time</p>
                  <Show when={c().loan} fallback={<p class="lv-note">No active loan. Visit the Captain card in Living Sol to enlist.</p>}>
                    {(loan) => <LentSection career={c()} loan={loan()} jd={watchJd()} near={nearLent()}
                      busy={save().status === 'conflict' ? 'Reload your career' : loadError() || busy()}
                      onPick={selectSquadron} onCommand={submit} plotted={lentTo()} />}
                  </Show>
                  <Show when={jobMessage()}><p role="status">{jobMessage()}</p></Show>
                  <button class="lv-button" disabled={!!busy() || save().status === 'conflict'}
                    onClick={() => void switchBridge('/living?captain=1')}>Return to Living Sol</button>
                  <a class="lv-link" href="/admiral?board=operations">Local Admiral · separate flight and clock</a>
                </section>
              </Show>
              <Show when={panel() === 'captain' && !props.commissioned}>
                <CaptainCard
                  onBridge={() => void switchBridge('/admiral?career=1')}
                  shipIndex={index()}
                  career={c()}
                  session={session()}
                  where={where()}
                  save={save()}
                  bodyName={(id) => bodyName(PORTS[id].bodyId)}
                  fuel={course() ? fuelAt(course()!, elapsed()) : c().ships[index()].fuelKg}
                  onFocusShip={() => setPanel('trade')}
                  onTestSignIn={() => void testSignIn()}
                  onSignOut={() => void leaveAccount()}
                  onStartOver={startOver}
                  guideClosed={!!guide()?.closed}
                  onGuide={() => showGuide(false)}
                  onCommand={submit}
                  message={jobMessage()}
                  busy={save().status === 'conflict' ? 'Newer save found. Reload first.' : loadError() || busy()}
                  jd={watchJd()}
                  nearLent={nearLent()}
                  onPickContact={selectSquadron}
                  lentTo={lentTo()}
                />
              </Show>
              <Show when={panel() === 'powers'}>
                <PowersCard
                  standing={c().standing}
                  relations={c().relations}
                  jd={watchJd()}
                  incidents={forces.incidents}
                  war={forces.war}
                  deeds={c().contracts?.war?.deeds}
                  onFocusPort={selectPort}
                />
              </Show>
              <Show when={panel() === 'port' && port()}>
                {(id) => (
                  <div class="lv-stack">
                    <PortCard
                      port={id()}
                      security={byPort().get(id())}
                      standing={PORTS[id()].owner ? c().standing[PORTS[id()].owner!] : 0}
                      bodyName={bodyName(PORTS[id()].bodyId)}
                      blockade={forces.incidents.blockadeAt(id(), watchJd())}
                      trade={c().trade}
                      docked={c().ships[index()].dockedAt}
                      onYard={() => showFleet('yard', id())}
                      onTrade={() => {
                        setDestination(id());
                        setPanel('trade');
                      }}
                      onClose={() => setPanel(null)}
                    />
                    <PortForces
                      forces={forces}
                      jd={watchJd()}
                      port={id()}
                      present={byPort().get(id())?.present ?? []}
                      onSelect={selectSquadron}
                    />
                  </div>
                )}
              </Show>
              <Show when={panel() === 'traffic'}>
                <TrafficCard
                  forces={forces}
                  jd={watchJd()}
                  selected={squadron()}
                  playerPort={c().ships[index()].dockedAt}
                  onSelect={selectSquadron}
                  onFocusPort={selectPort}
                  onClose={() => {
                    selectSquadron(null);
                    setPanel(null);
                  }}
                />
              </Show>
            </div>

            <Show when={intel()}>
              {(start) => (
                <TradingIntel
                  career={c()}
                  start={start()}
                  time={elapsed()}
                  index={index()}
                  speed={setRate}
                  close={() => setIntel(undefined)}
                  review={(i, schedule) => {
                    setIntel(undefined);
                    chooseShip(i);
                    showFleet(schedule ? 'route' : 'fleet', null, schedule);
                  }}
                />
              )}
            </Show>
            <div class="lv-nav panel">
              <button
                type="button"
                aria-pressed={!chartOpen() ? 'true' : 'false'}
                onClick={() => {
                  setChartOpen(false);
                  if (prospecting()) frameBelt(false);
                  if (industrial()) {
                    engine()?.resetView();
                    expand(false);
                  }
                }}
              >
                3D
              </button>
              <button
                type="button"
                aria-pressed={chartOpen() ? 'true' : 'false'}
                onClick={() => {
                  setChartOpen(true);
                  if (prospecting()) frameBelt(true);
                  if (industrial()) {
                    chart?.reset();
                    expand(false);
                  }
                }}
              >
                Chart
              </button>
              <button
                type="button"
                class={[
                  'belt-toggle',
                  { 'belt-away': (!!c().trade?.belt?.run || !!c().trade?.belt?.outposts?.length) && !prospecting() },
                ]}
                aria-pressed={prospecting() ? 'true' : 'false'}
                onClick={() => (prospecting() ? closeBelt() : openBelt())}
              >
                <Glyph name="radar" size={16} /> Belt
              </button>
              <button
                type="button"
                class="ind-toggle"
                aria-pressed={industrial() ? 'true' : 'false'}
                onClick={toggleIndustry}
              >
                <Glyph name="industry" size={16} /> Economy
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!simulation) return;
                  if (miner()) return openBelt();
                  track(simulation.player + index());
                  setChartOpen(true);
                  chart?.focus();
                }}
              >
                <Glyph name="focus" size={15} /> My ship
              </button>
            </div>
            <Show when={tracked()}>
              {(s) => (
                <button
                  type="button"
                  class="lv-contact panel"
                  onClick={() => {
                    setChartOpen(true);
                    chart?.focus();
                  }}
                >
                  {s().name} ·{' '}
                  {s().course
                    ? s().tonnes + ' t ' + s().cargo + ' → ' + terminals[s().to].name
                    : 'Docked at ' + terminals[s().from].name}
                </button>
              )}
            </Show>
            <div class="sh-camera panel">
              <button
                class="sh-icon"
                type="button"
                title="Zoom in"
                aria-label="Zoom in"
                onClick={() => (chartOpen() ? chart?.zoom(0.5) : engine()?.zoom(0.65))}
              >
                <Glyph name="plus" />
              </button>
              <button
                class="sh-icon"
                type="button"
                title="Zoom out"
                aria-label="Zoom out"
                onClick={() => (chartOpen() ? chart?.zoom(2) : engine()?.zoom(1 / 0.65))}
              >
                <Glyph name="minus" />
              </button>
              <button
                class="sh-icon"
                type="button"
                title="Reset view"
                aria-label="Reset view"
                onClick={() => {
                  setPort(null);
                  if (prospecting()) return frameBelt(chartOpen());
                  if (chartOpen()) chart?.reset();
                  else engine()?.resetView();
                }}
              >
                <Glyph name="focus" />
              </button>
            </div>
            <div class="sh-scale" hidden={chartOpen()}>
              <ScaleBar snapshot={snapshot()} logarithmic={false} />
            </div>
            <SolClock
              jd={market() ? market()!.epoch + elapsed() / 86400 : c().clock.jd}
              rateIndex={c().clock.rateIndex}
              onRateIndex={setRate}
            />
          </div>
        )}
      </Show>
    </main>
  );
}
