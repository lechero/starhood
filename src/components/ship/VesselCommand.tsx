import { Title } from '@solidjs/meta';
import { For, Show, createEffect, createMemo, createSignal, flush, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { useDeckWord } from './deck-words';
import { PanelMark } from './deck-icons';
import { riskNames } from '~/engine/admiral-operations';
import { fleetKey, fleetPositions, type Capital } from '~/engine/capitals';
import type { Patrol } from '~/engine/fleet-intercepts';
import type { PassageQuote } from '~/engine/ship-session';
import { entryLink } from '~/engine/encyclopedia-links';
import type { DeckStatus } from '~/engine/ship-ports';
import {
  aurora,
  authorityNames,
  berthsFor,
  charted,
  commandable,
  fleetHost,
  particulars,
  readiness,
  rosterFor,
  stationKeys,
  stationNames,
  type Authority,
  type StationKey,
  type Vessel,
} from '~/engine/vessel-roster';
import { burnSeconds, habits, sensorPicture, sourceTags } from '~/engine/vessel-signature';
import { SECONDS_PER_DAY, TAU } from '~/lib/astro/constants';
import { unixMsFromJd } from '~/lib/astro/time';
import { frigateMetres, radarReach } from '~/lib/flight/ranges';
import { sightRadius } from '~/lib/flight/sight';
import { aimedOrder, showDraft, type ChartAim } from '~/lib/vessel/draft';
import { openFleetBook } from '~/lib/vessel/fleet-book';
import { step as stepRun, type Run } from '~/lib/vessel/run';
import { standings, type Watch } from '~/lib/vessel/security';
import {
  closeSensorLayers,
  focusSensors,
  openSensorLayers,
  sensorLayerNames,
  sensorLayers,
  showSensorLayer,
  type SensorLayer,
} from '~/lib/vessel/sensor-layers';
import {
  cold,
  exposure,
  heatReach,
  heatWord,
  holds,
  postureNames,
  postureNotes,
  postures,
  signalReach,
  type Exposure,
  type Mover,
  type Posture,
  type Source,
} from '~/lib/vessel/signature';
import { fix, lapsOf, type Circle, type Fix } from '~/lib/vessel/track';
import { rateLabel } from './FlightTime';
import { createOrderReview } from './order-review';
import { OrderPlot } from './OrderPlot';
import {
  berthSlot,
  orbitLimits,
  totalDeltaV,
  type Logged,
  type Order,
  type OrderPhase,
  type Plan,
  type Quote,
  type Ring,
  type Standing,
} from '~/lib/vessel/orders';

type GlyphName = Parameters<typeof Glyph>[0]['name'];
// One thing the flagship can be told to do from a station.
export type DeckOrder = {
  name: string;
  glyph: GlyphName;
  // The present state, shown beside the name.
  state?: string;
  // Why the order cannot be given now.
  hold?: string;
  on?: boolean;
  // The order opens something in the column's place, so the sheet closes.
  leaves?: boolean;
  // A page to open instead of something to run.
  href?: string;
  run?: () => void;
};
export type DeckReading = { name: string; value: string; unit?: string; alert?: boolean; run?: () => void };
// What the flight deck lends the command column. The deck keeps the session,
// the camera and Aurora's own actions. The column decides what to offer.
export interface VesselDeck {
  status: () => DeckStatus;
  followed: () => Capital | undefined;
  follow: (ship: Capital) => void;
  // Take Aurora in hand. `close` frames her up close, which is the default.
  flagship: (close?: boolean) => void;
  inspect: (ship: Capital) => void;
  // Aurora's own lines: where she is, what she is doing, her instruments.
  station: () => string;
  doing: () => string;
  readings: () => DeckReading[];
  orders: (station: StationKey) => DeckOrder[];
  toggleClock: () => void;
  // Seconds of flight per second. Zero is the deck's own pace.
  setRate: (rate: number) => void;
  // A course preview is on screen, whether or not it has been scrubbed.
  previewing: () => boolean;
  // Open the chart of the fleet's orbits. The hull in hand stays in hand.
  chart: () => void;
  // Whether the deck shows that chart rather than a hull up close.
  charting: () => boolean;
  // Leave the clock at this pace, held or not, and save it at once.
  handBack: (rate: number, held: boolean) => void;
  refresh: () => void;
  // Hear what the commander points at on the fleet chart, for the order of
  // the hull in hand. Called with nothing to stop listening.
  onAim?: (hear?: (aim: ChartAim) => void) => void;
  // Hear which ship on the chart Aurora is to fly to, by its chart key.
  onCourse?: (hear?: (to: string) => void) => void;
  // Let the next click on the fleet chart be such an aim.
  armAim?: (on: boolean) => void;
  // Draw the charts again without touching the flight.
  repaint?: () => void;
  // Aurora's own flight to a ship or a station of the world she circles, by
  // its chart key: what it would take now, and the order to fly it. `fly`
  // answers with why not, or with nothing once she is away.
  passage?: { review?: (to: string) => boolean; quote: (to: string) => PassageQuote; fly: (to: string) => string | undefined };
  // What Aurora should be ready for where she lies: the zone, and who holds the world she circles.
  watch?: () => Watch | undefined;
  // An imminent or active engagement takes precedence over the local zone.
  alarm?: () => string | undefined;
}

const glyphs: Record<StationKey, GlyphName> = {
  helm: 'compass',
  tactical: 'radar',
  flight: 'rocket',
  systems: 'layers',
  port: 'station',
};
const groups: Authority[] = ['flagship', 'command', 'allied', 'hostile'];
const km = (value: number) => Math.round(value).toLocaleString('en-US');
// Round to what a captain would say aloud.
export function span(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return s + ' s';
  if (s < 3600) return Math.round(s / 60) + ' min';
  if (s < 86_400) return Math.floor(s / 3600) + ' h ' + String(Math.floor((s % 3600) / 60)).padStart(2, '0') + ' min';
  return Math.floor(s / 86_400) + ' d ' + Math.floor((s % 86_400) / 3600) + ' h';
}
// A nudge between two ships that are nearly together is less than a metre a second.
const metres = (kmPerSecond: number) =>
  kmPerSecond < 0.0095
    ? (kmPerSecond * 1000).toFixed(1) + ' m/s'
    : kmPerSecond < 1
      ? Math.round(kmPerSecond * 1000) + ' m/s'
      : kmPerSecond.toFixed(2) + ' km/s';
// Standard gravity in km/s².
const g0 = 0.00980665;

type Draft = { kind: Order['kind']; altitude?: number; target?: string };
// A burn made, an order completed or a track won or lost. `keep` holds a
// notice about the hull on screen, which her header would otherwise speak
// for. `station` is the one a click opens: her Helm when it is not given.
// `roster` makes the click open the list of vessels instead. `quiet` marks
// one that is only for the record where the Admiral has a signals log, and
// `alert` one of those that says the other side holds a ship of yours.
type Notice = {
  id: number;
  hull: string;
  text: string;
  keep?: boolean;
  station?: StationKey;
  roster?: boolean;
  quiet?: boolean;
  alert?: boolean;
};
// A notice in the signals log, with the flight second it was made.
type Signal = Notice & { at: number };
// What the column last knew of a standing order: when it was given, when the
// book planned it again, its phase and whether she arrived in company.
type Seen = [hull: string, issued: number, revised: number, phase: OrderPhase, met: boolean];
// Seconds a notice stays up, and how many the column shows at once.
const noticeTime = 14;
const noticeRoom = 3;
// How many signals the log keeps.
const signalRoom = 40;
// How many contacts a hull's tactical picture lists.
const contactRoom = 5;
// A line of a hull's sensor readings. `alert` marks the one that should worry her captain.
type Reading = { name: string; value: string; alert?: boolean };
const sourceWords: Record<Source, string> = { Radar: 'radar', Signals: 'signals', Heat: 'heat' };
const layerKeys = Object.keys(sensorLayerNames) as SensorLayer[];
// A line of a picture: who or what it names, and the rendezvous it offers.
type Contact = {
  name: string;
  flag?: Vessel['authority'];
  by: Vessel;
  to: string;
  range: number;
  note: string;
  held?: boolean;
};
// Reaction mass a tender can give a ship in company, in km/s, or why not.
type Supply = { giver: Vessel; taker: Vessel; amount: number; note: string };
// How far astern of a station the first ship holds to take on reaction
// mass, in km. Each hull has her own place in the line behind it.
const berthGap = 6;
// Ships astern of another ship keep this far apart, in km. The longest hull
// under your flag is three.
const lineGap = 4.5;

export type CommandSection = StationKey | 'fleet' | 'listing';
type FleetTab = 'vessels' | 'orders' | 'signals';

export function VesselCommand(props: {
  deck: VesselDeck;
  referencePage?: (id: string) => string;
  admiral?: boolean;
  section?: CommandSection;
  onSection?: (section?: CommandSection) => void;
  onWatch?: () => void;
  onCrew?: () => void;
  onIntercept?: (patrol: Patrol) => void;
  // Told how many signals nobody has read, and whether the log holds anything
  // unread at all: a track won or lost is logged without being counted.
  onSignals?: (unread: number, any: boolean) => void;
  // The ships that sail with her in the story, and the way to their page.
  force?: { note: string; open: () => void };
}) {
  const book = openFleetBook();
  const roster = rosterFor(fleetHost);
  const chart = charted(fleetHost);
  const berths = berthsFor(fleetHost);
  // The order ships line up in astern of a station.
  const queue = roster.filter(commandable);
  const named = (id: string) =>
    roster.find((vessel) => vessel.id === id)?.name ?? berths.find((berth) => berth.id === id)?.name ?? id;
  const docking = (order?: Order) => order?.kind === 'rendezvous' && berthSlot(order.target) !== undefined;
  const [version, setVersion] = createSignal(0);
  // Admiral shares the open sheet with the other dock tools. Vessel has
  // its own column, with the same keyboard and chart interactions.
  const [localSection, setLocalSection] = createSignal<CommandSection>();
  const section = () => (props.onSection ? props.section : localSection());
  function showSection(next?: CommandSection) {
    if (props.onSection) props.onSection(next);
    else setLocalSection(next);
  }
  const station = () => {
    const current = section();
    return current === 'fleet' || current === 'listing' ? undefined : current;
  };
  const listing = () => section() === 'listing';
  const [tab, setTab] = createSignal<FleetTab>('vessels');
  let column!: HTMLElement;
  onSettled(() => {
    // The book can change while a view reads it. Tell the column afterwards.
    const stop = book.subscribe(() => queueMicrotask(() => setVersion((n) => n + 1)));
    setLayers({ ...openSensorLayers() });
    // Ahead of the deck's own keys, so Escape closes a sheet before it leaves the vessel.
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (!shown() || document.querySelector('dialog[open]')) return;
      if (event.key === 'Escape') {
        if (aiming()) {
          event.stopImmediatePropagation();
          return point(false);
        }
        if (!section()) return;
        event.stopImmediatePropagation();
        close();
        return;
      }
      if (event.target instanceof HTMLElement && event.target.closest('input,select,textarea,[contenteditable]')) return;
      const place = stationKeys[Number(event.key) - 1];
      // The bracket keys by where they sit, for layouts that print other letters there.
      const step =
        event.key === ']' ? 1 : event.key === '[' ? -1 : event.code === 'BracketRight' ? 1 : event.code === 'BracketLeft' ? -1 : 0;
      if (place) open(place);
      else if (step) cycle(step);
      else if (event.code === 'KeyV') list('vessels');
      else if (event.code === 'KeyO') list('orders');
      else return;
      event.preventDefault();
    };
    // A tab that is closed, reloaded or put away must not leave the flight
    // racing: the deck saves the pace and catches up at it on return.
    const leave = () => endRun();
    const away = () => document.visibilityState === 'hidden' && endRun();
    props.deck.onAim?.(take);
    props.deck.onCourse?.(send);
    window.addEventListener('keydown', key, true);
    window.addEventListener('pagehide', leave);
    document.addEventListener('visibilitychange', away);
    return () => {
      stop();
      closeSensorLayers();
      showDraft();
      props.deck.onAim?.();
      props.deck.onCourse?.();
      props.deck.armAim?.(false);
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('pagehide', leave);
      document.removeEventListener('visibilitychange', away);
      for (const timer of fading) clearTimeout(timer);
      if (!run) return;
      // Leaving mid-run must not leave the flight racing in the save. The
      // next deck reads the save as soon as this one is gone.
      clearInterval(run.timer);
      props.deck.handBack(run.back, run.held);
      run = undefined;
    };
  });
  // The clock running fast toward a burn. `back` is the pace to return to,
  // `held` whether the clock stood still before and `asked` the pace this run
  // last set. `running` tells the column about it.
  let run: (Run & { back: number; held: boolean; timer: ReturnType<typeof setInterval> }) | undefined;
  const flightOf = (status: DeckStatus) => status.jd - status.state.elapsed / SECONDS_PER_DAY;
  const [running, setRunning] = createSignal(false);
  function endRun(restore = true) {
    if (!run) return;
    clearInterval(run.timer);
    const { back, held } = run;
    run = undefined;
    setRunning(false);
    if (!restore) return;
    // Hand the clock back as it was found: its pace, and held if it was held.
    props.deck.setRate(back);
    if (held && !props.deck.status().paused) props.deck.toggleClock();
  }
  function runTo(hull: string, time: number) {
    if (stalled()) return;
    const back = run?.back ?? s().rate;
    const held = run?.held ?? s().paused;
    if (run) clearInterval(run.timer);
    if (s().paused) props.deck.toggleClock();
    // The deck tells the time once a frame, and a frame can be slow. The
    // flight moves by the wall clock all the same, so count it on from the
    // last frame, or a slow one carries the clock past the burn.
    let seen: DeckStatus | undefined;
    let seenAt = 0;
    const step = () => {
      const status = props.deck.status();
      if (status !== seen) {
        seen = status;
        seenAt = Date.now();
      }
      const order = book.standing(hull);
      const next = stepRun(
        run!,
        {
          elapsed: status.state.elapsed,
          rate: status.rate,
          paused: status.paused,
          preview: !!status.preview,
          flight: flightOf(status),
          stale: (Date.now() - seenAt) / 1000,
        },
        order?.depart === time || order?.arrive === time,
      );
      if (!next) return;
      if ('end' in next) return endRun(next.end === 'restore');
      run!.asked = next.pace;
      props.deck.setRate(next.pace);
    };
    run = { back, held, time, flight: run?.flight ?? flightOf(s()), timer: setInterval(step, 60) };
    setRunning(true);
  }
  const [drafts, setDrafts] = createSignal<Record<string, Draft>>({});

  const s = () => props.deck.status();
  const now = () => s().state.elapsed;
  const epoch = () => flightOf(s());
  const ring = createMemo(() => s().orbitFor(fleetHost));
  const measure = (): Ring => ({ period: ring().period, speed: ring().speed, radius: ring().radius });
  const altitudeOf = (radius: number) => radius * ring().radius - ring().host.radiusKm;
  const radiusOf = (altitude: number) => (altitude + ring().host.radiusKm) / ring().radius;
  const selected = createMemo(() => {
    const ship = props.deck.followed();
    return roster.find((vessel) => vessel.capital === ship) ?? aurora;
  });
  const stations = createMemo(() => readiness(selected()));
  // Height, speed and period of every hull, from the same fix the views draw.
  const fixes = createMemo(() => {
    version();
    const host = ring();
    return new Map(
      fleetPositions(s(), host).map(({ ship, offset, tangent, period }) => [
        ship.hull as string,
        {
          offset,
          altitude: Math.hypot(...offset) - host.host.radiusKm,
          speed: (Math.hypot(...tangent) * TAU) / period,
          period,
        },
      ]),
    );
  });
  const clock = (time: number) => {
    const at = new Date(unixMsFromJd(epoch() + time / SECONDS_PER_DAY)).toISOString();
    const today = new Date(unixMsFromJd(s().jd)).toISOString().slice(0, 10);
    return (at.slice(0, 10) === today ? '' : at.slice(5, 10) + ' ') + at.slice(11, 16) + ' UTC';
  };
  // First burn to second, naming the day once when they share it.
  const between = (from: number, to: number) => {
    const [start, end] = [clock(from), clock(to)];
    const day = start.length > 9 ? start.slice(0, 6) : '';
    return start.replace(' UTC', '') + ' → ' + (day && end.startsWith(day) ? end.slice(6) : end);
  };
  const patrolOf = (vessel: Vessel) => s().patrols?.find((p) => p.ship.hull === vessel.id);
  const followedPatrol = () => {
    const ship = props.deck.followed();
    return ship && !ship.unit ? s().patrols?.find((p) => p.ship.hull === ship.hull) : undefined;
  };
  const standing = (vessel: Vessel) => (version(), book.standing(vessel.id));
  const phaseOf = (vessel: Vessel) => (version(), book.phase(vessel.id, now()));
  // The ship she met and still flies with.
  const company = (vessel: Vessel) => (version(), book.company(vessel.id, now(), ring().period, chart));
  const goal = (order: Order) =>
    order.kind === 'orbit' ? km(altitudeOf(order.radius)) + ' km' : named(order.target);

  // One line that says what the vessel is doing now.
  function doing(vessel: Vessel) {
    if (vessel.authority === 'flagship') return props.deck.doing();
    const patrol = patrolOf(vessel);
    if (patrol) {
      const result = patrol.order.returnLeg?.outcome;
      if (result === 'cleared') return patrol.order.name + ' neutralized';
      if (result === 'disabled') return 'Disabled · Under tow';
      if (result === 'escaped') return 'Contact escaped · Returning';
      if (patrol.phase === 'returning') return 'Returning to Earth';
      return (patrol.phase === 'shadowing' ? 'Shadowing ' : 'Intercepting ') + patrol.order.name;
    }
    const order = standing(vessel);
    if (!order) return commandable(vessel) ? 'Holding orbit. Awaiting orders' : stations()[0].note;
    const phase = phaseOf(vessel);
    const meeting = order.order.kind === 'rendezvous';
    if (phase === 'waiting')
      return (
        (meeting ? 'Rendezvous with ' : 'Orbit ') +
        goal(order.order) +
        (now() < order.depart ? ' · first burn in ' + span(order.depart - now()) : ' · burns when the clock runs')
      );
    if (phase === 'transfer') {
      const climbing = (order.legs.at(-1) as { radius: number }).radius > (order.legs[0] as { radius: number }).radius;
      return (
        (meeting ? 'Closing on ' : climbing ? 'Climbing to ' : 'Descending to ') +
        goal(order.order) +
        ' · second burn in ' +
        span(order.arrive - now())
      );
    }
    if (!meeting) return 'Holding ' + goal(order.order);
    if (company(vessel)) return (docking(order.order) ? 'Alongside ' : 'In company with ') + goal(order.order);
    return 'Holding ' + height((order.legs.at(-1) as Circle).radius) + ' · ' + goal(order.order) + ' has moved on';
  }
  const brief = (vessel: Vessel) => {
    if (vessel.authority === 'flagship') return props.deck.station();
    const patrol = patrolOf(vessel);
    if (patrol) return patrol.station ? 'Join battle' : patrol.remaining ? span(patrol.remaining) : 'Seeking';
    const fix = fixes().get(vessel.id);
    return fix ? km(fix.altitude) + ' km' : 'Out of range';
  };
  const chip = (vessel: Vessel) => {
    const order = vessel.capital && standing(vessel);
    if (!order) return;
    const phase = phaseOf(vessel);
    if (phase === 'waiting') return now() < order.depart ? 'Window ' + span(order.depart - now()) : 'Burn due';
    return phase === 'transfer' ? '→ ' + goal(order.order) : undefined;
  };
  const readings = (): DeckReading[] => {
    const vessel = selected();
    if (vessel.authority === 'flagship') return props.deck.readings();
    const fix = fixes().get(vessel.id);
    if (!fix) return [];
    return [
      { name: 'Altitude', value: km(fix.altitude), unit: 'km' },
      { name: 'Speed', value: fix.speed.toFixed(2), unit: 'km/s' },
      { name: 'Period', value: (fix.period / 3600).toFixed(2), unit: 'h' },
      ...(commandable(vessel)
        ? [{ name: 'Δv left', value: (vessel.drive!.deltaV - (version(), book.spent(vessel.id))).toFixed(2), unit: 'km/s' }]
        : []),
    ];
  };

  // Her card: what the roster knows, then what she has left and where she is.
  const card = () => {
    const vessel = selected();
    const fix = fixes().get(vessel.id);
    return [
      ...particulars(vessel),
      ...(vessel.drive
        ? [['Δv left', (vessel.drive.deltaV - (version(), book.spent(vessel.id))).toFixed(2) + ' km/s']]
        : []),
      ...(fix ? [['Orbit', km(fix.altitude) + ' km · ' + (fix.period / 3600).toFixed(2) + ' h']] : []),
    ];
  };

  let picker!: HTMLButtonElement;
  function pick(vessel: Vessel) {
    const patrol = patrolOf(vessel);
    if (patrol) return props.onIntercept?.(patrol);
    if (!station()) showSection();
    if (vessel.capital) props.deck.follow(vessel.capital);
    else props.deck.flagship();
    // The deck hands focus to the view. Keep it on the column for the next order.
    picker.focus({ preventScroll: true });
  }
  function give(order: DeckOrder) {
    if (order.leaves) showSection();
    order.run?.();
  }
  function open(key: StationKey) {
    showSection(station() === key ? undefined : key);
  }
  // Hidden while the deck shows something else in the column's place.
  const shown = () =>
    column.checkVisibility
      ? column.checkVisibility({ visibilityProperty: true })
      : column.getClientRects().length > 0 && getComputedStyle(column).visibility !== 'hidden';
  // Close the open sheet. Focus that was inside it goes back to what opened it.
  function close() {
    const inside = column.contains(document.activeElement);
    const opener = station() ? column.querySelector<HTMLElement>('.vc-stations [aria-pressed="true"]') : picker;
    showSection();
    if (inside) (props.onSection ? picker : opener ?? picker).focus({ preventScroll: true });
  }
  // Arrow keys walk the roster, as in any list box.
  function rove(event: KeyboardEvent & { currentTarget: HTMLElement }) {
    const step = ({ ArrowDown: 1, ArrowUp: -1, Home: -Infinity, End: Infinity } as Record<string, number | undefined>)[event.key];
    if (step === undefined) return;
    const options = [...event.currentTarget.querySelectorAll<HTMLElement>('[role=option]')];
    const at = Math.max(0, options.indexOf(document.activeElement as HTMLElement));
    options[Math.min(options.length - 1, Math.max(0, at + step))]?.focus();
    event.preventDefault();
    event.stopPropagation();
  }
  function list(which: FleetTab) {
    showSection(!listing() || tab() !== which ? 'listing' : undefined);
    setTab(which);
  }
  function cycle(step: number) {
    pick(roster[(roster.indexOf(selected()) + step + roster.length) % roster.length]);
  }
  // Go to the hull an order belongs to, with her Helm open.
  function attend(id: string, at: StationKey = 'helm') {
    const vessel = roster.find((item) => item.id === id);
    if (!vessel) return;
    pick(vessel);
    if (!patrolOf(vessel)) showSection(at);
  }
  const log = createMemo(() => (version(), book.log(now())));
  const orderCount = () => log().length + (s().patrols?.length ?? 0);
  // The Admiral's board: the flagship and every hull that takes your orders.
  const command = roster.filter((vessel) => vessel.authority === 'flagship' || commandable(vessel));
  const left = (vessel: Vessel) =>
    vessel.drive && commandable(vessel)
      ? 'Δv ' + (vessel.drive.deltaV - (version(), book.spent(vessel.id))).toFixed(2)
      : undefined;
  // The next burn any vessel has to make.
  const nextBurn = createMemo(() => (version(), book.next(now())));

  // Every standing order as the column last saw it. The text changes only
  // when a hull makes a burn, gets new orders or loses her company, so the
  // effect below runs only then.
  const phases = createMemo(
    () => (
      version(),
      JSON.stringify(
        book.all().map((order): Seen => {
          const met = !!book.company(order.hull, now(), ring().period, chart);
          return [order.hull, order.issued, order.revised ?? -1, book.phase(order.hull, now()), met];
        }),
      )
    ),
  );
  const [notices, setNotices] = createSignal<Notice[]>([]);
  // The latest notices as one line, for a screen reader.
  const [said, setSaid] = createSignal('');
  // Every notice of this flight, oldest first, for the signals log.
  const [signals, setSignals] = createSignal<Signal[]>([]);
  // The newest signal the log has shown. Later ones are unread, and the
  // count is of those that are more than a track won or lost.
  const [heard, setHeard] = createSignal(0);
  const unheard = createMemo(() => signals().filter((signal) => signal.id > heard()));
  const unread = createMemo(() => unheard().filter((signal) => !signal.quiet).length);
  // The flight clock as the column last saw it. The effects that report
  // stamp a signal with it, and so need not wake each frame themselves.
  let stamp = 0;
  createEffect(
    () => now(),
    (time) => {
      stamp = time;
    },
  );
  const record = (fresh: Notice[]) => {
    if (!fresh.length) return;
    const logged = fresh.map((notice) => ({ ...notice, at: stamp }));
    setSignals((list) => [...list, ...logged].slice(-signalRoom));
  };
  // An open log has read all it shows.
  createEffect(
    () => (listing() && tab() === 'signals' ? (signals().at(-1)?.id ?? 0) : 0),
    (newest) => {
      if (newest) setHeard(newest);
    },
  );
  createEffect(
    () => ({ count: unread(), any: unheard().length > 0, told: props.onSignals }),
    ({ count, any, told }) => {
      told?.(count, any);
    },
  );
  // What the line under her name says for a moment, where the Admiral has a log for the rest.
  const word = createMemo(() => (props.onSection ? notices().findLast((notice) => !notice.quiet) : undefined));
  // Where a click on one leads.
  const leads = (notice: Notice) =>
    notice.roster ? 'Choose a vessel' : 'Open ' + named(notice.hull) + '’s ' + stationNames[notice.station ?? 'helm'];
  const answer = (notice: Notice) => {
    dismiss(notice.id);
    if (notice.roster) list('vessels');
    else attend(notice.hull, notice.station);
  };
  const ranks: Record<OrderPhase, number> = { holding: 0, waiting: 1, transfer: 2, arrived: 3 };
  // A course preview shows the fleet at the previewed hour. Nothing in it has happened.
  const previewing = createMemo(() => props.deck.previewing() || !!s().preview);
  const known = new Map<string, Seen>();
  // Tell the book which flight this is. Orders loaded from another flight
  // are not this one's to list, run to or report.
  createEffect(
    () => epoch(),
    (flight) => book.sight(flight),
  );
  const fading = new Set<ReturnType<typeof setTimeout>>();
  let primed = false;
  let noticeCount = 0;
  const dismiss = (id: number) => setNotices((list) => list.filter((notice) => notice.id !== id));
  // The newest few. Tracks coming and going must not push the last report
  // off the line the Admiral reads it on.
  const newest = (list: Notice[]) => {
    const kept = list.slice(-noticeRoom);
    const report = list.findLast((notice) => !notice.quiet);
    return !report || kept.includes(report) ? kept : [report, ...kept];
  };
  // The ring's two lengths as plain numbers, so the effect does not wake each frame.
  const ringKm = createMemo(() => ring().radius);
  const hostKm = createMemo(() => ring().host.radiusKm);
  // A notice stays while the pointer or the keyboard is on it.
  const expire = (id: number, after = noticeTime) => {
    const timer = setTimeout(() => {
      fading.delete(timer);
      if (column.querySelector('[data-notice="' + id + '"]')?.matches(':hover,:focus')) expire(id, 4);
      else dismiss(id);
    }, after * 1000);
    fading.add(timer);
  };
  createEffect(
    () => ({ key: phases(), watched: selected().id, ringKm: ringKm(), hostKm: hostKm(), preview: previewing() }),
    ({ key, watched, ringKm, hostKm, preview }) => {
      // What the column knew stays as it was until the preview is over.
      if (preview) return;
      const fresh: Notice[] = [];
      // Her own header speaks for the hull on screen, unless she lost her order.
      const say = (hull: string, text: string, always = false) => {
        if (primed && (always || hull !== watched))
          fresh.push({ id: ++noticeCount, hull, text: named(hull) + text, keep: always });
      };
      const current = new Map((JSON.parse(key) as Seen[]).map((row) => [row[0], row] as const));
      for (const [hull, [, issued, revised, phase, met]] of current) {
        const before = known.get(hull);
        const order = book.standing(hull);
        // Report only what happened to an order the column already knew.
        if (!before || before[1] !== issued || !order) continue;
        const target = order.order.kind === 'rendezvous' ? named(order.order.target) : '';
        if (before[2] !== revised) say(hull, ' planned again to follow ' + target);
        // Only what moved forward. A reset clock is not news.
        else if (ranks[phase] <= ranks[before[3]]) continue;
        else if (phase === 'transfer') say(hull, ' made her first burn');
        else if (phase === 'arrived')
          say(
            hull,
            met
              ? (docking(order.order) ? ' is alongside ' : ' is in company with ') + target
              : ' holds ' + km((order.legs.at(-1) as Circle).radius * ringKm - hostKm) + ' km',
          );
      }
      // The book released her rendezvous: the ship to meet went where she cannot follow.
      for (const [hull, before] of known) {
        const ended = current.has(hull) ? undefined : book.ended(hull);
        if (ended?.state !== 'released' || ended.issued !== before[1] || ended.order.kind !== 'rendezvous') continue;
        say(hull, ' stood down. She cannot follow ' + named(ended.order.target), true);
      }
      known.clear();
      for (const [hull, row] of current) known.set(hull, row);
      primed = true;
      const told = new Set(fresh.map((notice) => notice.hull));
      setNotices((list) =>
        newest([...list.filter((notice) => notice.hull !== watched || notice.keep || told.has(notice.hull)), ...fresh]),
      );
      for (const { id } of fresh) expire(id);
      record(fresh);
      if (fresh.length) setSaid(fresh.map((notice) => notice.text).join('. '));
    },
  );
  // Heat and signals of every hull in orbit, and who holds whom.
  const sensors = createMemo(() => (version(), sensorPicture(s(), ring())));
  // The chart draws the reaches of the hull in hand in full.
  createEffect(
    () => selected().capital?.hull,
    (hull) => focusSensors(hull),
  );
  // Who holds each of your ships and each hostile hull, as text that changes
  // only when a track is won or lost.
  const tracks = createMemo(() =>
    JSON.stringify(
      sensors()
        .all.filter((hull) => hull.side === 'theirs' || commandable(hull.vessel))
        .map((hull) => {
          const track = sensors().held.get(hull.id);
          return [hull.id, track?.by ?? '', track?.source ?? ''];
        }),
    ),
  );
  // At a fast clock ships round the world every few seconds. Tracks won and
  // lost at that pace are not news.
  const racing = createMemo(() => !s().paused && s().rate > 600);
  // The flight, to the nearest ten seconds of its epoch: steady from frame
  // to frame, and different after a reset.
  const flight = createMemo(() => Math.round(epoch() * 8640));
  const holders = new Map<string, string>();
  let sighted = false;
  let flown: number | undefined;
  createEffect(
    () => ({ key: tracks(), preview: previewing(), racing: racing(), flight: flight() }),
    ({ key, preview, racing, flight }) => {
      if (preview) return;
      // What one flight held is not news in the next, and nor is its log.
      if (flight !== flown) {
        holders.clear();
        sighted = false;
        if (flown !== undefined) {
          setSignals([]);
          setHeard(0);
        }
        flown = flight;
      }
      const current = JSON.parse(key) as [hull: string, by: string, source: Source | ''][];
      const fresh: Notice[] = [];
      for (const [hull, by, source] of current) {
        const before = holders.get(hull);
        if (!sighted || racing || before === undefined || !!before === !!by) continue;
        const theirs = roster.find((vessel) => vessel.id === hull)?.authority === 'hostile';
        const text = !source
          ? theirs
            ? 'No ship holds ' + named(hull) + ' now'
            : named(hull) + ' is hidden from ' + named(before)
          : source === 'Radar'
            ? named(by) + ' has ' + named(hull) + ' on radar'
            : source === 'Signals'
              ? named(by) + ' hears ' + named(hull)
              : named(by) + ' sees ' + named(hull) + '’s heat';
        fresh.push({
          id: ++noticeCount,
          hull,
          text,
          keep: true,
          station: 'tactical',
          quiet: true,
          alert: !!source && !theirs,
        });
      }
      holders.clear();
      for (const [hull, by] of current) holders.set(hull, by);
      sighted = true;
      if (!fresh.length) return;
      setNotices((list) => newest([...list, ...fresh]));
      for (const { id } of fresh) expire(id);
      record(fresh);
      setSaid(fresh.map((notice) => notice.text).join('. '));
    },
  );
  const outcome = (entry: Logged) =>
    entry.state === 'waiting'
      ? now() < entry.depart
        ? 'Burn in ' + span(entry.depart - now())
        : 'Burn due'
      : entry.state === 'transfer'
        ? 'Arrives in ' + span(entry.arrive - now())
        : entry.state === 'replaced'
          ? 'Replaced'
          : entry.state === 'withdrawn'
            ? 'Withdrawn'
            : entry.state === 'released'
              ? 'Stood down'
              : 'Done';

  // The order being composed for the selected hull.
  const draft = () => drafts()[selected().id] ?? { kind: 'orbit' };
  const compose = (change: Partial<Draft>) => setDrafts({ ...drafts(), [selected().id]: { ...draft(), ...change } });
  const heights = () => ({
    min: Math.ceil(altitudeOf(orbitLimits.min) / 100) * 100,
    max: Math.floor(altitudeOf(orbitLimits.max) / 100) * 100,
  });
  const altitude = () => {
    const { min, max } = heights();
    const here = fixes().get(selected().id)?.altitude ?? min;
    // Start the slider one step away from where she is, toward the middle.
    const start = here + (here > (min + max) / 2 ? -1500 : 1500);
    return Math.min(max, Math.max(min, draft().altitude ?? Math.round(start / 100) * 100));
  };
  const targets = () => roster.filter((vessel) => vessel.capital && vessel.id !== selected().id && !patrolOf(vessel));
  const target = () => draft().target ?? targets()[0]?.id;
  // What an order would cost this hull now. A rendezvous arrives astern,
  // clear of the ship she meets, each hull in her own place in the line so
  // that a fleet sent to one ship does not arrive on one spot.
  const price = (vessel: Vessel, order: Order) => {
    const other = order.kind === 'rendezvous' ? roster.find((item) => item.id === order.target) : undefined;
    const theirs = other && fixes().get(other.id);
    const gap = other ? 2 + (0.75 * other.metres) / 1000 + lineGap * (1 + queue.indexOf(vessel)) : 0;
    // The line forms on the orbit she is bound for, which may not be the one she is on.
    const bound = other && standing(other);
    const out = bound
      ? (bound.legs.at(-1) as Circle).radius * ring().radius
      : theirs && theirs.altitude + ring().host.radiusKm;
    return book.quote(vessel.id, order, now(), measure(), chart, {
      budget: vessel.drive!.deltaV,
      trail: out
        ? gap / out
        : docking(order)
          ? (berthGap * (1 + queue.indexOf(vessel))) / ring().radius
          : 0,
      name: named,
    });
  };
  const quote = createMemo((): Quote | undefined => {
    version();
    const vessel = selected();
    if (!commandable(vessel)) return;
    const meeting = draft().kind === 'rendezvous';
    const other = target();
    if (meeting && !other) return { ok: false, reason: 'Nothing else in orbit' };
    return price(vessel, meeting ? { kind: 'rendezvous', target: other! } : { kind: 'orbit', radius: radiusOf(altitude()) });
  });
  // Where a track has a hull, in km from the centre of the world.
  const placeOf = (at: Fix): [number, number, number] => {
    const reach = at.radius * ring().radius;
    return [reach * Math.cos(at.angle), reach * Math.sin(at.angle), 0];
  };
  // The other side's hulls, each on the orbit she keeps.
  const watchers = (): Mover[] =>
    roster
      .filter((vessel) => vessel.authority === 'hostile' && chart(vessel.id))
      .map((vessel) => ({
        id: vessel.id,
        metres: vessel.metres,
        posture: habits.hostile,
        at: (time) => placeOf(book.fix(vessel.id, time, ring().period) ?? fix(chart(vessel.id)!, time, ring().period)),
      }));
  // Who would see each burn of an order, with every hull where she will be
  // by then. A burn of nothing has no line.
  const exposures = (vessel: Vessel, plan: Plan): (Exposure | undefined)[] => {
    const others = watchers();
    if (!vessel.drive || !others.length) return [];
    const { g } = vessel.drive;
    const leg = (time: number) => plan.legs[time <= plan.depart ? 0 : time < plan.arrive ? 1 : 2];
    const hull: Mover = {
      id: vessel.id,
      metres: vessel.metres,
      posture: book.posture(vessel.id) ?? habits[vessel.authority],
      thrust: g,
      at: (time) => placeOf(fix(leg(time), time, ring().period)),
    };
    return [plan.depart, plan.arrive].map((at, i) =>
      plan.deltaV[i] > 0
        ? exposure({ at, seconds: burnSeconds(plan.deltaV[i], g) }, hull, others, sightRadius(ring().host))
        : undefined,
    );
  };
  // For the order being planned at Helm.
  const forecast = createMemo(() => {
    version();
    const plan = quote();
    return plan?.ok ? exposures(selected(), plan) : [];
  });
  // For the burns the standing order has still to make, as one line.
  const ahead = createMemo(() => {
    version();
    const vessel = selected();
    const order = standing(vessel);
    if (!order || station() !== 'helm' || now() >= order.arrive) return;
    const seen = exposures(vessel, order);
    const burns: [name: string, burn: Exposure | undefined][] = [
      ...(now() <= order.depart ? [['First', seen[0]] as [string, Exposure | undefined]] : []),
      ['Second', seen[1]],
    ];
    const pending = burns.filter((line): line is [string, Exposure] => !!line[1]);
    if (!pending.length) return;
    const word = (burn: Exposure) =>
      burn.state === 'unseen'
        ? 'unseen'
        : burn.state === 'held'
          ? named(burn.by) + (burn.after >= 60 ? ' holds her anyway by then' : ' holds her already')
          : 'seen by ' + named(burn.by);
    return {
      text: pending.map(([name, burn]) => name + ' burn: ' + word(burn)).join('. ') + '.',
      clear: pending.every(([, burn]) => burn.state === 'unseen'),
    };
  });
  const seenNote = (seen: Exposure) =>
    seen.state === 'unseen'
      ? 'Unseen by the other side'
      : seen.state === 'held'
        ? named(seen.by) + (seen.after >= 60 ? ' holds her anyway after ' + span(seen.after) : ' holds her already')
        : 'Seen by ' + named(seen.by) + (seen.after >= 60 ? ' after ' + span(seen.after) : '');
  // What it takes a hull to reach a ship or a station, as a line to sort by arrival.
  const reach = (by: Vessel, to: string, there = 'In company') => {
    if (company(by) === to) return { by, to, range: -1, note: there };
    // She has the order already. The line says so, not what it would cost to give again.
    const order = standing(by);
    if (order?.order.kind === 'rendezvous' && order.order.target === to && phaseOf(by) !== 'arrived')
      return {
        by,
        to,
        range: order.arrive,
        note: (phaseOf(by) === 'waiting' ? 'Ordered' : 'Under way') + ' · in ' + span(order.arrive - now()),
      };
    const plan = price(by, { kind: 'rendezvous', target: to });
    return {
      by,
      to,
      range: plan.ok ? plan.arrive : Infinity,
      note: plan.ok ? 'in ' + span(plan.arrive - now()) + ' · ' + metres(totalDeltaV(plan)) : plan.reason,
      held: !plan.ok,
    };
  };
  // What the hull on screen gives away, and to whom. Tactical shows it.
  const sensed = createMemo((): Reading[] => {
    if (station() !== 'tactical') return [];
    const all = sensors();
    const hull = all.all.find((one) => one.id === selected().id);
    if (!hull) return [];
    const track = all.held.get(hull.id);
    const cooling = hull.heat > cold && hull.heat < 0.999;
    const lines: Reading[] = [
      {
        name: 'Heat',
        value:
          heatWord(hull.heat) +
          (cooling ? ', cold in ' + span(hull.cool) : '') +
          ' · seen to ' +
          km(heatReach(hull)) +
          ' km',
      },
      {
        name: 'Signals',
        value:
          hull.posture === 'silent'
            ? 'Silent · sends nothing'
            : postureNames[hull.posture] + ' · heard to ' + km(signalReach[hull.posture]) + ' km',
      },
    ];
    if (hull.posture === 'radar')
      lines.push({ name: 'Radar', value: 'Finds a frigate at ' + km(radarReach(frigateMetres)) + ' km' });
    const fix = track && named(track.by) + ' by ' + sourceWords[track.source] + ', ' + km(track.range) + ' km';
    if (hull.side === 'ours')
      return [...lines, { name: 'Held by', value: fix ?? 'No hostile holds her', alert: !!fix }];
    // A hostile hull: the fleet's track on her, and which of yours she has.
    const has = all.all
      .filter((one) => commandable(one.vessel))
      .flatMap((one) => {
        const source = holds(hull, one, all.radius);
        return source ? [one.vessel.name + ' (' + sourceWords[source] + ')'] : [];
      });
    return [
      ...lines,
      { name: 'Track', value: fix ?? 'No ship of the fleet holds her', alert: !fix },
      { name: 'She holds', value: has.join(', ') || 'None of yours', alert: has.length > 0 },
    ];
  });
  const posture = () => sensors().all.find((one) => one.id === selected().id)?.posture;
  // An emissions order takes effect at once and stands until the next.
  function emit(order: Posture) {
    const here = selected();
    if (blocked() || !commandable(here)) return;
    if (book.emit(here.id, order, epoch())) props.deck.refresh();
  }
  // Heat and signals on the fleet chart. Turning one on opens the chart,
  // where it is drawn. The hull in hand stays in hand.
  const [layers, setLayers] = createSignal<Record<SensorLayer, boolean>>({ heat: false, signals: false });
  function show(layer: SensorLayer) {
    const on = !layers()[layer];
    showSensorLayer(layer, on);
    setLayers({ ...sensorLayers() });
    if (on && !props.deck.charting()) props.deck.chart();
    else props.deck.refresh();
  }
  // The tactical picture of a hull in orbit. For one of yours: what is
  // around her, nearest first. For any other: which of yours can reach her,
  // soonest first. Either line leads to a rendezvous order at a Helm.
  const picture = createMemo((): Contact[] => {
    version();
    const here = selected();
    const at = fixes().get(here.id)?.offset;
    if (!here.capital || station() !== 'tactical' || !at) return [];
    const range = (other: Vessel) => {
      const theirs = fixes().get(other.id)?.offset;
      return theirs ? Math.hypot(...theirs.map((x, i) => x - at[i])) : Infinity;
    };
    const others = roster.filter((vessel) => vessel.capital && vessel.id !== here.id);
    // How the fleet holds a hostile contact, or that it does not.
    const trackNote = (vessel: Vessel) => {
      if (vessel.authority !== 'hostile') return '';
      const track = sensors().held.get(vessel.id);
      return ' · ' + (track ? sourceTags[track.source] : 'no track');
    };
    if (commandable(here))
      return others
        .map((vessel) => ({
          name: vessel.name,
          flag: vessel.authority,
          by: here,
          to: vessel.id,
          range: range(vessel),
          note: km(range(vessel)) + ' km' + trackNote(vessel),
        }))
        .sort((a, b) => a.range - b.range)
        .slice(0, contactRoom);
    return others
      .filter(commandable)
      .map((vessel) => ({ name: vessel.name, flag: vessel.authority, ...reach(vessel, here.id) }))
      .sort((a, b) => a.range - b.range);
  });
  // Her call at a station: on the way there, or alongside with what her
  // reserve would take on.
  // The station she lies alongside, wherever her orders stand.
  const berthed = (vessel: Vessel) => (version(), book.alongside(vessel.id, now(), ring().period, chart));
  const call = () => {
    const vessel = selected();
    const order = standing(vessel);
    const phase = phaseOf(vessel);
    // Where she is comes first: she can fill her reserve while she waits to leave.
    const berth = berthed(vessel);
    if (berth)
      return {
        label: 'Alongside ' + named(berth),
        alongside: true,
        short: book.burned(vessel.id, now()),
        supplied: phase === 'arrived' ? order?.supplied : undefined,
      };
    if (!order || !docking(order.order) || phase === 'arrived') return;
    return {
      label: 'Bound for ' + goal(order.order),
      note:
        phase === 'transfer'
          ? 'Second burn at ' + clock(order.arrive) + '.'
          : now() < order.depart
            ? 'First burn at ' + clock(order.depart) + '. Helm has the order.'
            : 'First burn due. She makes it when the clock runs.',
    };
  };
  // The stations of the ring a ship under your flag can call at, soonest first.
  const calls = createMemo((): Contact[] => {
    version();
    const here = selected();
    if (!commandable(here) || station() !== 'port') return [];
    // Between burns she can go nowhere else.
    if (phaseOf(here) === 'transfer') return [];
    const at = berthed(here);
    return berths
      // The station she is at has its own line above.
      .filter((berth) => berth.id !== at)
      .map((berth) => ({ name: berth.name, ...reach(here, berth.id, 'Alongside') }))
      .filter((line) => line.range >= 0)
      .sort((a, b) => a.range - b.range);
  });
  function resupply() {
    if (blocked()) return;
    settle();
    if (book.resupply(selected().id, now(), ring().period, chart) !== undefined) props.deck.refresh();
  }
  // Reaction mass that can pass between the hull on screen and a ship in
  // company with her. The tender gives, from the Δv she has left.
  const room = (tender: Vessel) => Math.max(0, tender.drive!.deltaV - book.spent(tender.id));
  const supply = createMemo((): Supply[] => {
    version();
    const here = selected();
    if (!commandable(here) || station() !== 'port') return [];
    return queue.flatMap((other) => {
      // One of the two is a tender, and one flew a rendezvous to the other.
      if (other === here || !other.tender === !here.tender) return [];
      if (company(here) !== other.id && company(other) !== here.id) return [];
      const [giver, taker] = here.tender ? [here, other] : [other, here];
      const amount = book.offer(taker.id, giver.id, room(giver), now(), ring().period, chart);
      const none = room(giver) > 0 ? 'reserve is full' : 'none left to give';
      const name = here.tender ? taker.name : giver.name;
      return [{ giver, taker, amount, note: name + ' · ' + (amount > 0 ? metres(amount) : none) }];
    });
  });
  function replenish(line: Supply) {
    if (blocked()) return;
    settle();
    const given = book.replenish(line.taker.id, line.giver.id, room(line.giver), now(), ring().period, chart);
    if (given !== undefined) props.deck.refresh();
  }
  // The tenders that could come to the hull on screen, soonest first. One
  // already in company has its own line above.
  const tenders = createMemo((): Contact[] => {
    version();
    const here = selected();
    if (!commandable(here) || here.tender || station() !== 'port') return [];
    return queue
      .filter((vessel) => vessel.tender && company(here) !== vessel.id)
      .map((vessel) => ({ name: vessel.name, flag: vessel.authority, ...reach(vessel, here.id) }))
      .filter((line) => line.range >= 0)
      .sort((a, b) => a.range - b.range);
  });
  // Ships under your flag that could go to the hull on screen now.
  const able = createMemo(() => {
    version();
    const here = selected();
    if (!here.capital || station() !== 'tactical') return [];
    // A ship already ordered to her, waiting or on her way, is not asked again.
    const bound = (vessel: Vessel) => {
      const order = standing(vessel);
      return order?.order.kind === 'rendezvous' && order.order.target === here.id && phaseOf(vessel) !== 'arrived';
    };
    return queue.filter(
      (vessel) =>
        vessel.id !== here.id &&
        company(vessel) !== here.id &&
        !bound(vessel) &&
        price(vessel, { kind: 'rendezvous', target: here.id }).ok,
    );
  });
  // One order for the fleet: every ship that can go meets the hull on
  // screen. Each order stands on its own and can be withdrawn in the log.
  function muster() {
    if (blocked()) return;
    const here = selected();
    settle();
    let sent = 0;
    for (const vessel of able()) {
      const plan = price(vessel, { kind: 'rendezvous', target: here.id });
      if (plan.ok && book.issue(vessel.id, plan, now(), epoch())) sent++;
    }
    if (!sent) return;
    props.deck.refresh();
    // The log shows what was ordered, with a way to withdraw each.
    showSection('listing');
    setTab('orders');
  }
  // Open the Helm of the hull that would fly, with the rendezvous drafted.
  function intercept(contact: Contact) {
    setDrafts({ ...drafts(), [contact.by.id]: { kind: 'rendezvous', target: contact.to } });
    if (contact.by !== selected()) pick(contact.by);
    showSection('helm');
  }
  // The lines of a picture, each a way into a rendezvous order.
  const Picture = (props: { label: string; lines: Contact[] }) => (
    <Show when={props.lines.length}>
      <div class="vc-picture" role="group" aria-label={props.label}>
        <small>{props.label}</small>
        <For each={props.lines} keyed={false}>
          {(contact) => (
            <button
              class="vc-order"
              data-flag={contact().flag ?? 'station'}
              title={'Plan ' + contact().by.name + '’s rendezvous with ' + named(contact().to) + ' at her Helm'}
              onClick={() => intercept(contact())}
            >
              <i aria-hidden="true" />
              <span>
                {contact().name}
                <Show when={contact().flag === 'hostile'}>
                  <b> Hostile</b>
                </Show>
              </span>
              <em data-hold={contact().held}>{contact().note}</em>
            </button>
          )}
        </For>
      </div>
    </Show>
  );
  // Giving the order she already waits on would only file a copy in the log.
  const repeated = () => {
    const order = standing(selected());
    const plan = quote();
    return (
      phaseOf(selected()) === 'waiting' &&
      plan?.ok &&
      !!order &&
      (plan.order.kind === 'rendezvous'
        ? order.order.kind === 'rendezvous' && plan.order.target === order.order.target
        : order.order.kind === 'orbit' && Math.abs(plan.order.radius - order.order.radius) < 1e-9) &&
      // The same flight, not only the same place to go.
      Math.abs(plan.depart - order.depart) < 1 &&
      Math.abs(plan.arrive - order.arrive) < 1
    );
  };
  const blocked = () => (previewing() ? 'Leave the course preview to give orders' : undefined);
  const moored = () => s().phase === 'parked' || s().phase === 'arrived';
  // Why the deck would not start the clock for a run.
  const stalled = () =>
    previewing()
      ? 'Leave the course preview to run the clock'
      : s().paused && s().planning && !moored()
        ? 'Close Aurora’s course plan to run the clock'
        : undefined;
  // Starting a held clock at a berth discards a course that is plotted and not yet executed.
  const forfeits = () => s().paused && s().planning && moored() && !!s().course;
  const barred = () => blocked() ?? (repeated() ? 'She already has this order' : undefined);
  // Ending a run settles the clock a little past the last frame. An order
  // given on the frame's time would start behind the clock, so read the
  // settled time before planning.
  function settle() {
    if (!run) return;
    endRun();
    flush();
  }
  function commit() {
    if (barred()) return;
    settle();
    const plan = quote();
    if (!plan?.ok || barred()) return;
    book.issue(selected().id, plan, now(), epoch());
    props.deck.refresh();
  }
  // Reviewing a draft is local to this ship and this order. A chart tap,
  // edit, switch of ship or leaving Helm always requires a fresh review.
  const review = createOrderReview(() => {
    if (station() !== 'helm') return;
    const vessel = selected();
    return [vessel.id, draft().kind, draft().altitude, draft().target, standing(vessel)?.depart].join('/');
  }, commit);
  function reviewFlight(event: MouseEvent) {
    if (barred()) return;
    if (!props.deck.charting()) props.deck.chart();
    review.begin(event);
  }
  function withdraw(hull: string) {
    settle();
    if (book.cancel(hull, now())) props.deck.refresh();
  }
  // The fleet chart draws the order being composed while her Helm is open,
  // so it can be judged against every other orbit before it is given.
  let drawn = '';
  createEffect(
    () => {
      const hull = selected();
      const plan = station() === 'helm' && commandable(hull) && phaseOf(hull) !== 'transfer' ? quote() : undefined;
      const draft = plan?.ok && !repeated() ? { hull: hull.id, plan } : undefined;
      const order = draft?.plan.order;
      return {
        draft,
        key: !order ? '' : hull.id + '/' + (order.kind === 'orbit' ? order.radius.toFixed(5) : order.target),
      };
    },
    ({ draft, key }) => {
      showDraft(draft);
      // A running clock repaints the chart by itself. A held one must be told.
      if (key === drawn) return;
      drawn = key;
      props.deck.repaint?.();
    },
  );
  // Waiting for the commander to point at the fleet chart.
  const [aiming, setAiming] = createSignal(false);
  function point(on: boolean) {
    setAiming(on);
    props.deck.armAim?.(on);
    if (on && !props.deck.charting()) props.deck.chart();
  }
  // Pointing belongs to an open Helm. It ends when Helm is put away.
  createEffect(
    () => station() === 'helm',
    (helm) => {
      if (!helm) point(false);
    },
  );
  // Where the commander would send Aurora herself: a ship or a station of
  // the ring, by its chart key. Her Helm quotes the flight and flies it.
  const [bound, setBound] = createSignal<string>();
  const [passage, setPassage] = createSignal<PassageQuote>();
  // The quote is for a flight that leaves now, and solving it is real work.
  // It is asked when she is pointed somewhere, and again as the clock runs,
  // never as a part of drawing the column.
  const sound = (to: string) => setPassage(props.deck.passage?.quote(to));
  createEffect(
    () => bound(),
    (to) => {
      if (!to) return;
      const timer = setInterval(() => sound(to), 5000);
      return () => clearInterval(timer);
    },
  );
  function send(to: string) {
    if (props.deck.passage?.review?.(to)) return;
    setBound(to);
    sound(to);
    // Taking her in hand shows her up close. The flight is judged on the
    // chart, so a chart that is open stays as it is.
    if (selected().authority !== 'flagship') props.deck.flagship(!props.deck.charting());
    showSection('helm');
  }
  function belay() {
    setBound(undefined);
    setPassage(undefined);
  }
  function fly() {
    const to = bound();
    if (!to || !props.deck.passage) return;
    const refused = props.deck.passage.fly(to);
    if (refused) {
      sound(to);
      return tell(refused);
    }
    const name = passage()?.name;
    belay();
    tell('Aurora is away' + (name ? ' to ' + name : ''), true);
  }
  // A reply to your own hand. `logged` puts one that is news on record too.
  const tell = (text: string, logged = false) => {
    const notice: Notice = { id: ++noticeCount, hull: selected().id, text, keep: true, roster: true };
    setNotices((list) => newest([...list.filter((item) => !item.roster), notice]));
    setSaid(text);
    if (logged) record([{ ...notice, roster: false }]);
    expire(notice.id, 7);
  };
  // An aim on the chart drafts the order at the Helm of the hull in hand: a
  // ship or a station to meet, or the orbit through the point to hold.
  function take(aim: ChartAim) {
    setAiming(false);
    const here = selected();
    // Aurora flies herself: to a ship or a station, on her own drive.
    if (here.authority === 'flagship' && props.deck.passage) {
      if (aim.id && /^(fleet|station)\//.test(aim.id)) return send(aim.id);
      return tell('Point at a ship or a station for Aurora to fly to');
    }
    if (!commandable(here))
      return tell(
        here.authority === 'flagship'
          ? 'Take a ship under your flag in hand to order her from the chart'
          : here.name + ' takes no orders from you. Take a ship under your flag in hand',
      );
    showSection('helm');
    // Between burns she is committed. Her Helm says until when.
    if (phaseOf(here) === 'transfer') return;
    const order = aimedOrder(aim, here.id, (id) => !!chart(id));
    if (!order) return tell('The orbits are edge-on from here. Tilt the chart to point at one');
    setDrafts({
      ...drafts(),
      [here.id]:
        order.kind === 'rendezvous'
          ? { kind: 'rendezvous', target: order.target }
          : { kind: 'orbit', altitude: Math.round(altitudeOf(order.radius) / 100) * 100 },
    });
  }
  // Her order on the chart of the whole orbit, or the hull herself again.
  const risk = () => props.deck.alarm?.() ?? riskNames[props.deck.watch?.()?.threat ?? 0];
  function watch() {
    if (!props.deck.charting()) return props.deck.chart();
    const ship = selected().capital;
    if (ship) props.deck.follow(ship);
    else props.deck.flagship();
  }
  // One button runs the clock to her next burn and stops it on the way.
  function chase(order: Standing) {
    if (running()) endRun();
    else runTo(order.hull, now() < order.depart ? order.depart : order.arrive);
  }
  const burn = (deltaV: number) => metres(deltaV) + ' · ' + span(deltaV / (selected().drive!.g * g0));
  // Where the vessel she is to meet is now, on her own orders or her chart.
  const meeting = (order: Order) => {
    if (order.kind !== 'rendezvous') return;
    version();
    const track = chart(order.target);
    const place = book.fix(order.target, now(), ring().period) ?? (track && fix(track, now(), ring().period));
    return place && { name: named(order.target), radius: place.radius, angle: place.angle };
  };
  const height = (radius: number) => km(altitudeOf(radius)) + ' km';
  const progress = (order: Standing) =>
    Math.min(1, Math.max(0, (now() - order.depart) / Math.max(1, order.arrive - order.depart)));

  const identity = () => (
    <div class="vc-kicker">
      <span class="vc-flag">{authorityNames[selected().authority]}</span>
      <Show when={selected().registry}>{(code) => <b>{code()}</b>}</Show>
      <span>{selected().kind}</span>
    </div>
  );
  const briefing = () => (
    <>
      <p class="vc-doing" data-phase={phaseOf(selected())}>
        <small>Order</small> {doing(selected())}
      </p>
      <Show when={props.deck.passage && selected().capital}>
        {(ship) => (
          <button
            class="vc-order vc-send"
            title={'Aurora flies to ' + selected().name + ' on her own drive and keeps company astern of her'}
            onClick={() => send(fleetKey(ship()))}
          >
            <Glyph name="rocket" size={15} />
            <span>Fly Aurora to her</span>
            <em>{s().passage?.to === fleetKey(ship()) ? (s().passage!.state === 'keeping' ? 'In company' : 'Under way') : 'Quote'}</em>
          </button>
        )}
      </Show>
      <div class="vc-readings">
        <For each={readings()} keyed={false}>
          {(reading) => (
            <Show
              when={reading().run}
              fallback={
                <div data-alert={reading().alert}>
                  <small>{reading().name}</small>
                  {reading().value} <em>{reading().unit}</em>
                </div>
              }
            >
              <button data-alert={reading().alert} onClick={() => reading().run?.()}>
                <small>{reading().name}</small>
                {reading().value} <em>{reading().unit}</em>
              </button>
            </Show>
          )}
        </For>
      </div>
    </>
  );
  useDeckWord('section', section);
  useDeckWord('aiming', aiming);
  return (
    <section
      ref={(el) => (column = el)}
      class="vc"
      aria-label={props.admiral ? 'Fleet command' : 'Vessel command'}
      data-authority={selected().authority}
      data-open={!!section()}
      data-station={station()}
      data-aiming={aiming()}
    >
      {/* The tab names the vessel in hand. */}
      <Title>
        {(props.admiral ? 'Admiral · ' : 'Vessel · ') + (selected().capital ? selected().name : 'UES Aurora') + ' · Void Mogul'}
      </Title>
      <header class="vc-id">
        <Show when={!props.onSection}>{identity()}</Show>
        {/* A button's contents are not headings to a screen reader. */}
        <h1 class="vc-heading">{selected().name}</h1>
        <button
          ref={(el) => (picker = el)}
          class="vc-pick"
          data-long={selected().name.length > 9}
          aria-controls="vc-fleet"
          aria-expanded={listing() ? 'true' : 'false'}
          aria-label={'Vessel · ' + selected().name + ' · Choose vessel'}
          aria-keyshortcuts="V"
          title="Choose the vessel you command (V) · [ and ] step through the fleet"
          onClick={() => list(tab())}
        >
          <Show when={props.onSection}>
            <span class="am-registry">
              Admiral
              <Show when={selected().registry}>{(code) => <span> <b>/</b> {code()}</span>}</Show>
            </span>
          </Show>
          <strong>{selected().name}</strong>
          <span class="vc-count">
            <Glyph name="down" size={14} /> <Show when={!props.onSection}>{roster.length}</Show>
          </span>
        </button>
        <p class="vc-where">
          <span class="vc-berth">
            <Show when={selected().capital} fallback={brief(selected())}>
              {ring().host.name} orbit · {brief(selected())}
            </Show>
          </span>
          {/* The watch is Aurora's own. Another hull in hand says nothing of it. */}
          <Show when={!selected().capital && props.deck.watch?.()}>
            {(watch) => (
              <span class="vc-watch" data-threat={props.deck.alarm?.() ? 3 : watch().threat} title={watch().detail}>
                <Show when={props.onWatch} fallback={watch().title}>
                  <button
                    class="vc-watch-link"
                    aria-label={followedPatrol() ? 'View intercept for ' + followedPatrol()!.ship.name :
                      'Threats · ' + risk() + ' · ' + watch().title}
                    onClick={() => props.onWatch?.()}
                  >
                    <Glyph name="radar" size={14} />
                    {followedPatrol() ? followedPatrol()!.ship.name + ' · Intercept' : 'Threats · ' + risk()}
                  </button>
                </Show>
                <Show when={!props.onWatch && watch().standing}>{(state) => <em>{standings[state()].name}</em>}</Show>
              </span>
            )}
          </Show>
        </p>
        {/* A signal takes the line for a moment. The log keeps it. */}
        <Show when={word()}>
          {(notice) => (
            <button
              class="vc-word"
              data-notice={notice().id}
              title={leads(notice())}
              onClick={() => answer(notice())}
            >
              <span>{notice().text}</span>
            </button>
          )}
        </Show>
        <Show when={!props.onSection}>{briefing()}</Show>
      </header>

      <div class="vc-stations" role="group" aria-label="Bridge stations">
        <For each={stations()} keyed={false}>
          {(item, index) => (
            <button
              aria-label={item().name}
              aria-pressed={station() === item().key ? 'true' : 'false'}
              aria-keyshortcuts={String(index + 1)}
              data-ready={item().ready}
              title={item().name + ' · ' + item().note + ' (' + (index + 1) + ')'}
              onClick={() => open(item().key)}
            >
              <Glyph name={glyphs[item().key]} size={16} />
              <span>{item().name}</span>
            </button>
          )}
        </For>
      </div>

      {/* Always in the page, so a screen reader hears the first notice too. */}
      <p class="vc-said" role="status">
        {said()}
      </p>
      {/* The Admiral reads these on the line under her name and in the signals log. */}
      <Show when={!props.onSection}>
        <div class="vc-notices">
          <For each={notices().slice(-noticeRoom)}>
            {(notice) => (
              <button
                data-notice={notice.id}
                title={leads(notice)}
                onClick={() => answer(notice)}
              >
                <span>{notice.text}</span>
                <Glyph name="right" size={14} />
              </button>
            )}
          </For>
        </div>
      </Show>

      <Show when={aiming()}>
        <button class="vc-aiming" title="Stop pointing (Esc)" onClick={() => point(false)}>
          <Glyph name="focus" size={15} />
          <span>
            {selected().authority === 'flagship'
              ? 'Tap a ship or a station for Aurora to fly to'
              : 'Tap a ship or a station to meet, or open space for an orbit'}
          </span>
          <em>Cancel</em>
        </button>
      </Show>

      <Show when={props.admiral && (props.onSection ? section() === 'fleet' : !section())}>
        <div class="vc-board" role="group" aria-label="Your command">
          <div class="vc-board-head">
            <b>Your command</b>
            <Show when={props.onSection}>
              <button aria-label={'Vessels, ' + roster.length} title="Vessels" onClick={() => list('vessels')}>
                <Glyph name="fleet" size={16} /><span>Vessels</span> <em>{roster.length}</em>
              </button>
            </Show>
            <button aria-label={'Orders, ' + orderCount()} aria-keyshortcuts="O" title="Orders given this flight (O)" onClick={() => list('orders')}>
              <Glyph name="jobs" size={16} /><span>Orders</span> <em>{orderCount()}</em>
            </button>
            <button
              data-unread={unread() > 0}
              aria-label={'Signals, ' + (unread() || signals().length)}
              title="What the fleet reported this flight"
              onClick={() => list('signals')}
            >
              <Glyph name="signal" size={16} /><span>Signals</span> <em>{unread() || signals().length}</em>
            </button>
            <Show when={props.onSection}>
              <button aria-label="Close fleet" onClick={close}><Glyph name="close" /></button>
            </Show>
          </div>
          <Show when={props.force}>
            {(force) => (
              <button
                class="vc-order vc-force"
                title="Her formation, and who guards what"
                onClick={() => force().open()}
              >
                <Glyph name="fleet" size={16} />
                <span>Task force</span>
                <em>{force().note}</em>
                <Glyph name="right" size={14} />
              </button>
            )}
          </Show>
          <For each={command}>
            {(vessel) => (
              <button
                class="vc-board-row"
                aria-pressed={selected() === vessel ? 'true' : 'false'}
                data-phase={commandable(vessel) ? phaseOf(vessel) : undefined}
                disabled={!!patrolOf(vessel) && !props.onIntercept}
                title={
                  patrolOf(vessel)
                    ? doing(vessel)
                    : selected() === vessel
                      ? vessel.name + ' is in hand'
                      : 'Take ' + vessel.name + ' in hand. The chart follows her'
                }
                onClick={() => pick(vessel)}
              >
                <i style={{ background: '#' + vessel.color.toString(16).padStart(6, '0') }} />
                <span>
                  <b>{vessel.name}</b>
                  <em>{doing(vessel)}</em>
                </span>
                <span class="vc-row-state">
                  {brief(vessel).split(' · ')[0]}
                  <Show when={left(vessel) ?? brief(vessel).split(' · ')[1]}>{(text) => <em>{text()}</em>}</Show>
                </span>
              </button>
            )}
          </For>
          <Show when={nextBurn()}>
            {(next) => (
              <button
                class="vc-order"
                data-running={running()}
                disabled={!!stalled()}
                title={stalled() ?? 'The whole fleet shares this clock'}
                onClick={() => (running() ? endRun() : runTo(next().hull, next().time))}
              >
                <Glyph name="clockwise" size={16} />
                <span>{running() ? 'Stop the clock run' : 'Run to ' + named(next().hull) + '’s burn'}</span>
                <em>{running() ? rateLabel(s().rate) : 'in ' + span(next().time - now())}</em>
              </button>
            )}
          </Show>
          <Show when={props.deck.charting() && commandable(selected()) && phaseOf(selected()) !== 'transfer'}>
            <p class="vc-board-hint">
              <span class="vc-by-mouse">Right-click the chart</span>
              <span class="vc-by-touch">Open Bridge → Helm and point on the chart</span> to order {selected().name}: a ship
              or a station to meet, open space for an orbit.
            </p>
          </Show>
          <Show when={props.deck.charting() && selected().authority === 'flagship' && props.deck.passage}>
            <p class="vc-board-hint">
              <span class="vc-by-mouse">Right-click a ship or a station on the chart to fly Aurora there.</span>
              <span class="vc-by-touch">Tap a ship or station on the chart to review a flight.</span>
            </p>
          </Show>
        </div>
      </Show>

      <Show when={listing()}>
        <div class="vc-sheet">
          <Show when={props.onSection}>
            <div class="vc-panel-head">
              <button aria-label="Your command" onClick={() => showSection('fleet')}><Glyph name="left" /></button>
              <b>Fleet</b><span />
              <button aria-label="Close fleet" onClick={close}><Glyph name="close" /></button>
            </div>
          </Show>
          <div class="vc-kinds" role="tablist" aria-label="Fleet">
            <button
              id="vc-tab-vessels"
              role="tab"
              aria-controls="vc-fleet"
              aria-selected={tab() === 'vessels' ? 'true' : 'false'}
              onClick={() => setTab('vessels')}
            >
              Vessels <em>{roster.length}</em>
            </button>
            <button
              id="vc-tab-orders"
              role="tab"
              aria-controls="vc-fleet"
              aria-selected={tab() === 'orders' ? 'true' : 'false'}
              aria-keyshortcuts="O"
              title="Orders given this flight (O)"
              onClick={() => setTab('orders')}
            >
              Orders <em>{orderCount()}</em>
            </button>
            <button
              id="vc-tab-signals"
              role="tab"
              aria-controls="vc-signals"
              aria-selected={tab() === 'signals' ? 'true' : 'false'}
              data-unread={unread() > 0}
              title="What the fleet reported this flight"
              onClick={() => setTab('signals')}
            >
              Signals <em>{unread() || signals().length}</em>
            </button>
          </div>
          <div id="vc-fleet" role="tabpanel" aria-labelledby={'vc-tab-' + tab()} hidden={tab() === 'signals'}>
            <Show
              when={tab() === 'vessels'}
              fallback={
                <div class="vc-log">
                  <Show when={nextBurn()}>
                    {(next) => (
                      <>
                        <button
                          class="vc-order"
                          data-running={running()}
                          disabled={!!stalled()}
                          title={stalled() ?? 'The whole fleet shares this clock'}
                          onClick={() => (running() ? endRun() : runTo(next().hull, next().time))}
                        >
                          <Glyph name="clockwise" size={16} />
                          <span>{running() ? 'Stop the clock run' : 'Run to ' + named(next().hull) + '’s burn'}</span>
                          <em>{running() ? rateLabel(s().rate) : 'in ' + span(next().time - now())}</em>
                        </button>
                        <Show when={!running() && (stalled() || forfeits())}>
                          <p class="vc-hint">{stalled() ?? 'Starting the clock drops Aurora’s plotted course'}.</p>
                        </Show>
                      </>
                    )}
                  </Show>
                  <button
                    class="vc-order"
                    title="Every order in flight on the chart of Earth orbit. The vessel in hand stays in hand"
                    onClick={() => {
                      close();
                      watch();
                    }}
                  >
                    <Glyph name={props.deck.charting() ? 'focus' : 'orbit'} size={16} />
                    <span>{props.deck.charting() ? 'See her up close' : 'Fleet chart'}</span>
                    <em>{props.deck.charting() ? selected().name : nextBurn() ? 'Orders in flight' : 'Earth orbit'}</em>
                  </button>
                  <Show
                    when={orderCount()}
                    fallback={<p class="vc-closed">No orders yet. Pick a vessel under your flag and open Helm.</p>}
                  >
                    <div role="list" aria-label="Orders given this flight">
                      <For each={s().patrols} keyed={false}>
                        {(mission) => (
                          <div class="vc-entry" role="listitem">
                            <button disabled={!props.onIntercept} onClick={() => props.onIntercept?.(mission())}>
                              <b>{mission().ship.name}</b>
                              <span>Intercept {mission().order.name}</span>
                              <em>{mission().station ? 'Join battle' : mission().phase}</em>
                              <small>
                                {s().orbitFor(mission().order.world).host.name}
                                {mission().remaining ? ' · ' + span(mission().remaining) : ' · On station'}
                              </small>
                            </button>
                          </div>
                        )}
                      </For>
                      <For each={log()} keyed={false}>
                        {(entry) => (
                          <div class="vc-entry" role="listitem" data-state={entry().state}>
                            <button title={'Open ' + named(entry().hull) + '’s Helm'} onClick={() => attend(entry().hull)}>
                              <b>{named(entry().hull)}</b>
                              <span>
                                {entry().order.kind === 'orbit' ? 'Orbit ' : 'Meet '}
                                {goal(entry().order)}
                              </span>
                              <em>{outcome(entry())}</em>
                              <small>
                                {metres(totalDeltaV(entry()))} · {between(entry().depart, entry().arrive).replace(' UTC', '')}
                                <Show when={entry().supplied !== undefined}> · resupplied</Show>
                              </small>
                            </button>
                            <Show when={entry().state === 'waiting'}>
                              <button
                                class="vc-withdraw"
                                aria-label={'Withdraw ' + named(entry().hull) + '’s order'}
                                onClick={() => withdraw(entry().hull)}
                              >
                                Withdraw
                              </button>
                            </Show>
                          </div>
                        )}
                      </For>
                    </div>
                  </Show>
                </div>
              }
            >
              <div class="vc-roster" role="listbox" aria-label="Vessels" onKeyDown={rove}>
                <For each={groups}>
                  {(authority) => (
                    <Show when={roster.some((vessel) => vessel.authority === authority)}>
                      <div role="group" aria-label={authorityNames[authority]}>
                        <small aria-hidden="true">{authorityNames[authority]}</small>
                        <For each={roster.filter((vessel) => vessel.authority === authority)}>
                          {(vessel) => (
                            <button
                              role="option"
                              aria-selected={selected() === vessel ? 'true' : 'false'}
                              tabindex={selected() === vessel ? 0 : -1}
                              data-authority={vessel.authority}
                              onClick={() => pick(vessel)}
                            >
                              <i style={{ background: '#' + vessel.color.toString(16).padStart(6, '0') }} />
                              <span>
                                <b>{vessel.name}</b>
                                <em>{vessel.kind}</em>
                              </span>
                              <span class="vc-row-state">
                                {brief(vessel)}
                                <Show when={chip(vessel)}>{(text) => <em>{text()}</em>}</Show>
                              </span>
                            </button>
                          )}
                        </For>
                      </div>
                    </Show>
                  )}
                </For>
              </div>
            </Show>
          </div>
          <Show when={tab() === 'signals'}>
            <div id="vc-signals" class="vc-log" role="tabpanel" aria-labelledby="vc-tab-signals">
              <Show
                when={signals().length}
                fallback={
                  <p class="vc-closed">
                    No signals yet. Burns made, orders completed and tracks won or lost are logged here.
                  </p>
                }
              >
                <div role="list" aria-label="Signals this flight">
                  <For each={signals().toReversed()}>
                    {(signal) => (
                      <div
                        class="vc-entry vc-signal"
                        role="listitem"
                        data-quiet={signal.quiet}
                        data-alert={signal.alert}
                      >
                        <button title={leads(signal)} onClick={() => attend(signal.hull, signal.station)}>
                          <small>{clock(signal.at).replace(' UTC', '')}</small>
                          <span>{signal.text}</span>
                        </button>
                      </div>
                    )}
                  </For>
                </div>
              </Show>
            </div>
          </Show>
        </div>
      </Show>

      <Show when={stations().find((item) => item.key === station())}>
        {(open) => (
          <div class="vc-sheet vc-panel" role="group" aria-label={open().name + ' orders'}>
            <div class="vc-panel-head">
              <Show when={props.admiral}>
                <PanelMark>
                  <Glyph name={glyphs[open().key]} size={18} />
                </PanelMark>
              </Show>
              <b>{open().name}</b>
              <span>{open().note}</span>
              <button aria-label={'Close ' + open().name} onClick={close}>
                <Glyph name="close" size={15} />
              </button>
            </div>
            <Show when={props.onSection && station() === 'helm'}>
              <details class="vc-inset">
                <summary>Ship and bridge details</summary>
                <div class="am-briefing">
                  {identity()}
                  {briefing()}
                </div>
                <Show when={props.onCrew}>
                  <button class="vc-order" onClick={() => props.onCrew?.()}>
                    <Glyph name="compass" size={16} /><span>Bridge crew</span><em>Six stations</em>
                  </button>
                </Show>
              </details>
            </Show>
            <Show
              when={open().ready}
              fallback={
                <>
                  <p class="vc-closed">{open().advice ?? open().note + '.'}</p>
                  <Show when={open().turn}>
                    {(turn) => (
                      <button class="vc-order" onClick={() => showSection(turn())}>
                        <Glyph name={glyphs[turn()]} size={15} />
                        <span>Who can reach her</span>
                        <em>{stations().find((item) => item.key === turn())?.name}</em>
                      </button>
                    )}
                  </Show>
                </>
              }
            >
              <Show when={selected().authority === 'flagship' && open().key === 'helm' && passage()}>
                {(quote) => (
                  <div class="vc-picture vc-passage" role="group" aria-label={'Fly to ' + (quote().name ?? 'the contact')}>
                    <small>Fly to · {quote().name ?? 'the contact'}</small>
                    <Show
                      when={quote().ok && (quote() as PassageQuote & { ok: true })}
                      fallback={<p class="vc-refused">{(quote() as { reason: string }).reason}.</p>}
                    >
                      {(flight) => (
                        <dl class="vc-quote">
                          <dt>Burn</dt>
                          <dd>
                            {flight().wait < 1 ? 'Now' : 'In ' + span(flight().wait)}
                            <Show when={flight().wait >= 1}>
                              <em>{ring().host.name} is in the way until then</em>
                            </Show>
                            <Show when={flight().legs.length > 1}>
                              <em>
                                {flight().legs.length} legs round {ring().host.name}
                              </em>
                            </Show>
                          </dd>
                          <dt>Burns</dt>
                          <dd>
                            {metres(flight().deltaV)}
                            <em>
                              {km(flight().fuel)} kg of fuel · up to {flight().legs[0].drive} G
                            </em>
                          </dd>
                          <dt>There</dt>
                          <dd>
                            In {span(flight().seconds)} <em>{clock(now() + flight().seconds)}</em>
                          </dd>
                        </dl>
                      )}
                    </Show>
                    <button class="vc-commit" disabled={!quote().ok} onClick={fly}>
                      {quote().ok ? 'Fly to ' + quote().name : 'No flight'}
                      <Glyph name="right" size={16} />
                    </button>
                    <button class="vc-order" onClick={belay}>
                      <Glyph name="close" size={15} />
                      <span>Put the flight away</span>
                      <em>Belay</em>
                    </button>
                  </div>
                )}
              </Show>
              <Show when={selected().authority === 'flagship'}>
                <For each={props.deck.orders(open().key)} keyed={false}>
                  {(order) => (
                    <Show
                      when={order().href}
                      fallback={
                        <button
                          class="vc-order"
                          disabled={!!order().hold}
                          aria-pressed={order().on === undefined ? undefined : order().on ? 'true' : 'false'}
                          onClick={() => give(order())}
                        >
                          <Glyph name={order().glyph} size={16} />
                          <span>{order().name}</span>
                          <em data-hold={!!order().hold}>{order().hold ?? order().state}</em>
                        </button>
                      }
                    >
                      {(href) => (
                        <a class="vc-order" href={href()}>
                          <Glyph name={order().glyph} size={16} />
                          <span>{order().name}</span>
                          <em>{order().state}</em>
                        </a>
                      )}
                    </Show>
                  )}
                </For>
              </Show>
              <Show when={selected().capital}>
                {(ship) => (
                  <Show
                    when={open().key === 'helm'}
                    fallback={
                      <>
                        <p class="vc-role">{selected().role}</p>
                        <Show when={open().key === 'tactical'}>
                          <Show when={sensed().length}>
                            <div
                              class="vc-picture"
                              role="group"
                              aria-label={commandable(selected()) ? 'Emissions' : 'Sensor picture'}
                            >
                              <small>{commandable(selected()) ? 'Emissions' : 'Sensor picture'}</small>
                              <Show when={commandable(selected())}>
                                <div class="vc-kinds vc-postures" role="group" aria-label="Emissions order">
                                  <For each={postures}>
                                    {(order) => (
                                      <button
                                        aria-pressed={posture() === order ? 'true' : 'false'}
                                        disabled={!!blocked()}
                                        title={blocked() ?? postureNotes[order]}
                                        onClick={() => emit(order)}
                                      >
                                        {postureNames[order]}
                                      </button>
                                    )}
                                  </For>
                                </div>
                              </Show>
                              <dl class="vc-card vc-senses">
                                <For each={sensed()} keyed={false}>
                                  {(row) => (
                                    <>
                                      <dt>{row().name}</dt>
                                      <dd data-alert={row().alert}>{row().value}</dd>
                                    </>
                                  )}
                                </For>
                              </dl>
                              <div class="vc-layers" role="group" aria-label="Show on the fleet chart">
                                <span>On the chart</span>
                                <For each={layerKeys}>
                                  {(layer) => (
                                    <button
                                      data-layer={layer}
                                      aria-pressed={layers()[layer] ? 'true' : 'false'}
                                      title={'Draw ' + sensorLayerNames[layer].toLowerCase() + ' on the fleet chart'}
                                      onClick={() => show(layer)}
                                    >
                                      {sensorLayerNames[layer]}
                                    </button>
                                  )}
                                </For>
                              </div>
                            </div>
                          </Show>
                          <Picture
                            label={commandable(selected()) ? 'Nearest contacts' : 'Who can reach her'}
                            lines={picture()}
                          />
                          <button
                            class="vc-order"
                            disabled={!able().length || !!blocked()}
                            title={
                              blocked() ??
                              'Order every ship under your flag that can go to meet ' +
                                selected().name +
                                '. Each order can be withdrawn until its first burn'
                            }
                            onClick={muster}
                          >
                            <Glyph name="flag" size={16} />
                            <span>Form the fleet on her</span>
                            <em>
                              {able().length
                                ? able().length + (able().length === 1 ? ' ship can go' : ' ships can go')
                                : 'No ship can go'}
                            </em>
                          </button>
                        </Show>
                        <Show when={open().key === 'port'}>
                          <Show when={call()}>
                            {(berth) => (
                              <div class="vc-picture" role="group" aria-label={berth().label}>
                                <small>{berth().label}</small>
                                <Show when={berth().alongside} fallback={<p class="vc-closed">{berth().note}</p>}>
                                  <button
                                    class="vc-order"
                                    disabled={!(berth().short! > 0) || !!blocked()}
                                    title={blocked() ?? 'Fill her orbit reserve at the station'}
                                    onClick={resupply}
                                  >
                                    <Glyph name="station" size={16} />
                                    <span>Take on reaction mass</span>
                                    <em>{berth().short! > 0 ? 'Restores ' + metres(berth().short!) : 'Reserve is full'}</em>
                                  </button>
                                  <Show when={berth().supplied !== undefined}>
                                    <p class="vc-hint" data-good>
                                      Took on reaction mass at {clock(berth().supplied!)}.
                                    </p>
                                  </Show>
                                </Show>
                              </div>
                            )}
                          </Show>
                          <Show when={supply().length}>
                            <div
                              class="vc-picture"
                              role="group"
                              aria-label={selected().tender ? 'Ships in company' : 'Tender in company'}
                            >
                              <small>{selected().tender ? 'Ships in company' : 'Tender in company'}</small>
                              <For each={supply()} keyed={false}>
                                {(line) => (
                                  <button
                                    class="vc-order"
                                    disabled={!(line().amount > 0) || !!blocked()}
                                    title={blocked() ?? 'From ' + line().giver.name + '’s own reserve, km/s for km/s'}
                                    onClick={() => replenish(line())}
                                  >
                                    <Glyph name="station" size={16} />
                                    <span>{selected().tender ? 'Give reaction mass' : 'Take on reaction mass'}</span>
                                    <em>{line().note}</em>
                                  </button>
                                )}
                              </For>
                            </div>
                          </Show>
                          <Show when={selected().tender && !supply().length}>
                            <p class="vc-closed">
                              She is the fleet’s tender. A ship in company with her takes reaction mass from her
                              reserve.
                            </p>
                          </Show>
                          <Picture label="Fleet tender" lines={tenders()} />
                          <Picture label="Stations of the ring" lines={calls()} />
                        </Show>
                        <Show when={open().key === 'systems'}>
                          <dl class="vc-card">
                            <For each={card()} keyed={false}>
                              {(row) => (
                                <>
                                  <dt>{row()[0]}</dt>
                                  <dd>{row()[1]}</dd>
                                </>
                              )}
                            </For>
                          </dl>
                        </Show>
                        <button class="vc-order" onClick={() => props.deck.inspect(ship())}>
                          <Glyph name="focus" size={16} />
                          <span>Inspect her in 3D</span>
                          <em>Model</em>
                        </button>
                        <a class="vc-order" href={(props.referencePage ?? entryLink)(ship().hull)}>
                          <Glyph name="book" size={16} />
                          <span>Encyclopedia</span>
                          <em>{km(selected().metres)} m</em>
                        </a>
                      </>
                    }
                  >
                    <Show when={standing(selected())}>
                      {(order) => (
                        <div class="vc-standing" data-phase={phaseOf(selected())}>
                          <small>
                            {order().order.kind === 'orbit' ? 'Change orbit' : 'Rendezvous'} · {goal(order().order)}
                          </small>
                          <Show
                            when={phaseOf(selected()) !== 'arrived'}
                            fallback={
                              <p>
                                Done at {clock(order().arrive)}.
                                <Show when={order().order.kind === 'rendezvous' && !company(selected())}>
                                  {' ' + goal(order().order)} has since moved on.
                                </Show>
                              </p>
                            }
                          >
                            <p>
                              <Show
                                when={phaseOf(selected()) === 'waiting'}
                                fallback={'Between burns. Second burn at ' + clock(order().arrive)}
                              >
                                <Show
                                  when={now() < order().depart}
                                  fallback="First burn due. She makes it when the clock runs"
                                >
                                  Waiting for the window. First burn at {clock(order().depart)}
                                </Show>
                              </Show>
                            </p>
                            <Show when={order().revised !== undefined}>
                              <p class="vc-hint">
                                Planned again at {clock(order().revised!)} to follow {goal(order().order)}.
                              </p>
                            </Show>
                            <Show when={ahead()}>
                              {(line) => (
                                <p class="vc-hint" data-good={line().clear}>
                                  {line().text}
                                </p>
                              )}
                            </Show>
                            <details class="vc-inset">
                              <summary>Inspect orbit plot</summary>
                              <OrderPlot
                                plan={order()}
                                now={now()}
                                ring={ring().period}
                                host={ring().host.radiusKm / ring().radius}
                                name={selected().name}
                                height={height}
                                target={meeting(order().order)}
                              />
                            </details>
                            <i>
                              <b style={{ width: 100 * progress(order()) + '%' }} />
                            </i>
                            <button
                              class="vc-order"
                              data-running={running()}
                              disabled={!!stalled()}
                              title={stalled() ?? 'The whole fleet shares this clock'}
                              onClick={() => chase(order())}
                            >
                              <Glyph name="clockwise" size={16} />
                              <span>
                                <Show
                                  when={running()}
                                  fallback={'Run to ' + (now() < order().depart ? 'first burn' : 'second burn')}
                                >
                                  Stop the clock run
                                </Show>
                              </span>
                              <Show
                                when={!running() && s().paused}
                                fallback={
                                  <em>
                                    {running()
                                      ? rateLabel(s().rate)
                                      : 'in ' + span((now() < order().depart ? order().depart : order().arrive) - now())}
                                  </em>
                                }
                              >
                                <em data-hold="true">Clock held</em>
                              </Show>
                            </button>
                            <Show when={!running() && (stalled() || forfeits())}>
                              <p class="vc-hint">{stalled() ?? 'Starting the clock drops Aurora’s plotted course'}.</p>
                            </Show>
                            <Show when={phaseOf(selected()) === 'waiting'}>
                              <button class="vc-order" onClick={() => withdraw(selected().id)}>
                                <Glyph name="close" size={16} />
                                <span>Withdraw order</span>
                                <em>Refunds {metres(totalDeltaV(order()))}</em>
                              </button>
                            </Show>
                          </Show>
                          <button
                            class="vc-order"
                            title="Her way there among the rest of the fleet, or the hull herself up close"
                            onClick={watch}
                          >
                            <Glyph name={props.deck.charting() ? 'focus' : 'orbit'} size={16} />
                            <span>{props.deck.charting() ? 'See her up close' : 'Watch on the fleet chart'}</span>
                            <em>{props.deck.charting() ? selected().name : 'Earth orbit'}</em>
                          </button>
                        </div>
                      )}
                    </Show>
                    <Show when={phaseOf(selected()) !== 'transfer'}>
                      <Show when={props.onSection && quote()}>
                        {(offer) => (
                          <div class="vc-review">
                            <Show when={offer().ok && (offer() as Plan)}
                              fallback={<p class="vc-refused">{(offer() as { reason: string }).reason}</p>}>
                              {(plan) => (
                                <>
                                  <p>
                                    <strong>{selected().name} → {goal(plan().order)}</strong>
                                    <span>{span(plan().arrive - now())} · Δv {metres(totalDeltaV(plan()))}</span>
                                  </p>
                                  <Show when={review.active() && !barred()} fallback={
                                    <button class="vc-commit" disabled={!!barred()} onClick={reviewFlight}>
                                      {barred() ?? 'Review order'}
                                    </button>
                                  }>
                                    <button class="vc-order" onClick={review.cancel}>Cancel review</button>
                                    <button class="vc-commit" onClick={review.confirm}>
                                      {phaseOf(selected()) === 'waiting' ? 'Replace order' : 'Give order'}
                                    </button>
                                  </Show>
                                </>
                              )}
                            </Show>
                          </div>
                        )}
                      </Show>
                      <div class="vc-kinds" role="group" aria-label="Order">
                        <button
                          aria-pressed={draft().kind === 'orbit' ? 'true' : 'false'}
                          onClick={() => compose({ kind: 'orbit' })}
                        >
                          <Glyph name="orbit" size={15} /> Change orbit
                        </button>
                        <button
                          aria-pressed={draft().kind === 'rendezvous' ? 'true' : 'false'}
                          onClick={() => compose({ kind: 'rendezvous' })}
                        >
                          <Glyph name="focus" size={15} /> Rendezvous
                        </button>
                      </div>
                      <Show when={props.deck.armAim}>
                        <button
                          class="vc-order vc-aim"
                          aria-pressed={aiming() ? 'true' : 'false'}
                          title="Point at a ship or a station to meet, or at open space for the orbit through it"
                          onClick={() => point(!aiming())}
                        >
                          <Glyph name="focus" size={16} />
                          <span>{aiming() ? 'Click the chart' : 'Point on the chart'}</span>
                          <em>
                            {aiming() ? 'Esc cancels' : props.deck.charting() ? 'or right-click it' : 'Opens it'}
                          </em>
                        </button>
                      </Show>
                      <Show
                        when={draft().kind === 'orbit'}
                        fallback={
                          <label class="vc-field">
                            <small>Meet</small>
                            <select value={target()} onChange={(event) => compose({ target: event.currentTarget.value })}>
                              <optgroup label="Ships">
                                <For each={targets()}>
                                  {(vessel) => (
                                    <option value={vessel.id}>
                                      {vessel.name} · {brief(vessel)}
                                    </option>
                                  )}
                                </For>
                              </optgroup>
                              <optgroup label="Stations of the ring">
                                <For each={berths}>{(berth) => <option value={berth.id}>{berth.name}</option>}</For>
                              </optgroup>
                            </select>
                          </label>
                        }
                      >
                        <label class="vc-field">
                          <small>
                            Altitude <b>{km(altitude())} km</b>
                          </small>
                          <input
                            type="range"
                            min={heights().min}
                            max={heights().max}
                            step="100"
                            value={altitude()}
                            onInput={(event) => compose({ altitude: Number(event.currentTarget.value) })}
                          />
                        </label>
                      </Show>
                      <Show when={quote()}>
                        {(plan) => (
                          <Show
                            when={plan().ok && (plan() as Plan)}
                            fallback={<Show when={!props.onSection}><p class="vc-refused">{(plan() as { reason: string }).reason}.</p></Show>}
                          >
                            {(flight) => (
                              <>
                                <Show when={phaseOf(selected()) !== 'waiting'}>
                                  <details class="vc-inset">
                                    <summary>Inspect orbit plot</summary>
                                    <OrderPlot
                                      plan={flight()}
                                      now={now()}
                                      ring={ring().period}
                                      host={ring().host.radiusKm / ring().radius}
                                      name={selected().name}
                                      height={height}
                                      target={meeting(flight().order)}
                                    />
                                  </details>
                                </Show>
                                <details class="vc-inset">
                                  <summary>Burn details</summary>
                                  <dl class="vc-quote">
                                    <dt>Burn 1</dt>
                                    <dd>
                                      {burn(flight().deltaV[0])}
                                      <em>
                                        {flight().depart - now() < 1
                                          ? 'now'
                                          : 'in ' + span(flight().depart - now()) + ' · ' + clock(flight().depart)}
                                      </em>
                                      <Show when={forecast()[0]}>
                                        {(seen) => <em data-seen={seen().state}>{seenNote(seen())}</em>}
                                      </Show>
                                    </dd>
                                    <dt>Coast</dt>
                                    <dd>
                                      {span(flight().arrive - flight().depart)}
                                      <Show when={lapsOf(flight().legs, ring().period)}>
                                        {(laps) => <em>{laps() === 1 ? '1 lap' : laps() + ' laps'} to close the gap</em>}
                                      </Show>
                                    </dd>
                                    <dt>Burn 2</dt>
                                    <dd>
                                      {burn(flight().deltaV[1])} <em>{clock(flight().arrive)}</em>
                                      <Show when={forecast()[1]}>
                                        {(seen) => <em data-seen={seen().state}>{seenNote(seen())}</em>}
                                      </Show>
                                    </dd>
                                    <dt>Total</dt>
                                    <dd>
                                      {metres(totalDeltaV(flight()))} <em>arrives in {span(flight().arrive - now())}</em>
                                    </dd>
                                  </dl>
                                </details>
                              </>
                            )}
                          </Show>
                        )}
                      </Show>
                      <Show when={!props.onSection}>
                        <button class="vc-commit" disabled={!quote()?.ok || !!barred()} title={barred()} onClick={commit}>
                          {barred() ?? (phaseOf(selected()) === 'waiting' ? 'Replace order' : 'Give order')}
                          <Glyph name="right" size={16} />
                        </button>
                      </Show>
                    </Show>
                  </Show>
                )}
              </Show>
            </Show>
          </div>
        )}
      </Show>
    </section>
  );
}
