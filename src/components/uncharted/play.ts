import { createSignal, flush, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { stoodIn } from '~/lib/uncharted/game';
import { convoyDrive } from '~/lib/uncharted/convoys';
import { destination } from '~/lib/uncharted/destinations';
import { buyFuel, settleBill, type Bill } from '~/lib/uncharted/harbour';
import { seePrices } from '~/lib/uncharted/goods';
import { advanceStory, unread } from '~/lib/uncharted/story';
import { isStationDoor, type Door } from '~/lib/uncharted/stations';
import type { WindowChoice } from '~/lib/uncharted/job-route';
import { pipStop } from '~/lib/uncharted/belt-advice';
import { firstLoad } from '~/lib/uncharted/outposts';
import { onDock } from '~/lib/uncharted/jobs';
import { led, paySlip, type PaySlip } from '~/lib/uncharted/moments';
import { loadingSeconds, portSkip, portStop, type PortStop, type Skip } from '~/lib/uncharted/port-clock';
import type { BaseDay } from '~/lib/uncharted/company-moments';
import { visitHold } from '~/lib/uncharted/rock-site';
import { runsOf } from '~/lib/uncharted/shuttle-roster';
import type { PageId } from '~/lib/uncharted/ship-desks';
import { towns } from '~/lib/uncharted/towns';
import { createPrefs } from './prefs';
import type { JobTab } from './job-board';
import type { RingKey } from './ring-options';
import { letGo } from './focus';
import type { WayTab } from './way-tabs';
import { dronesOut } from '~/lib/uncharted/soundings';
import { placeIds, type Did, type Game, type PlaceId, type TownId } from '~/lib/uncharted/types';

/** Number keys, story orders and street buttons must all record the same visit. */
export function stepInside(game: Game, door: PlaceId) {
  return stoodIn(door === 'exchange' && game.call ? seePrices(game, game.call.town) : game, door);
}

// What the frame's own pieces share: which board is open, whether the
// captain is ashore and where, and the last thing somebody said.
/** The pages of the ship's desks, the engine room aft, and the settings, which are nobody's. */
export type BoardId = PageId | 'engine' | 'settings';

// A reload in the middle of a call ashore comes back to the same room: the
// tab remembers where the captain stood. What was bought is in the save.
const ASHORE_KEY = 'starhood:uncharted:ashore';
interface DeckView { key: string; floor: number }
/** The ring a board or a counter was opened from, aboard or in the station's own hub. */
interface Opening { ring: RingKey; ashore: boolean }
type DispatchView = 'dispatch' | 'activity';
function stood(): { ashore: boolean; place?: Door; street?: boolean; decks?: DeckView; dispatch?: DispatchView; jobView?: JobTab } {
  try {
    const kept = sessionStorage.getItem(ASHORE_KEY);
    if (kept === null) return { ashore: false };
    // Older tabs remember only the room. Keep that first and append the
    // station and lift selection only while using its deck plan.
    const [room, key, floor, desk, tab, view] = kept.split('|');
    return {
      street: !key && view === 'street',
      ashore: true, place: isStationDoor(room) ? room : placeIds.find((id) => id === room), decks: key ? { key, floor: Number(floor) } : undefined,
      jobView: room === 'jobs' && tab === 'local' ? tab : undefined,
      dispatch: desk === 'dispatch' || desk === 'activity' ? desk : undefined,
    };
  } catch {
    return { ashore: false };
  }
}

export function createUi() {
  const first = stood();
  // Only a date to compare on the next visit. Never part of flight orders or the save.
  let choice: WindowChoice | undefined;
  const [board, setBoard] = createSignal<BoardId>();
  const { prefs, keep: keepPrefs, chosen } = createPrefs();
  const [restarting, setRestarting] = createSignal(false);
  const [selected, watch] = createSignal<number>();
  // A rock near the port that the main view shows in place of the ship.
  const [site, visit] = createSignal<string>();
  // A great day at a base, for as long as it is filmed, and whether that is why we are there.
  const [day, setDay] = createSignal<BaseDay & { brought: boolean }>();
  // A rock on the prospecting desk, over everything else.
  const [prospect, setProspect] = createSignal<string>();
  // And a claim on the drill desk, in the same place.
  const [drill, setDrill] = createSignal<string>();
  // The place on the long belt that the Belt view is about, while it is open.
  const [belt, setBelt] = createSignal<string>();
  // Whether it opens close to the rocks, as it does when she comes in.
  const [beltClose, setBeltClose] = createSignal(false);
  const showBelt = (place?: string, close = false) => {
    setBeltClose(close);
    setBelt(place);
  };
  const [openSystems, setOpenSystems] = createSignal(false);
  const [posting, setPosting] = createSignal<string>();
  const [ashore, showAshore] = createSignal(first.ashore);
  const [place, showPlace] = createSignal<Door | undefined>(first.place);
  const [street, showStreet] = createSignal(!!first.street);
  const [decks, showDecks] = createSignal(first.decks);
  const [dispatch, showDispatch] = createSignal(first.dispatch);
  const [jobView, showJobView] = createSignal(first.jobView);
  const [said, setSaid] = createSignal('');
  // The captain across the table in the Lounge, by id.
  const [guest, setGuest] = createSignal<string>();
  // The page of a way station's board. Left open, it is what the place is known for.
  const [wayPage, setWayPage] = createSignal<WayTab>();
  // What Pip or the chart points at: a site, a rock, a region, a pod of goods, a part.
  const [aim, setAim] = createSignal<string>();
  // The station of the fan that is open as a ring of its own.
  const [ring, setRing] = createSignal<RingKey>();
  // Opened from a ring, a board or a counter leads back to that ring.
  const [from, setFrom] = createSignal<Opening>();
  let opened: Opening | undefined;
  // The places to fly to, asked for from the course on the table.
  let overCourse = false;
  const openedFrom = (at?: Opening) => {
    opened = at;
    setFrom(at);
  };
  // What the deck does when the captain is back: the fan that opens again, and the trip ashore that is booked.
  let home: { unfold: (ring: RingKey) => void; aboard: () => void } | undefined;
  // The tab or the section a pod of that ring stood for. Who stands at the counter reads it.
  const [part, setPart] = createSignal<string>();
  const [skip, setSkip] = createSignal<Skip>();
  // What a delivery paid, for as long as it is looked at.
  const [paid, setPaid] = createSignal<PaySlip>();
  const [shuttlePaused, pauseShuttle] = createSignal(false);
  // The shuttle page, opened from a course that is laid and not begun. The clock waits until the captain goes back to it.
  const [charting, setCharting] = createSignal(false);
  // Which board the shuttle page shows first: the one here, or the one where she is bound.
  const [bound, setBound] = createSignal(false);
  // Reads lag writes, so what is kept is told apart from what is shown.
  const now = { ...first };
  const keep = () => {
    try {
      if (!now.ashore) return sessionStorage.removeItem(ASHORE_KEY);
      // A shuttle watch temporarily closes the room. Keep Local through a
      // return or reload, but let Pip choose the freight tab on a fresh visit.
      const fields = [now.place ?? 'town', now.decks?.key, now.decks?.floor, now.dispatch,
        now.jobView === 'local' ? 'local' : undefined, now.street ? 'street' : undefined];
      sessionStorage.setItem(ASHORE_KEY, fields.join('|').replace(/\|+$/, ''));
    } catch {
      // No storage for the tab: a reload goes back aboard, and nothing is lost.
    }
  };
  // The browser's Back button steps out of a room, then out of the town. Each
  // step ashore is an entry on its trail, laid over whatever the deck keeps there.
  const want = () => (now.ashore ? (now.place ? 2 : 1) + (now.dispatch ? 1 : 0) : 0);
  const stepAt = () => (typeof history === 'undefined' ? 0 : ((history.state?.unchartedStep as number | undefined) ?? 0));
  let depth = stepAt();
  let queued = false;
  // A step back lands a moment after it is asked for. Until then nothing else walks the
  // trail: two quick taps would each walk it, and the second would walk off the page.
  let walking: { to: number; late: ReturnType<typeof setTimeout> } | undefined;
  const aboard: (() => void)[] = [];
  function landed() {
    clearTimeout(walking?.late);
    walking = undefined;
    depth = stepAt();
    if (depth !== want()) return settle();
    for (const next of aboard.splice(0)) next();
  }
  function settle() {
    queued = false;
    if (walking) return;
    const to = want();
    if (typeof history !== 'undefined') {
      for (let step = depth + 1; step <= to; step++) history.pushState({ ...history.state, unchartedStep: step }, '');
      if (to < depth) {
        walking = { to, late: setTimeout(landed, 800) };
        return history.go(to - depth);
      }
    }
    depth = to;
    if (!now.ashore) for (const next of aboard.splice(0)) next();
  }
  // Going ashore and into a room is often two calls in a row: settle once, after both.
  const later = () => {
    keep();
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      // For a new step the browser measures the whole page. On the way in that waits until the room has been drawn.
      if (want() > depth && typeof requestAnimationFrame !== 'undefined' && !document.hidden) requestAnimationFrame(() => setTimeout(settle));
      else settle();
    });
  };
  const leaveJobs = () => {
    setPosting(undefined);
    showJobView((now.jobView = undefined));
  };
  onSettled(() => {
    const pop = () => {
      const at = stepAt();
      // Our own step back landing. A dialog that closes with it lands first, on the same step.
      if (walking) return at <= walking.to ? landed() : undefined;
      // An entry that is not ours.
      if (at === depth) return;
      depth = at;
      if (at >= want()) return;
      if (now.dispatch) showDispatch((now.dispatch = undefined));
      if (at < 1 && now.ashore) return goAboard();
      if (at < 2 && now.place) return leaveRoom();
      keep();
    };
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  });
  /** The settings lie over the place they were opened in. Whoever walks on leaves them there. */
  const settingsAway = () => { setBoard((open) => (open === 'settings' ? undefined : open)); };
  const setAshore = (on: boolean) => {
    letGo();
    settingsAway();
    now.ashore = on;
    if (!on) {
      leaveJobs();
      showDispatch((now.dispatch = undefined));
      showPlace((now.place = undefined));
      showStreet((now.street = false));
      showDecks((now.decks = undefined));
    }
    later();
    showAshore(on);
  };
  const setPlace = (next?: Door) => {
    letGo();
    settingsAway();
    openedFrom();
    setOpenSystems(false);
    if (next !== 'jobs') leaveJobs();
    if (next !== 'lounge') setGuest(undefined);
    setAim(undefined);
    setPart(undefined);
    now.place = next;
    later();
    showPlace(next);
  };
  /** Back to the ship, and the trip is booked. */
  const goAboard = () => {
    setRing(undefined);
    setSaid('');
    setPlace(undefined);
    setAshore(false);
    home?.aboard();
  };
  /** One step back out of a room: to the ring it was opened from, or else to the town. */
  const leaveRoom = () => {
    const back = opened;
    setPlace(undefined);
    if (!back) return;
    if (back.ashore) return void setRing(back.ring);
    aboard.push(() => home?.unfold(back.ring));
    goAboard();
  };
  /** One step back from a board: to the ring it was opened from, or else to the deck. */
  const leaveDesk = () => {
    letGo();
    const back = opened;
    setCharting(false);
    openedFrom();
    setBoard(undefined);
    if (back) home?.unfold(back.ring);
  };
  // A move can turn a page of the story. What it did, and what it paid, is seen before the page comes up.
  const [settling, setSettling] = createSignal(false);
  let settled: ReturnType<typeof setTimeout> | undefined;
  const holdPage = (ms: number) => {
    clearTimeout(settled);
    setSettling(true);
    settled = setTimeout(() => { setSettling(false); }, ms);
  };
  return {
    board,
    prefs,
    keep: keepPrefs,
    chosen,
    restarting,
    setRestarting,
    settling,
    holdPage,
    aim,
    setAim,
    ring,
    setRing,
    from,
    /** Open a board or a counter from a ring, which is then where one step back leads. */
    through: (at: RingKey, open: () => void) => {
      const back = { ring: at, ashore: now.ashore };
      open();
      setRing(undefined);
      openedFrom(back);
    },
    overCourse: () => overCourse,
    setOverCourse: (on: boolean) => { overCourse = on; },
    returns: (ways: NonNullable<typeof home>) => { home = ways; },
    goAboard,
    leaveRoom,
    leaveDesk,
    part,
    setPart,
    skip,
    setSkip,
    paid,
    setPaid,
    shuttlePaused,
    pauseShuttle,
    charting,
    setCharting,
    bound,
    setBound,
    selected,
    watching: () => selected() !== undefined,
    watch,
    site,
    visit,
    day,
    setDay,
    prospect,
    setProspect,
    drill,
    setDrill,
    belt,
    beltClose,
    showBelt,
    posting,
    setPosting,
    jobView,
    setJobView: (view?: JobTab) => {
      showJobView((now.jobView = view));
      keep();
    },
    routeChoice: () => choice,
    rememberWindow: (next?: WindowChoice) => { choice = next; },
    setBoard: (next?: BoardId) => {
      letGo();
      if (next !== 'earn') setCharting(false);
      if (!now.ashore) openedFrom();
      setBoard(next);
    },
    /** From one page of the desks to another. The way back stays what it was. */
    turnPage: (next: BoardId) => {
      if (next !== 'earn') setCharting(false);
      setBoard(next);
    },
    /** Close this board and no other. */
    leaveBoard: (which: BoardId) => { setBoard((now) => (now === which ? undefined : now)); },
    toggle: (next: BoardId) => {
      setCharting(false);
      // Ashore a board lies over the room, and the way back out of the room stays what it was.
      if (!now.ashore) openedFrom();
      setBoard((now) => (now === next ? undefined : next));
    },
    ashore,
    setAshore,
    /** Back aboard, then the next thing. A sheet opened before the browser's trail has caught up would be walked away again. */
    boardThen: (next: () => void) => {
      aboard.push(next);
      setAshore(false);
    },
    dispatch,
    setDispatch: (tab?: DispatchView) => {
      now.dispatch = tab;
      showDispatch(tab);
      later();
    },
    place,
    setPlace,
    openSystems,
    setOpenSystems,
    street,
    showStreet: () => {
      showDecks((now.decks = undefined));
      showStreet((now.street = true));
      keep();
    },
    decks,
    setDecks: (next?: DeckView) => {
      showStreet((now.street = false));
      showDecks((now.decks = next));
      keep();
    },
    said,
    setSaid,
    guest,
    setGuest,
    wayPage,
    setWayPage,
  };
}
export type Ui = ReturnType<typeof createUi>;

/** The game as the deck last read it, and the one way to change it. */
export function usePlay(deck: () => DeckFrame, ui: () => Ui) {
  const game = () => deck().played() as Game;
  /** Make a move. What was said of it is kept for the room to show. True when it was made. */
  let lastSaid = '';
  function act(move: (game: Game) => Did, quiet = false) {
    let said: string | undefined;
    let made = false;
    deck().play((state) => {
      const d = move(state as Game);
      if ('no' in d) {
        said = d.no;
        return state;
      }
      said = d.say;
      made = true;
      // A move can be the very thing the story waited for.
      const next = advanceStory(d.game);
      const slip = led(next) && deck().onShip() ? paySlip(state as Game, next) : undefined;
      if (slip) ui().setPaid(slip);
      if (unread(next) && !unread(state as Game)) ui().holdPage(next.purse > (state as Game).purse ? 2000 : 900);
      return next;
    });
    lastSaid = said ?? '';
    if (!quiet || !made) ui().setSaid(lastSaid);
    return made;
  }
  /** Work on a rock. Once it is begun the main view goes there, and the captain sees it done. */
  function workOn(id: string, move: (game: Game) => Did) {
    const made = act(move);
    if (made && !visitHold(deck().session().extra as Game, id)) {
      ui().setBoard(undefined);
      ui().visit(id);
    }
    return made;
  }
  /** Change the game with no word about it. */
  const change = (move: (game: Game) => Game) => deck().play((state) => advanceStory(move(state as Game)));
  const now = () => deck().status().state.elapsed;
  const fuel = () => deck().status().liveFuel;
  function skipAhead(seconds: number, stop: PortStop | undefined = portStop(game()), site = ui().site(), take?: number) {
    const jump = portSkip(now(), seconds, stop);
    if (!jump || deck().preview()) return false;
    deck().pause(true);
    if (runsOf(game()).length) ui().pauseShuttle(true);
    // Whatever somebody said is hours old by then.
    ui().setSaid('');
    // On a rock there is work to watch, and a little more time to watch it. A page of the story waits until what it made has been seen.
    // A tug that comes down, loads and goes up again is the longest thing to see.
    const watched = take ? { ...jump, speed: (jump.until - jump.from) / take } : site ? { ...jump, speed: jump.speed * (firstLoad(game())?.site === site ? 0.25 : 0.7) } : undefined;
    if (watched) ui().holdPage((1000 * (jump.until - jump.from)) / watched.speed + 3800);
    // Loading is filmed too, with the arm at work, while the main view is on her.
    const filmed = !site && deck().onShip() ? loadingSeconds(game(), jump) : 0;
    ui().setSkip(watched ?? (filmed ? { ...jump, speed: (jump.until - jump.from) / filmed, scene: 'cargo' } : jump));
    return true;
  }
  /** With the last of it signed for, a captain whom Pip leads sees it come aboard at once. Later on there may be other things to do meanwhile. */
  function watchLoad() {
    flush();
    const g = game(), stop = portStop(g);
    if (!stop || !led(g) || !deck().onShip() || onDock(g).length || !loadingSeconds(g, { from: now(), until: stop.until, speed: 1 })) return;
    skipAhead(stop.until - now(), stop);
  }
  /** Let time pass from any board: at a berth the clock plays it and stops at the next event, elsewhere it is a plain wait. */
  function passTime(seconds: number) {
    if (game().inPort) skipAhead(seconds);
    else deck().wait(seconds);
  }
  /** Pip’s Skip ahead: to the next thing we can do something about. */
  function skipOn() {
    const stop = pipStop(game());
    return !!stop && skipAhead(stop.until - now(), stop);
  }
  /** The same with the main view on a rock: what comes next is worth seeing there. */
  function watchOn(rock: string) {
    const stop = pipStop(game());
    if (!stop) return false;
    ui().setBoard(undefined);
    ui().visit(rock);
    return skipAhead(stop.until - now(), stop, rock);
  }
  /** The hours the drones listen, on the prospecting desk: long enough to see them come down and strike. */
  function listen() {
    const out = dronesOut(game());
    if (!out) return false;
    ui().setBoard(undefined);
    ui().setProspect(out.rock);
    return skipAhead(out.until - now(), portStop(game()), undefined, 8 * Math.min(1, 0.35 + (out.until - now()) / (out.until - out.since)));
  }
  /** What the last move said, at once: the signal it is kept in is read a beat later. */
  const last = () => lastSaid;
  /** Book the payment and the actual tank reading in the same save, whether
   * the hose comes from the harbour office or through another ship. */
  const takeFuel = (town: TownId, kg: number) => pour(kg, (g, taken) => buyFuel(g, town, taken));
  /** The same wherever there is a hose: `sell` books so many kilograms. */
  function pour(kg: number, sell: (g: Game, kg: number) => Did) {
    const before = fuel();
    let delivery: { kg: number; cost: number } | undefined;
    act((g) => {
      const offered = sell(g, kg);
      if ('no' in offered) return offered;
      const taken = deck().bunker(kg);
      if (!taken) return { no: 'The fuel line is closed.' };
      const paid = taken === kg ? offered : sell(g, taken);
      if ('no' in paid) return paid;
      delivery = { kg: taken, cost: g.purse - paid.game.purse };
      return { ...paid, game: { ...paid.game, fuel: Math.round(before + taken) } };
    });
    return delivery;
  }
  /** Everything on the bill for a crossing in one go, with the fuel the hose really brought. */
  function settleUp(bill: Bill) {
    const before = fuel();
    return act((g) => {
      const whole = settleBill(g, bill);
      if ('no' in whole || !bill.kg) return whole;
      const taken = deck().bunker(bill.kg);
      if (!taken) return { no: 'The fuel line is closed.' };
      const paid = taken === bill.kg ? whole : settleBill(g, bill, taken);
      return 'no' in paid ? paid : { ...paid, game: { ...paid.game, fuel: Math.round(before + taken) } };
    });
  }
  /** Lay the course to a port, at her convoy's pace where she sails with one, or at the setting named. */
  function plot(to: TownId, drive?: number) {
    ui().setBoard(undefined);
    const convoy = game().convoy;
    deck().course(towns[to].world, destination(to)?.stop, drive ?? (convoy?.to === to ? convoyDrive : undefined));
  }
  return { game, act, workOn, change, now, fuel, ui, last, takeFuel, pour, skipAhead, watchLoad, passTime, skipOn, watchOn, listen, settleUp, plot };
}
