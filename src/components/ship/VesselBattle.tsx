import type { DistanceUnit } from '~/lib/astro/admiral-distance';
import { salvo as salvoName } from '~/engine/battle-outlook';
import { Says, useDeckWord } from './deck-words';
import { TimeScale } from './FlightTime';
import { fighterGroups, fighterViews, flightSize } from '~/engine/fighter-command';
import type { Craft } from '~/engine/aurora/sortie';
import { orbitTrack } from '~/engine/orbit-track';
import { OrbitPlot } from './OrbitPlot';
import { BattleIcon, contactClass } from './BattleIcon';
import { capitals } from '~/engine/capital-table';
import { For, Show, createSignal, onSettled } from 'solid-js';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import type { Wing } from '~/lib/flight/aurora/grid';
import {
  VesselBattle,
  battleSubject,
  clock,
  isRound,
  type ContactPolicy,
  plotDistance,
  metresPerSecond,
  rangeTo,
  wreckLife,
  type BattleScenario,
  type FlagArmor,
  type Order,
  type Unit,
  type Wreck,
} from '~/engine/vessel-battle';
import { PracticeOrbit, practiceArmor } from '~/engine/practice-orbit';
import { AdmiralOrbit } from '~/engine/admiral-orbit';
import { engagementId, type Intercept } from '~/lib/vessel/orders';
import type { InterceptCommand } from '~/engine/fleet-intercepts';
import type { OrbitField } from '~/engine/orbit-field';
import type { Shell } from '~/engine/battle-weapons';
import { battleMission, liveMission } from '~/engine/battle-mission';
import { castOf, exerciseById, exerciseOf, exercises, listShips, nameShips, type PracticeLocation } from '~/engine/battle-scenarios';
import { raidStarts, type RaidStart } from '~/engine/raid-start';
import type { Fits } from '~/engine/battle-loadout';
import type { ReconKind, Recon } from '~/engine/battle-recon';
import { passiveRange, silentRange } from '~/lib/flight/ranges';
import type { TrackLayers, TrackSource } from '~/engine/battle-tracks';
import { canCommand, type Formation, type Instruction, type OrderQuote, type Pace } from '~/engine/fleet-orders';
import { spotName } from '~/engine/aurora/squadrons';
import type { BattleLayer } from '~/engine/vessel-battle-view';

export const admiralRates = [0.25, 1, 10, 60, 600];
// Running to the next event goes at the fastest rate.
const longestRate = 600;
// Next event stops just short of an impact or manoeuvre. Its readout
// skips events already inside that margin, just as the clock does.
const lead = (event: { kind: string }) => (event.kind === 'impact' ? 12 : 5);
const ahead = (event: { kind: string; time: number }, now: number) => event.time - lead(event) > now + 0.2;
export const orders = [
  { action: 'Missiles', name: 'Missiles', icon: 'rocket' },
  { action: 'Slugs', name: 'Railgun', icon: 'focus' },
  { action: 'Torpedoes', name: 'Torpedoes', icon: 'forward' },
  { action: 'Drones', name: 'Drones', icon: 'radar' },
  { action: 'Wing', name: 'Fighter', icon: 'ship' },
  { action: 'Evade', name: 'Evade', icon: 'evade' },
] as const;
const watchOrders = orders.filter(item => item.action === 'Wing' || item.action === 'Evade');
const shellsOf = ['Missiles', 'Slugs', 'Torpedoes', 'Drones'] as const;
const salvos = [1, 2, 4, 8];
// What Aurora has in her racks for a scenario: the load it is simulated with.
const drillRounds = { Missiles: 12, Torpedoes: 6 };
// A fight left to itself for longer than this is over one way or the other.
const longestAway = 6 * 3600;
/** Minutes and seconds, with hours once there are any. */
const health = (unit: Unit) => Math.ceil((100 * unit.hp) / unit.maxHp);
const callSign = (u: Unit) => (isRound(u) ? u.kind + ' ' + u.name : u.name);
// How each track is held, in the words of the plot.
export const sources: Record<TrackSource, string> = {
  Link: 'Fleet link',
  Radar: 'Radar',
  Signals: 'Signals',
  Heat: 'Heat only',
  Lost: 'Extrapolated',
  Unseen: 'Not found',
};
const trackKinds: { key: keyof TrackLayers; name: string; note: string }[] = [
  { key: 'ranges', name: 'Ranges', note: 'Selected ship’s weapons and point defense' },
  { key: 'coverage', name: 'Coverage', note: 'Radar or passive reach against a frigate' },
  { key: 'sources', name: 'Sources', note: 'Which observer holds the track' },
  { key: 'history', name: 'History', note: 'Where each contact has been' },
  { key: 'forecast', name: 'Extrapolated', note: 'Its coast ahead, with time marks' },
  { key: 'possible', name: 'Possible', note: 'Everything its drive can reach' },
  { key: 'heat', name: 'Heat', note: 'Drive plumes, hot wakes, cold contacts' },
];

/** A quote in one line: how long, how much, and what is left. */
function priceOf(rows: OrderQuote[]) {
  const burning = rows.filter((r) => r.dv);
  if (!burning.length) return 'No burn needed';
  const seconds = Math.max(...burning.map((r) => r.seconds ?? 0));
  const dv = Math.max(...burning.map((r) => r.dv!));
  const short = burning.some((r) => (r.left ?? 0) < (r.exit ?? 0));
  const closing = Math.max(...burning.map((r) => r.closing ?? 0));
  return (
    clock(seconds) +
    ' · Δv ' +
    metresPerSecond(dv) +
    (closing > 1 ? ' · arrives at ' + metresPerSecond(closing) : '') +
    (short ? ' · Not enough to leave after' : '')
  );
}

// Publish immutable readings at instrument speed. The 3D view uses every tick.
function readings(game: VesselBattle, selection: number, salvo: number) {
  // A hull that has just been lost is still watched while it comes apart.
  const focus = game.get(selection) ?? game.wrecks.find((w) => w.unit.id === selection)?.unit ?? game.flag;
  const target = game.get(game.lock);
  const shooters = game.shooters;
  const crew = shooters.length ? shooters : [game.flag];
  const ammo = { ...game.ammo };
  const ready = { ...game.ready };
  const blocked: Partial<Record<Order, string>> = {};
  const fix = target && game.tracks.estimate(target);
  const away = (u: Unit) => (fix ? Math.hypot(...fix.position.map((x, i) => x - u.position[i])) : 0);
  const distance = target && Math.min(...crew.map(away));
  for (const action of shellsOf) {
    ammo[action] = crew.reduce((sum, u) => sum + (u.rack ?? game).ammo[action], 0);
    const reasons = crew.map((u) => game.blocked(u, target, action, false));
    const able = crew.filter((_, i) => !reasons[i]);
    if (!able.length) blocked[action] = reasons[0];
    ready[action] = able.length ? Math.min(...able.map((u) => (u.rack ?? game).ready[action])) : 0;
  }
  const quotes: Partial<Record<Shell, { seconds: number; chance: number; count: number }>> = {};
  if (target)
    for (const action of shellsOf) {
      const eligible = crew.filter((u) => !game.blocked(u, target, action, false));
      if (!eligible.length) continue;
      const count = eligible.reduce((n, ship) => n + Math.min(salvo, (ship.rack ?? game).ammo[action]), 0);
      quotes[action] = { ...game.quote(eligible[0], target, action, count, eligible.length), count };
    }
  // Distance to where the plot has her, and whether that plot is good enough
  // to make out her hull. A smudge of heat says nothing of either.
  const off = (u: Unit) => {
    const at = u.friendly ? u.position : game.tracks.estimate(u).position;
    return Math.hypot(...at.map((x, i) => x - game.flag.position[i]));
  };
  const clearly = (u: Unit) => u.friendly || game.tracks.stage(u, off(u)) === 'Solution';
  const to = focus.friendly || isRound(focus) ? game.get(focus.target) : undefined;
  const track = game.tracks.of(focus);
  const observedBy = (u: Unit) => {
    const fix = game.tracks.of(u);
    if (!fix || fix.source === 'Lost' || fix.source === 'Unseen') return '';
    const name = typeof fix.by === 'number' ? game.get(fix.by)?.name : fix.by;
    return fix.source + (name ? ' · ' + name : '');
  };
  const plot = target && game.tracks.of(target);
  const seconds = game.now;
  const events = game.outlook.events;
  const heat = Math.min(1.25, track?.heat ?? 0);
  return {
    orbit: orbitTrack(game.space, focus, game.origin),
    fleet: game.commands?.summary,
    result: game.result,
    report: battleMission(game),
    flagship: game.flag.name,
    flagId: game.flag.id,
    posture: game.flag.posture,
    deltaV: game.flag.deltaV,
    velocity: Math.hypot(...game.flag.velocity),
    intercept: game.intercept,
    outcome: game.outcome,
    attacking: !!shooters.length && shooters.every((u) => game.commands?.tasks.get(u.id)?.kind === 'Attack'),
    selection: shooters.length,
    source: plot && sources[plot.source],
    masked: !!fix && crew.every(ship => game.space.occluded(ship.position, fix.position, game.origin)),
    blocked,
    quotes,
    time: seconds,
    // What is coming, and what has happened, newest last.
    events: events.slice(0, 8),
    next: events.find(e => ahead(e, seconds)),
    log: game.log.slice(-40),
    evading: crew.every((u) => u.jink),
    start: game.start,
    exercise: exerciseOf(game.cast)?.name,
    protect: exerciseOf(game.cast)?.openingTarget,
    practice: game.orbit instanceof PracticeOrbit,
    elapsed: game.battleTime,
    shared: !!game.deck,
    operating: !!game.deck && game.operating,
    fighting: game.fighting,
    patrolling: game.patrolling,
    deployed: (game.deck?.active.length ?? 0) + game.units.filter(u => u.recon).length,
    recon: game.recon.available,
    gun: crew.length > 1 ? 'Guns' : game.battery(crew[0]).gun.label,
    gunner: crew.length > 1 ? crew.length + ' ships' : crew[0].name,
    gunnerIds: crew.map(u => u.id),
    reaches: Object.fromEntries(shellsOf.map(key => [key, Math.max(...crew.map(u => game.reach(u, key)))])),
    shuttles: game.deck?.available('petrels').length ?? 0,
    squadrons: game.deck?.squadrons,
    // How the wing is coming home: who is still in the pattern, whether the
    // apron is taking fighters, and who stands on it waiting for a lock.
    recovery: game.deck && {
      pattern: game.deck.pattern,
      apron: game.deck.apronOpen(),
      combat: game.deck.combat,
      hold: game.deck.recoveryHold,
      spots: game.deck.apron.spots.flatMap((spot) => {
        const craft = game.deck!.apron.holder(spot);
        return craft ? [spotName(spot) + ' · ' + craft.name] : [];
      }),
    },
    message: game.message,
    briefing: game.orbit instanceof PracticeOrbit && exerciseOf(game.cast)?.start === game.start
      ? game.scenario?.message : undefined,
    health: health(game.flag),
    raiders: game.targets.filter((u) => u.kind === 'Ship').length,
    unseen: game.targets.every((u) => u.kind !== 'Ship'),
    target: target && {
      id: target.id,
      name: target.name,
      hp: health(target),
      resolved: clearly(target),
      range: distance!,
      // How well she is placed, in metres.
      error: plot?.error ?? 0,
      stage: game.tracks.stage(target, distance!),
    },
    ammo,
    ready,
    focus: {
      id: focus.id,
      deck: !!focus.deck,
      returning: game.deck?.returning(focus),
      stage: focus.deck?.stage,
      name: callSign(focus),
      friendly: focus.friendly,
      kind: focus.kind,
      hp: isRound(focus) ? undefined : health(focus),
      to: to && { name: to.name, range: rangeTo(focus, to) },
      load: focus.load,
      dv: focus.friendly ? focus.deltaV : undefined,
      speed: Math.hypot(...(focus.friendly ? focus : game.tracks.estimate(focus)).velocity),
      heat,
      // Range at which this plume alone still gives a track.
      seen:
        focus.kind === 'Ship'
          ? 1000 * (focus.posture === 'silent' && !focus.load ? silentRange(focus.length) : passiveRange(focus.load))
          : 0,
      source: focus.friendly ? 'Link' : sources[track?.source ?? 'Unseen'],
      track: game.orbit?.track(focus, game.origin),
      flagship: focus === game.flag,
    },
    incoming: game.outlook.salvos(game.contacts.filter(u => !u.friendly && game.tracks.holds(u)))
      .filter(f => f.prey.friendly)
      .map(({ lead, prey, rounds, due }) => ({
        id: lead.id, kind: lead.kind, target: prey.id, name: prey.name, ids: rounds.map(r => r.id),
        label: salvoName(lead.kind, rounds.length), eta: Number.isFinite(due) ? due - game.now : undefined,
      })),
    contacts: game.contacts.map((u) => ({
      id: u.id,
      name: callSign(u),
      friendly: u.friendly,
      model: clearly(u) ? u.model : ('unknown' as const),
      kind: u.kind,
      squadron: u.deck?.seat?.squadron,
      hp: isRound(u) ? undefined : health(u),
      resolved: clearly(u),
      target: u.friendly || isRound(u) ? game.get(u.target)?.name : undefined,
      range: off(u),
      held: game.tracks.holds(u),
      stage: game.tracks.stage(u, off(u)),
      observer: observedBy(u),
      source: u.friendly ? undefined : sources[game.tracks.of(u)?.source ?? 'Unseen'],
    })),
  };
}

// Aurora's own damage model. Every hit on her is resolved against the grid
// she has at that instant, and her circuits set what the battle lets her do.
export interface BattleDamage {
  armor: FlagArmor;
  status: () => { hull: number; missiles: boolean; tubes: boolean; pointDefense: boolean; thrust: number };
  // A new fight opens: the least plating she can sail with.
  muster?: () => void;
  // The exercise is reset: the ship as she left the yard.
  refit?: () => void;
}

// The bridge owns the only frame loop. The camera can follow a contact
// or look elsewhere without changing the simulation clock.
export function createBattleControls(
  wake: () => void,
  frame: (wide: boolean, overview?: boolean) => void,
  wing: () => Wing,
  holdView: (() => void) | undefined,
  field: () => OrbitField,
  launchHold?: (craft: Craft) => string | undefined,
  // Aurora's magazines: what her ready racks hold as a fight opens, how far
  // her sensors reach, and where each round fired is struck off. Her wing
  // goes the same way: the fighters she has, and each one that is lost.
  magazine?: {
    fits?: () => Fits;
    recon?: Recon['rack'];
    kit: () => { Missiles: number; Torpedoes: number; reach: number };
    spend: (round: 'Missiles' | 'Torpedoes') => void;
    wing?: () => number;
    lose?: () => void;
  },
  damage?: BattleDamage,
  // Who a fight joined now brings besides the exercise's own: a raid's named
  // ships, and the ships that sail with her.
  cast?: () => BattleScenario | undefined,
  onContact?: (brief: boolean) => void,
) {
  let game: VesselBattle | undefined;
  // Tell the battle what her circuits allow and how much hull she has left.
  // A deployed ship fights under her own flag, and Aurora's state is not hers.
  function brief() {
    if (!game || !damage || game.intercept || exerciseOf(game.cast)) return;
    const { hull, ...ready } = damage.status();
    Object.assign(game.readiness, ready);
    game.setHull(hull);
  }
  const [armed, setArmed] = createSignal<'Move' | 'Attack'>();
  const [reconOrder, setReconOrder] = createSignal<ReconKind | 'Patrol'>();
  function arm(kind?: 'Move' | 'Attack', recon?: ReconKind | 'Patrol') {
    setReconOrder(recon);
    setArmed(kind);
    setDraft(undefined);
    wake();
  }
  let selected = 0,
    published = 0;
  const wreckSeen = new WeakMap<Wreck, number>();
  const [enabled, enable] = createSignal(false);
  const [data, setData] = createSignal<ReturnType<typeof readings>>();
  const hud = () => data()!;
  const [playing, run] = createSignal(false);
  const [advancing, setAdvancing] = createSignal(false);
  const [shotWatch, setShotWatch] = createSignal<Unit>();
  function toggleShotWatch() {
    if (!game?.fighting || game.intercept) return;
    setShotWatch(shotWatch() ? undefined : game.get(game.lock));
  }
  // Run on at the fastest rate and stop just short of the next thing that
  // is due, or at once when something nobody foresaw happens.
  function nextEvent() {
    if (!game || (game.result && !game.operating)) return;
    setAlert(undefined);
    run(!advancing());
    setAdvancing(!advancing());
    setNotice('');
    wake();
  }
  const sharedClock = () => !!data()?.operating;
  const [flight, setFlight] = createSignal<ReturnType<typeof fighterGroups> & { inspected?: number }>();
  const running = () => (enabled() || sharedClock()) && playing() && !flight();
  const status = () => {
    const { result, time, health } = hud();
    if (result) return health && hud().report.won ? 'Won' : 'Lost';
    return running() ? clock(time) : 'Paused';
  };
  const [speed, setSpeed] = createSignal(1);
  // The clock slows by itself for what has to be watched, and says why.
  const [careful, setCareful] = createSignal(true);
  const [units, setUnits] = createSignal<DistanceUnit>('auto');
  const [contactPolicy, setContactPolicy] = createSignal<ContactPolicy>('guided');
  const [warning, setAlert] = createSignal<{ ids: number[]; brief: boolean }>();
  const alert = () => warning()?.ids;
  const briefing = () => warning()?.brief ? warning()?.ids : undefined;
  const [inspected, inspect] = createSignal<number>();
  function overview() {
    if (!game) return;
    selected = game.flag.id;
    setSpectator(undefined);
    open(undefined);
    publish();
    frame(true, true);
  }
  // The air wing's controller hears of a contact on the radio. The clock comes
  // down to real time there and goes on, and the plot stays as it is.
  const [airDesk, setAirDesk] = createSignal(false);
  const [slowed, setSlowed] = createSignal(false);
  function callContacts(ids: number[]) {
    setAdvancing(false);
    // A fight still waits for a word from her before it begins.
    if (game!.battleTime < 1) run(false);
    const fresh = (u?: Unit) => !!u && !ids.includes(u.id);
    const more = game!.contacts.some(u => !u.friendly && isRound(u) && fresh(u));
    const news = !more || ids.some(id => !isRound(game!.get(id)!));
    if (news && speed() > 1) {
      setSpeed(1);
      setSlowed(true);
    }
    publish();
  }
  const framed = new WeakSet<VesselBattle>();
  function reportContacts(ids: number[]) {
    if (!game) return;
    ids = ids.filter(id => game?.get(id));
    if (!ids.length) return;
    if (airDesk()) return callContacts(ids);
    run(false);
    setAdvancing(false);
    // Warn of a launch without discarding the captain's plot or station.
    const brief = !enabled() || ids.some(id => {
      const unit = game?.get(id);
      return unit && !isRound(unit);
    });
    setAlert({ ids: [...ids], brief });
    const first = !framed.has(game);
    framed.add(game);
    if (!brief) {
      // A launcher may still be beyond our horizon. Frame that first
      // warning without resetting the station, selections or pending orders.
      if (first) {
        frame(true, true);
        onContact?.(false);
      }
      publish();
      return;
    }
    arm(undefined);
    inspect(undefined);
    enable(true);
    overview();
    onContact?.(true);
  }
  const [notice, setNotice] = createSignal('');
  const [salvo, setSalvo] = createSignal(4);
  let salvoSize = 4;
  let heard: string | undefined;
  const [draft, setDraft] = createSignal<{ order: Instruction; rows: OrderQuote[]; blocked: string; said?: string }>();
  const [drawer, open] = createSignal<'contacts' | 'target' | 'events' | 'scenarios'>();
  const [filter, setFilter] = createSignal('All');
  const [launch, setLaunch] = createSignal<number>();
  const [spectator, setSpectator] = createSignal<number>();
  function watch(id?: number) {
    setSpectator(id);
    wake();
  }
  const watched = () => battleSubject(hud().contacts, spectator() ?? hud().focus.id);

  function read(from: VesselBattle) {
    return readings(from, selected, salvoSize);
  }
  function publish() {
    if (game) setData(read(game));
    wake();
  }
  function briefFighter(id: number, inspected?: number) {
    if (!enabled() || !game?.commands || !game.fighting || game.result) return;
    const group = fighterGroups(game, id);
    if (group) {
      open(undefined);
      setFlight({ ...group, inspected });
      return flightSize(group, game.commands.selected);
    }
  }
  function dismissFlight() {
    setFlight(undefined);
    wake();
  }
  function select(ids: number[], additive = false, inspected?: number) {
    const keep = !additive && ids.length === 1 && briefFighter(ids[0], inspected);
    if (!keep) game?.commands?.select(ids, additive);
    arm(undefined);
    publish();
  }
  function pace(value: Pace) {
    if (game) game.commands.pace = value;
    publish();
  }
  /** What the selected ships send out and listen with. */
  function posture(value: NonNullable<Unit['posture']>) {
    if (!game) return;
    game.commit();
    for (const unit of game.commands.members) if (unit.kind === 'Ship') unit.posture = value;
    publish();
  }
  function plotted(order: Instruction): Instruction {
    const mode = reconOrder();
    if (mode === 'Patrol' && order.kind === 'Move') return { ...order, patrol: true };
    if ((mode === 'Scout' || mode === 'Sensor') && (order.kind === 'Move' || order.kind === 'Attack'))
      return { ...order, deploy: mode };
    return order;
  }
  /** The price of an order before it is given. */
  function quote(order?: Instruction) {
    wake();
    if (!game || !order || game.result) return setDraft(undefined);
    setDraft({ order, ...game.commands.quote(plotted(order)) });
  }
  /** The same on the line above the chart, for when the panel is shut or the
   * pointer is out on the chart. It says how to go on. */
  function ask(order: Instruction, how: 'Click' | 'Tap again') {
    if (!game || game.result) return;
    const priced = game.commands.quote(plotted(order));
    const mode = reconOrder();
    const what = mode === 'Scout' || mode === 'Sensor' ? 'launch ' + mode : mode === 'Patrol' ? 'patrol' :
      order.kind === 'Attack' && game.commands.members[0]?.recon ? 'shadow' : order.kind.toLowerCase();
    const said = priced.blocked || priceOf(priced.rows) + ' · ' + how + ' to ' + what;
    setDraft({ order, ...priced, said });
    wake();
  }
  const asked = (order: Instruction) => {
    const last = draft()?.order;
    return last?.kind === order.kind && (order.kind !== 'Attack' || (last as typeof order).target === order.target);
  };
  function formation(value: Formation) {
    if (game?.commands) game.commands.formation = value;
    publish();
  }
  function issue(order: Instruction) {
    if (!game?.commands) return;
    setDraft(undefined);
    const accepted = game.commands.issue(plotted(order));
    if (accepted || !game.commands.members.length) arm(undefined);
    publish();
    return accepted;
  }
  function toggle() {
    if (!game || (game.result && !(game.deck && game.operating))) return;
    setAdvancing(false);
    setAlert(undefined);
    if (notice().startsWith('Clear shot')) setNotice('');
    run(!playing());
    wake();
  }
  function setLock(id: number) {
    // The interceptor's quick Attack follows the same lock as its weapons.
    if (!game) return;
    game.selectTarget(id);
    if (game.lock !== shotWatch()?.id) setShotWatch(undefined);
    if (game.lock === id) inspect(id);
    if (!game.intercept || !game.commands || game.lock !== id) return;
    const commands = game.commands;
    const active = commands.members.filter((unit) => commands.tasks.get(unit.id)?.kind === 'Attack');
    if (!active.length) return;
    const selected = [...commands.selected];
    commands.select(active.map((u) => u.id));
    commands.issue({ kind: 'Attack', target: id });
    commands.select(selected);
  }
  function focus(id: number, target = true, action: 'follow' | 'browse' | 'close' = 'close') {
    const unit = game?.get(id);
    if (!unit || !game) return;
    selected = id;
    if (!unit.friendly) inspect(id);
    const keep = briefFighter(id);
    if (!keep && game.commands && canCommand(unit)) game.commands.select([id]);
    arm(undefined);
    if (target && !unit.friendly && !isRound(unit)) setLock(id);
    if (action !== 'browse') open(undefined);
    if (action === 'close') frame(false);
    else holdView?.();
    publish();
  }
  function lock(id: number) {
    setLock(id);
    open(undefined);
    publish();
  }
  // Cycle live ships before fighters. Changing the fire-control lock
  // leaves the camera and fleet selection alone.
  function nextTarget() {
    if (!game || game.result) return;
    const contacts = game.targets.filter((u) => u.hp > 0);
    const targets = [...contacts.filter((u) => u.kind === 'Ship'), ...contacts.filter((u) => u.kind !== 'Ship')];
    if (!targets.length) return;
    const current = targets.findIndex((u) => u.id === game!.lock);
    lock(targets[(current + 1) % targets.length].id);
  }
  /** Man the stands from the fighters she has, and strike off those she loses. */
  function provision() {
    if (!magazine?.wing || !game?.deck || game.fighting || exerciseOf(game.cast)) return;
    game.deck.provision(magazine.wing());
    game.deck.onLoss = magazine.lose;
  }
  function start(keepInventory = false, location?: PracticeLocation) {
    setAlert(undefined);
    setShotWatch(undefined);
    inspect(undefined);
    setNotice('');
    setFlight(undefined);
    setAdvancing(false);
    const local = location ? new PracticeOrbit(location, game?.space.epoch ?? field().epoch) : field();
    const shared = local instanceof AdmiralOrbit;
    arm(undefined);
    const previous = (keepInventory || shared) && !exerciseOf(game?.cast ?? '') ? game?.deck : undefined;
    game = new VesselBattle(wing(), local, shared);
    game.fits = magazine?.fits?.() ?? {};
    if (!location) game.recon.rack = magazine?.recon;
    if (!location && previous && game.deck) game.deck.restore(previous);
    const kit = location ? undefined : magazine?.kit();
    if (kit) {
      game.ammo.Missiles = kit.Missiles;
      game.ammo.Torpedoes = kit.Torpedoes;
      game.tracks.reach = kit.reach;
      game.onFire = magazine!.spend;
    }
    if (!location) provision();
    if (!location && damage) {
      game.armor = damage.armor;
      brief();
    }
    selected = game.flag.id;
    setLaunch(undefined);
    setSpectator(undefined);
    open(undefined);
    run(!game.orbit && !matchMedia('(prefers-reduced-motion: reduce)').matches);
    publish();
  }
  // Every raid is a different one, and comes in the way that was asked for.
  function engage(battle: VesselBattle) {
    if (!battle.fighting && !battle.result) {
      // The story's own raid comes before any exercise somebody picked.
      const told = cast?.();
      const drill = !liveMission(told?.tag ?? '') && castOf(exerciseById(picked)!);
      // A training rack cannot receive or replace a live picket in flight.
      if (drill && battle.recon.rack && battle.recon.active) {
        battle.commands.warning = 'Recall recon drones before starting practice';
        return;
      }
      battle.scenario = drill || told;
      // A scenario is only played. She has full racks and a full wing in it,
      // whatever she has left aboard, and nothing comes out of her own store.
      if (exerciseOf(battle.scenario?.tag ?? '')) {
        battle.armor = undefined;
        if (battle.orbit instanceof PracticeOrbit) battle.orbit.wear = practiceArmor(battle, battle.orbit.session);
        battle.flag.hp = battle.flag.maxHp;
        Object.assign(battle.ammo, drillRounds);
        battle.onFire = undefined;
        battle.recon.rack = undefined;
        battle.deck?.provision(Infinity);
        if (battle.deck) battle.deck.onLoss = undefined;
      } else {
        damage?.muster?.();
        brief();
      }
    }
    const joining = !battle.fighting;
    battle.engage(battle.scenario?.start ?? way, 1 + Math.floor(Math.random() * 1e6));
    if (joining && battle.deck) {
      const known = battle.contacts.filter((u) => !u.friendly && battle.tracks.holds(u));
      if (known.length) reportContacts(known.map(u => u.id));
    }
    heard = undefined;
  }
  const huntActive = () => game?.cast.startsWith('hunt:') || cast?.()?.tag?.startsWith('hunt:');
  const raiding = () => liveMission(cast?.()?.tag ?? '') || liveMission(game?.cast ?? '');
  // The signals are for the screen. A fight joined in the same breath as the
  // choice would still read the old one from them.
  let way: RaidStart = 'Inbound';
  const [opening, showOpening] = createSignal<RaidStart>(way);
  function setOpening(value: RaidStart) {
    way = value;
    showOpening(value);
  }
  let picked = 'standard';
  const [exercise, showExercise] = createSignal(picked);
  /** Start over with other ships, seen from their first contact. */
  /** Start an exercise. `sure` skips the question about craft that are out. */
  function choose(id: string, sure = false) {
    const next = exerciseById(id);
    if (!next || raiding() || !(sure || clearDeck())) return;
    picked = id;
    showExercise(id);
    setOpening(next.start);
    again();
  }
  function join(combat: boolean, escort?: string) {
    if (!game || (game.deck && !game.operating && (!game.result || !combat))) start(true);
    if (game?.deck) {
      if (combat) engage(game);
      else {
        if (!game.fighting) game.scenario = cast?.();
        game.assemble();
      }
      const tracked = game.units.find((u) => u.deck && u.name === escort);
      if (tracked) {
        selected = tracked.id;
        game.commands?.select([selected]);
      }
    }
    arm(undefined);
    enable(true);
    publish();
  }
  // A deployed ship has a separate battle clock, magazine and command
  // queue. Park the local controller intact while the bridge is linked.
  type Suspended = { game: VesselBattle; selected: number; speed: number };
  type Saved = Omit<Suspended, 'game'> & { state: ReturnType<VesselBattle['checkpoint']> };
  const links = new Map<string, Suspended>();
  const unloaded = new Map<string, Saved>();
  // An older fight was put away rather than resumed. Said once.
  let retired = false;
  const encode = (entry: Suspended): Saved => ({
    state: entry.game.checkpoint(),
    selected: entry.selected,
    speed: entry.speed,
  });
  // ShipStore writes these inside the same atomic record as voyage time,
  // carrier fuel and magazines. Ignore expired patrols and completed fights.
  function checkpoint(orders: Intercept[]) {
    const active = new Set(orders.filter((o) => !o.returnLeg).map(engagementId));
    const saved = new Map<string, Saved>();
    for (const [id, entry] of unloaded) {
      if (active.has(id)) saved.set(id, entry);
      else unloaded.delete(id);
    }
    for (const [id, entry] of links) {
      if (active.has(id) && !entry.game.result) saved.set(id, encode(entry));
      else links.delete(id);
    }
    if (game?.intercept && !game.result && active.has(engagementId(game.intercept.order)))
      saved.set(engagementId(game.intercept.order), encode({ game, selected, speed: speed() }));
    const home = local ?? parkLocal();
    // A practice location lasts until the simulator closes. Its independent
    // flight must never be restored against the voyage clock.
    if (home.game?.orbit && !(home.game.orbit instanceof PracticeOrbit) &&
      (home.game.fighting || home.game.recon.active || (home.game.result && home.game.deck?.active.length)))
      saved.set('home', encode({ game: home.game, selected: home.selected, speed: home.speed }));
    return saved.size ? [...saved] : undefined;
  }
  function restore(raw: unknown) {
    if (!Array.isArray(raw)) return;
    for (const pair of raw) {
      if (!Array.isArray(pair) || pair.length !== 2) continue;
      const [id, entry] = pair as [string, Saved];
      if (typeof id !== 'string' || !entry?.state) continue;
      if (!admiralRates.includes(entry.speed)) entry.speed = 1;
      if (id !== 'home') {
        unloaded.set(id, entry);
        continue;
      }
      // A fight from before battles had their true distances cannot go on.
      if ((entry.state.version as number) !== 2) {
        retired = true;
        continue;
      }
      const orbit = field();
      if (!(orbit instanceof AdmiralOrbit)) continue;
      try {
        const restored = new VesselBattle(wing(), orbit, true);
        restored.fits = magazine?.fits?.() ?? {};
        restored.resume(entry.state);
        if (!exerciseOf(restored.cast)) {
          restored.onFire = magazine?.spend;
          restored.recon.rack = magazine?.recon;
          restored.deck!.onLoss = magazine?.lose;
        }
        // Her hull is still her own: hits go on landing on the grid.
        if (damage && !exerciseOf(restored.cast)) restored.armor = damage.armor;
        game = restored;
        // A restart brings the same ships again, and in the same way.
        picked = exerciseOf(restored.cast)?.id ?? 'standard';
        showExercise(picked);
        setOpening(restored.start);
        brief();
        selected = game.get(entry.selected)?.id ?? game.flag.id;
        setSpeed(entry.speed);
        run(false);
        publish();
      } catch {
        // The voyage may already have advanced in another view.
        retired = true;
      }
    }
  }
  function parkLocal() {
    return { game, selected, running: playing(), enabled: enabled(), speed: speed(), launch: launch() };
  }
  let local: ReturnType<typeof parkLocal> | undefined;
  function takeCommand(mission: InterceptCommand, field: OrbitField) {
    inspect(undefined);
    setAlert(undefined);
    if (local) return;
    setShotWatch(undefined);
    local = parkLocal();
    setAdvancing(false);
    const id = engagementId(mission.order);
    const saved = links.get(id);
    const disk = unloaded.get(id);
    game = saved?.game ?? new VesselBattle(wing(), field, false, mission);
    // The voyage has gone on while nobody was at this link. So has the fight.
    const catchUp = (battle: VesselBattle) => {
      const behind = field.elapsed - battle.space.elapsed;
      if (behind > longestAway) throw new Error('Away too long');
      if (behind > 1) battle.advance(behind);
    };
    if (saved) {
      try {
        catchUp(game);
        game.reinforce(mission);
      } catch {
        game = new VesselBattle(wing(), field, false, mission);
        game.message = 'Contact lost while you were away · The intercept starts again';
      }
    } else if (disk) {
      unloaded.delete(id);
      try {
        game.resume(disk.state);
        catchUp(game);
      } catch {
        game = new VesselBattle(wing(), field, false, mission);
        game.message = 'Older battle closed · The intercept starts again from where the ships are';
      }
    }
    const previous = saved ?? disk;
    game.fits = magazine?.fits?.() ?? {};
    selected = previous && game.get(previous.selected) ? previous.selected : game.flag.id;
    setSpeed(previous?.speed ?? 1);
    setLaunch(undefined);
    setSpectator(undefined);
    arm(undefined);
    open(undefined);
    run(false);
    enable(true);
    publish();
  }
  function leaveCommand() {
    if (!local || !game?.intercept) return;
    inspect(undefined);
    setAlert(undefined);
    if (!game.result) links.set(engagementId(game.intercept.order), { game, selected, speed: speed() });
    else links.delete(engagementId(game.intercept.order));
    setAdvancing(false);
    game = local.game;
    selected = local.selected;
    setSpeed(local.speed);
    setLaunch(local.launch);
    setSpectator(undefined);
    arm(undefined);
    open(undefined);
    enable(local.enabled);
    run(local.running);
    local = undefined;
    if (!game) setData(undefined);
    publish();
  }
  function directAttack() {
    if (!game?.intercept || !game.commands || game.result) return;
    if (!game.commands.members.length) return;
    if (game.commands.members.every((u) => game!.commands!.tasks.get(u.id)?.kind === 'Attack')) issue({ kind: 'Auto' });
    else if (game.get(game.lock)?.hp) {
      issue({ kind: 'Attack', target: game.lock });
      setAlert(undefined);
      run(true);
    }
  }
  function held(craft: Craft) {
    const reason = !(game?.orbit instanceof PracticeOrbit) && launchHold?.(craft);
    if (reason && game) {
      game.message = reason;
      if (game.commands) game.commands.warning = reason;
      publish();
    }
    return !!reason;
  }
  // A fighter order sends a squadron, or one flight of it when group is
  // false. Without a squadron named, the next one fit to fly goes.
  function deploy(craft: Craft, group = true, squadron?: number) {
    if (held(craft)) return;
    if (!game || (!game.operating && !enabled())) start(true);
    if (!game?.deck || game.result) return;
    const next = game.deck.launch(craft, group, squadron);
    if (next) {
      if (enabled()) setLaunch(next.id);
      if (game.commands) game.commands.warning = '';
    }
    publish();
  }
  function recall(which: Craft | 'selected' | 'all' | 'focus' | { squadron: number } = 'all') {
    if (!game?.deck) return;
    const units =
      typeof which === 'object'
        ? game.deck.squadron(which.squadron)
        : which === 'focus'
          ? game.units.filter((u) => u.id === selected)
          : which === 'selected'
            ? game.commands!.members
            : game.units.filter((u) => which === 'all' || u.deck?.craft === which);
    if (game.deck.recall(units)) arm(undefined);
    publish();
  }
  function endExercise() {
    if (!game || !exerciseOf(game.cast) || game.intercept) return;
    if (game.orbit instanceof PracticeOrbit) {
      picked = 'standard';
      showExercise(picked);
      setOpening('Inbound');
      setLaunch(undefined);
    }
    game = undefined;
    run(false);
    dismissFlight();
    setData(undefined);
  }
  function hide() {
    setShotWatch(undefined);
    setAlert(undefined);
    if (game?.orbit instanceof PracticeOrbit) endExercise();
    setFlight(undefined);
    arm(undefined);
    enable(false);
    setSpectator(undefined);
    open(undefined);
    wake();
  }
  const clearDeck = () =>
    !game?.intercept &&
    !(game?.recon.rack && game.recon.active) &&
    ((!game?.deck?.active.length && !game?.recon.active) || globalThis.confirm('Restart the exercise and reset all deployed craft?'));
  function restart() {
    if (!raiding() && clearDeck()) again();
  }
  function again() {
    const location = exerciseById(picked)?.location;
    if (!location && !raiding()) damage?.refit?.();
    start(false, location);
    if (game?.deck) engage(game);
    publish();
    frame(!!game?.commands);
  }
  function order(action: Order) {
    if (action === 'Wing' && game?.deck && held('eagles')) return;
    brief();
    const unit = game?.order(action, action === 'Wing' || action === 'Evade' ? 1 : salvoSize);
    // A launcher her circuits have lost says so on the battle bar.
    if (!unit) return publish();
    if (notice().startsWith('Clear shot')) setNotice('');
    if (unit !== game?.flag) setLaunch(unit.id);
    publish();
    return unit;
  }
  function panel(mode: 'contacts' | 'target' | 'events' | 'scenarios') {
    setFilter('All');
    open(drawer() === mode ? undefined : mode);
  }
  const abrupt = new Set(['contact', 'solution', 'lost', 'hit', 'leave']);
  function coming(from: VesselBattle) {
    return from.outlook.events.find((e) => ahead(e, from.now) || (!advancing() && e.kind === 'impact'));
  }
  // An impact is watched in slow motion, and the clock comes down to it in
  // steps, so that the last seconds are never skipped.
  function allowed(due: { time: number; kind: string } | undefined, now: number) {
    if (due?.kind !== 'impact') return speed();
    const left = due.time - now;
    const rate = left < 1.5 ? 0.25 : left < 40 ? 1 : left < 300 ? 10 : 60;
    return Math.min(speed(), rate);
  }
  function tick(now: number, seconds: number, canReframe: boolean): BattleLayer | undefined {
    if (!game || (!enabled() && !(game.deck && game.operating))) return;
    const began = game.now;
    if (running()) {
      brief();
      const due = coming(game);
      const now = game.now;
      const watchTarget = shotWatch();
      const battle = game;
      // The captain still chooses the weapon and gives the order. The
      // watch follows this particular lock, never an automatic replacement.
      let clearShot = false;
      const canFire = watchTarget && (() => {
        clearShot = battle.fighting && battle.lock === watchTarget.id &&
          battle.shooters.some(ship => shellsOf.some(shell => !battle.blocked(ship, watchTarget, shell)));
        return clearShot;
      });
      if (advancing()) {
        const wanted = Math.min(1, seconds) * longestRate;
        const left = due ? due.time - lead(due) - now : Infinity;
        const stopped = game.advance(Math.max(0, Math.min(wanted, left)), true, contactPolicy(), canFire);
        if (stopped || left <= wanted || (game.result && !game.operating)) {
          setAdvancing(false);
          run(false);
          setNotice(stopped || !due ? '' : 'In ' + clock(due.time - game.now) + ' · ' + due.text);
          publish();
        }
      } else {
        const rate = careful() ? allowed(due, now) : speed();
        const why = rate < speed() ? rate + '× · ' + due!.text : '';
        if (why !== notice() && (why || notice().includes('× · '))) setNotice(why);
        game.advance(seconds * rate, game.deck || game.intercept ? 'contact' : false, contactPolicy(), canFire);
        // A new contact or a salvo ends a fast run even when nobody asked it to.
        const last = game.log.at(-1);
        const id = last && last.time + last.text;
        if (!game.sightings.length && careful() && id !== heard && last && speed() > 10 && abrupt.has(last.kind)) {
          setSpeed(10);
          setNotice('10× · ' + last.text);
        }
        heard = id;
      }
      if (watchTarget && (game.get(game.lock) !== watchTarget || !game.fighting)) setShotWatch(undefined);
      else if (watchTarget && clearShot) {
        setShotWatch(undefined);
        run(false);
        setAdvancing(false);
        setNotice('Clear shot · ' + watchTarget.name);
        publish();
      }
      if (game.sightings.length && (game.deck || game.intercept)) {
        setNotice('');
        reportContacts(game.sightings);
      }
    }
    if (game.orbit instanceof PracticeOrbit && game.now > began) game.orbit.wear?.(game.now - began);
    // A patrol or a fight at home goes on beside the one at this link.
    const home = local?.game;
    if (home?.deck && home.operating && game.now > began) home.advance(game.now - began);
    let contact = game.get(selected);
    // Stay with a lost hull for as long as its wreck takes to break up, by
    // the viewer's clock: the battle's own may have stopped with it.
    const wreck = contact ? undefined : game.wrecks.find((w) => w.unit.id === selected);
    if (wreck && now - (wreckSeen.get(wreck) ?? now) < wreckLife(wreck.unit) * 1000) {
      if (!wreckSeen.has(wreck)) {
        wreckSeen.set(wreck, now);
        publish();
      }
      contact = wreck.unit;
    }
    if (!contact) {
      contact = game.get(game.flag.id) ?? game.units[0] ?? game.flag;
      selected = contact.id;
      if (enabled() && canReframe) frame(true);
      publish();
    }
    if (running() && (game.deck ? !game.operating : !!game.result)) {
      arm(undefined);
      run(false);
      open(undefined);
      publish();
    } else if (running() && now - published > 70) {
      setData(read(game));
      published = now;
    }
    if (!enabled()) return;
    const watching = spectator();
    return {
      game,
      units: units(),
      highlight: inspected() !== undefined ? [inspected()!, ...(briefing() ? [] : alert() ?? [])] : alert(),
      focus: contact,
      spectator: watching === undefined ? undefined : battleSubject(game.units, watching),
      control:
        game.commands && !game.result
          ? {
              get armed() {
                return armed();
              },
              get reconOrder() {
                return reconOrder();
              },
              get draft() {
                return draft()?.rows.flatMap(({ id, name, course }) => (course ? [{ id, name, course }] : []));
              },
              select,
              issue,
              ask,
            }
          : undefined,
    };
  }
  return {
    enabled,
    takeCommand,
    leaveCommand,
    directAttack,
    advancing,
    nextEvent,
    alert,
    briefing,
    units,
    setUnits,
    distance: (metres: number) => plotDistance(metres, units()),
    contactPolicy,
    setContactPolicy,
    inspected,
    inspect(id?: number) {
      inspect(id);
      wake();
    },
    overview,
    direct(ids: number[], order: Instruction) {
      if (!game?.commands || !ids.length || game.commands.quote(order, ids).blocked) return false;
      game.commands.select(ids);
      return issue(order);
    },
    careful,
    setCareful,
    slowed,
    setAirDesk,
    notice,
    draft,
    quote,
    ask,
    asked,
    pace,
    posture,
    salvo,
    setSalvo(value: number) {
      salvoSize = value;
      setSalvo(value);
      publish();
    },
    opening,
    setOpening,
    exercise,
    choose,
    /** Why no other scenario can be picked now, if it cannot. */
    noChoice: () => raiding() ? (huntActive() ? 'A contract is in progress.' : 'A raid is on. The scenarios wait until it is over.') : '',
    /** True once, when a saved fight was too old to go on with. */
    wasRetired() {
      const told = retired;
      retired = false;
      return told;
    },
    remote: () => data()?.intercept,
    checkpoint,
    restore,
    clearBattles() {
      links.clear();
      unloaded.clear();
    },
    canResume: (order: Intercept) =>
      !order.returnLeg && (links.has(engagementId(order)) || unloaded.has(engagementId(order))),
    deploy,
    /** The bays have changed the wing. A fight that is on keeps what it opened with. */
    provision() {
      if (!game?.deck || game.fighting) return;
      provision();
      publish();
    },
    refuelDeck() {
      if (!game) start(true);
      game?.deck?.refuel();
      publish();
    },
    recall,
    sharedClock,
    patrol: () => !!data()?.patrolling,
    canMuster: () => {
      const current = data();
      if (current?.intercept) return false;
      if (current?.result) return !!current.health || !current.operating;
      return !current?.fighting;
    },
    inBattle: () => (enabled() && !data()?.patrolling) || (!!data()?.shared && !!data()?.fighting),
    // An exercise held on its own clock: her damage control holds with it.
    held: () => enabled() && !sharedClock() && !!game && !game.intercept && !game.result && !playing(),
    game: () => game,
    watch,
    watched,
    armed,
    reconOrder,
    arm,
    prompt: () => {
      const mode = reconOrder();
      if (mode === 'Scout') return 'Scout · Pick a point or ship to shadow';
      if (mode === 'Sensor') return 'Sensor · Pick a patrol orbit';
      if (mode === 'Patrol') return 'Pick a patrol orbit';
      return armed() === 'Move' ? 'Pick a destination' : game?.commands.members[0]?.recon ? 'Pick a ship to shadow' : 'Pick a hostile';
    },
    select,
    formation,
    issue,
    flight,
    briefFighter,
    dismissFlight,
    followFlight(id: number) {
      if (!game?.commands.selected.has(id) || game.get(id)?.kind !== 'Fighter') return false;
      selected = id;
      publish();
      return true;
    },
    /** Check the fix on the move and price the full intercept when paused. */
    attackBlock(ids: number[], id: number) {
      const target = game?.get(id);
      if (!game || !target || !ids.length) return '';
      // Course pricing is useful while planning but expensive during fast runs.
      if (running() && ids.some(i => game?.get(i)?.kind === 'Ship')) {
        const fix = game.tracks.estimate(target);
        for (const i of ids) {
          const unit = game.get(i);
          if (!unit) continue;
          const reason = game.commands.bearingOnly(unit, target, fix);
          if (reason) return unit.name + ' · ' + reason;
        }
        return '';
      }
      return game.commands.quote({ kind: 'Attack', target: id }, ids).blocked;
    },
    refusal: (ids: number[], order: Instruction) => game?.commands.quote(order, ids).blocked ?? '',
    assignFlight(ids: number[], order?: Instruction, follow = false) {
      const lead = flight()?.solo[0];
      if (!game || !lead || !ids.includes(lead.id)) return false;
      game.commands.select(ids);
      arm(undefined);
      if (order && !issue(order)) return false;
      // Following the clicked pilot must not re-select just that one fighter
      // or open a second dialog. The lead may be the last seat in a wing.
      if (follow) selected = lead.id;
      dismissFlight();
      publish();
      return true;
    },
    // A real raid can replace a simulation, even with simulated craft out.
    endExercise,
    // Live operations have to wait for the surviving craft to land.
    fresh() {
      if (!game) return true;
      if (game.intercept || (game.fighting && !game.result)) return false;
      if (!game.result) return true;
      if (game.deck?.active.length || game.recon.active) return false;
      start(true);
      return true;
    },
    show: (escort?: string) => join(true, escort),
    command: (escort?: string) => join(false, escort),
    // A station needs a formation to inspect. Only an untouched formation
    // created for this visit can be dismissed along with its panel.
    visitStation(escort?: string) {
      const active = game?.operating;
      join(false, escort);
      const watch = game;
      if (active || !watch?.patrolling) return;
      const { now, commands } = watch;
      const { formation, pace } = commands;
      return () => game === watch && watch.patrolling && !playing() && watch.now === now &&
        !watch.deck?.active.length && !watch.recon.active && !commands.tasks.size && commands.formation === formation && commands.pace === pace;
    },
    standDown() {
      if (!game?.standDown()) return false;
      hide();
      run(false);
      publish();
      return true;
    },
    hide,
    tick,
    shotWatch,
    toggleShotWatch,
    running,
    status,
    toggle,
    setSpeed(value: number) {
      setAdvancing(false);
      setSlowed(false);
      setSpeed(value);
    },
    speed,
    hud,
    drawer,
    panel,
    open,
    filter,
    setFilter,
    launch,
    focus,
    lock,
    nextTarget,
    order,
    restart,
    home: (close = true) => game && focus(game.flag.id, false, close ? 'close' : 'follow'),
    refocus: () => focus(selected, false),
    reset() {
      local = undefined;
      hide();
      run(false);
      game = undefined;
      setData(undefined);
    },
  };
}

export function BattleContacts(props: {
  controls: ReturnType<typeof createBattleControls>;
  orbital?: boolean;
  compact?: boolean;
  admiral?: boolean;
}) {
  const actions = () => props.controls;
  const hud = () => actions().hud();
  const contact = (id: number) => hud().contacts.find((c) => c.id === id);
  // With every contact listed, a squadron is one row that follows her lead.
  // The Fighters filter still lists each of them.
  const grouped = () => actions().drawer() === 'contacts' && actions().filter() === 'All';
  const wingOf = (squadron?: number) => (grouped() && squadron !== undefined ? hud().squadrons?.[squadron] : undefined);
  const ids = () =>
    hud()
      .contacts.filter((c) => {
        if (wingOf(c.squadron)) return hud().contacts.find((o) => o.squadron === c.squadron) === c;
        if (actions().drawer() === 'target') return !c.friendly && !!c.hp;
        if (actions().filter() === 'Ships') return c.kind === 'Ship';
        if (actions().filter() === 'Fighters') return c.kind === 'Fighter';
        if (actions().filter() === 'Shuttles') return c.kind === 'Shuttle';
        if (actions().filter() === 'Ordnance') return !c.hp;
        return true;
      })
      .map((c) => c.id);

  useDeckWord('drawer', () => actions().drawer() === 'contacts' || actions().drawer() === 'target');
  return (
    <Show when={actions().drawer() === 'contacts' || actions().drawer() === 'target'}>
      <aside class="vb-drawer" aria-label={actions().drawer() === 'target' ? 'Select target' : 'Battle contacts'}>
        <header>
          <strong>{actions().drawer() === 'target' ? 'Choose target' : 'Follow contact'}</strong>
          <button aria-label="Close contacts" onClick={() => actions().open(undefined)}>
            <Glyph name="close" />
          </button>
        </header>
        <Show when={actions().drawer() === 'contacts'}>
          <div class="vb-buttons">
            <For each={['All', 'Ships', 'Fighters', ...(hud().shared ? ['Shuttles'] : []), 'Ordnance']}>
              {(name) => (
                <button
                  aria-pressed={actions().filter() === name ? 'true' : 'false'}
                  onClick={() => actions().setFilter(name)}
                >
                  {name}
                </button>
              )}
            </For>
          </div>
        </Show>
        <div class="vb-rows">
          <For each={ids()} fallback={<p>No active tracks</p>}>
            {(id) => (
              <Show when={contact(id)}>
                {(c) => (
                  <button
                    aria-label={
                      (actions().drawer() === 'target' ? 'Target ' : 'Follow ') +
                      (wingOf(c().squadron)?.name ?? c().name)
                    }
                    aria-pressed={
                      id === (actions().drawer() === 'target' ? hud().target?.id : hud().focus.id) ? 'true' : 'false'
                    }
                    data-side={c().friendly ? 'ally' : 'enemy'}
                    title={
                      props.admiral && actions().drawer() === 'contacts'
                        ? 'Click to follow · Double-click for close-up'
                        : undefined
                    }
                    onClick={(event) => {
                      if (actions().drawer() === 'target') {
                        actions().lock(id);
                      } else
                        actions().focus(
                          id,
                          !props.orbital,
                          props.admiral && event.detail < 2 ? (props.compact ? 'follow' : 'browse') : 'close',
                        );
                    }}
                  >
                    <BattleIcon model={c().model} hostile={!c().friendly} size={28} />
                    <span>
                      {wingOf(c().squadron)?.name ?? c().name}
                      <small>
                        {c().friendly ? 'Allied' : 'Hostile'} ·{' '}
                        {wingOf(c().squadron)
                          ? wingOf(c().squadron)!.stage + ' · ' + wingOf(c().squadron)!.out + ' out'
                          : c().target
                            ? '→ ' + c().target
                            : contactClass(c())}
                        {c().source ? ' · ' + c().source : ''}
                      </small>
                    </span>
                    <span>
                      {actions().distance(c().range)}
                      <small>{!c().hp ? 'In flight' : c().resolved ? c().hp + '% hull' : 'Hull not made out'}</small>
                    </span>
                  </button>
                )}
              </Show>
            )}
          </For>
        </div>
      </aside>
    </Show>
  );
}

// Each plot layer with the line it draws, so the menu doubles as the legend.
export function TrackMenu(props: {
  layers: TrackLayers;
  toggle: (key: keyof TrackLayers) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = createSignal(false);
  const shown = () => trackKinds.filter((kind) => props.layers[kind.key]).length;
  return (
    <div
      class="vb-layers"
      onKeyDown={(event) => {
        if (event.code !== 'Escape' || !open()) return;
        event.stopPropagation();
        setOpen(false);
      }}
    >
      <button
        class="vb-tracks"
        aria-haspopup="true"
        aria-expanded={open() ? 'true' : 'false'}
        aria-label="Track layers"
        title="Range rings, history, forecast, possible positions and heat"
        disabled={props.disabled}
        onClick={() => setOpen(!open())}
      >
        <Glyph name="route" size={15} /> Tracks <b>{shown()}</b>
      </button>
      <Show when={open() && !props.disabled}>
        <div class="vb-layer-list" role="group" aria-label="Track layers">
          <div class="vb-legend"><span>Ally</span><span>Hostile</span><span>Unknown</span><span>Lost</span></div>
          <For each={trackKinds}>
            {(kind) => (
              <button
                aria-pressed={props.layers[kind.key] ? 'true' : 'false'}
                data-layer={kind.key}
                onClick={() => props.toggle(kind.key)}
              >
                <i />
                <span>
                  {kind.name}
                  <small>{kind.note}</small>
                </span>
              </button>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}

type Controls = ReturnType<typeof createBattleControls>;

/** What is about to happen over what has, both nearest first. */
function BattleTimeline(props: { controls: Controls }) {
  const actions = () => props.controls;
  const hud = () => actions().hud();
  useDeckWord('drawer');
  return (
    <aside class="vb-drawer vb-timeline" aria-label="Battle timeline">
      <header>
        <strong>Timeline</strong>
        <button aria-label="Close timeline" onClick={() => actions().open(undefined)}>
          <Glyph name="close" />
        </button>
      </header>
      <label>
        <input
          type="checkbox"
          checked={actions().careful()}
          onChange={(e) => actions().setCareful(e.currentTarget.checked)}
        />
        Slow down for impacts and new contacts
      </label>
      <label>Auto-pause
        <select value={actions().contactPolicy()} onChange={e => actions().setContactPolicy(e.currentTarget.value as ContactPolicy)}>
          <option value="hulls">Ships and fighters</option>
          <option value="guided">Ships, fighters and guided weapons</option>
          <option value="all">All contacts including railgun rounds</option>
        </select>
      </label>
      <Show when={hud().exercise}><NextRaid controls={actions()} /></Show>
      <h3>Ahead</h3>
      <ol aria-label="Ahead">
        <For each={hud().events} keyed={false} fallback={<li>Nothing foreseen in the next 4 hours</li>}>
          {(event) => (
            <li data-danger={!!event().danger}>
              <time>{clock(event().time - hud().time)}</time> {event().text}
            </li>
          )}
        </For>
      </ol>
      <h3>So far</h3>
      <ol aria-label="So far">
        <For each={[...hud().log].reverse()} keyed={false}>
          {(event) => (
            <li data-kind={event().kind}>
              <time>{clock(event().time)}</time> {event().text}
            </li>
          )}
        </For>
      </ol>
    </aside>
  );
}

/** Runs on to the next thing that is due, and says what that is. */
export function NextEvent(props: { controls: Controls }) {
  const actions = () => props.controls;
  const hud = () => actions().hud();
  return (
    <button
      class="vb-ahead"
      aria-label={actions().advancing() ? 'Stop at this moment' : 'Run to next event'}
      aria-pressed={actions().advancing() ? 'true' : 'false'}
      title={
        hud().next
          ? hud().next!.text + ' in ' + clock(hud().next!.time - hud().time)
          : 'Run on until something happens'
      }
      disabled={!!hud().result && !hud().operating}
      onClick={() => actions().nextEvent()}
    >
      <Glyph name="forward" size={14} />
      <span>{actions().advancing() ? 'Running' : 'Next event'}</span>
      <Show when={hud().next}>{(event) => <time>{clock(event().time - hud().time)}</time>}</Show>
    </button>
  );
}

export function BattleClock(props: { controls: Controls }) {
  const actions = () => props.controls;
  const hud = () => actions().hud();
  return (
    <div class="vb-clock">
      <button
        aria-label={actions().running() ? 'Pause battle' : 'Resume battle'}
        disabled={!!hud().result && !hud().operating}
        onClick={() => actions().toggle()}
      >
        <Show when={actions().running()} fallback={<PlayIcon />}>
          <PauseIcon />
        </Show>
      </button>
      <time>{clock(hud().time)}</time>
      <TimeScale label="Battle speed" rates={admiralRates} value={actions().speed()}
        reading={actions().speed() + '×'} change={actions().setSpeed} />
    </div>
  );
}

export function BattleFollow(props: { controls: Controls }) {
  const ids = () =>
    props.controls
      .hud()
      .contacts.filter((u) => !isRound(u))
      .map((u) => u.id);
  const contact = (id: number) => props.controls.hud().contacts.find((u) => u.id === id);
  const selected = () => props.controls.watched();
  function step(direction: number) {
    const choices = ids();
    const unit = selected();
    if (!unit) return;
    const index = choices.indexOf(unit.id);
    props.controls.watch(choices[(index + direction + choices.length) % choices.length]);
  }
  return (
    <>
      <div class="sd-free-follow" role="group" aria-label="Follow in battle" data-enemy={!selected()?.friendly}>
        <button aria-label="Previous ship or fighter" onClick={() => step(-1)}>
          <Glyph name="left" size={16} />
        </button>
        <label>
          <small>
            {selected()?.friendly ? 'Friendly' : 'Hostile'} · {selected()?.kind}
          </small>
          <strong>
            {selected()?.name} <Glyph name="down" size={14} />
          </strong>
          <select
            aria-label="Follow ship or fighter"
            value={selected()?.id}
            onChange={(event) => props.controls.watch(Number(event.currentTarget.value))}
          >
            <For each={ids()}>
              {(id) => (
                <option value={id}>
                  {contact(id)?.name} · {contact(id)?.friendly ? 'Friendly' : 'Hostile'} {contact(id)?.kind}
                </option>
              )}
            </For>
          </select>
        </label>
        <button aria-label="Next ship or fighter" onClick={() => step(1)}>
          <Glyph name="right" size={16} />
        </button>
      </div>
      <div class="sd-free-clock">
        <BattleClock controls={props.controls} />
        <Show when={props.controls.hud().result}>
          <span role="status">{props.controls.hud().result}</span>
        </Show>
      </div>
    </>
  );
}

/** How the next raid is to come in. It takes a restart to see it. */
export function NextRaid(props: { controls: Controls }) {
  return (
    <Show when={!props.controls.remote() && props.controls.hud().shared && !props.controls.noChoice()}>
      <label class="vb-start">
        <small>Next raid</small>
        <select
          aria-label="How the next raid comes in"
          title={raidStarts.find((r) => r.start === props.controls.opening())?.note}
          value={props.controls.opening()}
          onChange={(e) => props.controls.setOpening(e.currentTarget.value as RaidStart)}
        >
          <For each={raidStarts}>{(raid) => <option value={raid.start}>{raid.start}</option>}</For>
        </select>
      </label>
    </Show>
  );
}

/** Every exercise there is, with who comes and who helps. */
function BattleScenarios(props: { controls: Controls }) {
  const actions = () => props.controls;
  const held = () => actions().noChoice();
  const filters = ['All', 'Air wing', 'Locations', 'Dogfights', 'Easy', 'Even', 'Hard'] as const;
  const [filter, setFilter] = createSignal<(typeof filters)[number]>('All');
  const choices = () => exercises.filter((item) => {
    const key = filter();
    if (key === 'Air wing') return !!item.raid;
    if (key === 'Locations') return !!item.location;
    if (key === 'Dogfights') return item.start === 'Scramble';
    return key === 'All' || item.level === key;
  });
  const hull = (id: string) => capitals.find((ship) => ship.hull === id)?.hull ?? 'unknown';
  let rows!: HTMLDivElement;
  // The list opens at the scenario that is on.
  onSettled(() => {
    const row = rows.querySelector<HTMLElement>('[aria-pressed=true]');
    if (row) rows.scrollTop = row.offsetTop - rows.offsetTop;
  });
  useDeckWord('drawer');
  return (
    <aside class="vb-drawer vb-scenarios" aria-label="Battle scenarios">
      <header>
        <strong>Battle scenarios · {choices().length}</strong>
        <button aria-label="Close scenarios" onClick={() => actions().open(undefined)}>
          <Glyph name="close" />
        </button>
      </header>
      <p>{held() || 'Choose a drill to start paused. Location drills leave your voyage untouched.'}</p>
      <nav class="vb-buttons" aria-label="Filter scenarios">
        <For each={filters}>
          {(key) => (
            <button
              aria-pressed={key === filter() ? 'true' : 'false'}
              onClick={() => {
                setFilter(key);
                rows.scrollTop = 0;
              }}
            >
              {key}
            </button>
          )}
        </For>
      </nav>
      <div class="vb-rows" ref={rows}>
        <For each={choices()}>
          {(item) => (
            <button
              aria-pressed={actions().exercise() === item.id ? 'true' : 'false'}
              disabled={!!held()}
              onClick={() => actions().choose(item.id)}
            >
              <span>
                <strong>{item.name}</strong> <em data-level={item.level}>{item.level}</em>
                <Show when={item.location}>
                  {(place) => (
                    <span class="vb-location" data-world={place().world}>
                      {place().world} · {item.start}
                    </span>
                  )}
                </Show>
                <span class="vb-lineup" aria-hidden="true" title={nameShips(item.allies) + ' · Against ' + listShips(item.hostiles)}>
                  <BattleIcon model="aurora" size={38} />
                  <BattleIcon model="vigil" size={26} />
                  <For each={item.allies}>{(ally) => <BattleIcon model={hull(ally.hull)} size={29} />}</For>
                  <Show when={item.pickets}>
                    <BattleIcon model={item.picketModel ?? actions().game()!.wing} size={22} />
                  </Show>
                  <i>VS</i>
                  <Show when={item.hostiles.find((ship) => ship.fighters !== 0)}>
                    {(carrier) => (
                      <BattleIcon
                        model={carrier().wingModel ?? (carrier().hull.startsWith('jung') ? 'jung' : 'takaran')}
                        hostile
                        size={24}
                      />
                    )}
                  </Show>
                  <For each={item.hostiles}>
                    {(enemy) => <BattleIcon model={hull(enemy.hull)} hostile size={30} />}
                  </For>
                </span>
                <span>{item.note}</span>
                <Show when={item.openingTarget}><small>Protect {item.openingTarget} · Optional, unscored</small></Show>
                <Show when={actions().exercise() === item.id}>
                  <small>Against · {listShips(item.hostiles)}</small>
                  <small data-side="ally">With you · {['Vigil', nameShips(item.allies)].filter(Boolean).join(', ')}</small>
                </Show>
              </span>
            </button>
          )}
        </For>
      </div>
    </aside>
  );
}
/** Opens the list of scenarios, and says which one is on. */
export function ChooseScenario(props: { controls: Controls; open?: () => void }) {
  return (
    <Show when={!props.controls.remote() && props.controls.hud().shared && !props.controls.noChoice()}>
      <button
        class="vb-choose"
        aria-label="Choose a scenario"
        aria-expanded={props.controls.drawer() === 'scenarios' ? 'true' : 'false'}
        title={'Scenario · ' + exerciseById(props.controls.exercise())!.name}
        onClick={() => (props.open ? props.open() : props.controls.panel('scenarios'))}
      >
        <Glyph name="game" size={16} />
        <span>Scenarios</span>
      </button>
    </Show>
  );
}

export function VesselBattlePanel(props: {
  controls: ReturnType<typeof createBattleControls>;
  tactical: boolean;
  admiral?: boolean;
  panning?: boolean;
  compact?: boolean;
  tools?: boolean;
  toggleTools?: () => void;
  overview?: () => void;
  circular?: () => void;
  fighters?: () => void;
  frameFighter?: (id: number, km: number) => void;
  switchGrid?: () => void;
  onGrid?: boolean;
  fit?: () => void;
  tracks?: boolean;
  // On an orbital or solar chart the contacts are plotted at Aurora's fix.
  chart?: boolean;
  // What this call to battle stations is, by where it was sounded.
  encounter?: string;
  debrief?: string;
  // Her fires and open hull, and the plot that fights them.
  damage?: { casualties: number; open: boolean; toggle: () => void };
  close: () => void;
}) {
  const actions = () => props.controls;
  const hud = () => actions().hud();
  const mission = () => hud().intercept;
  const exitLabel = () => mission() ? 'Back to threats' :
    hud().practice ? 'End practice and return to voyage' :
    props.admiral && hud().result ? 'Back to ' + hud().report.destination : 'Hide battle';
  const losses = () => hud().report.losses.filter(name => name !== hud().protect);
  const searching = () => props.admiral && !mission() && !hud().result && !hud().target &&
    !hud().contacts.some(u => !u.friendly && !isRound(u));
  const waiting = () => props.admiral && !!hud().target && !mission() && !hud().result &&
    (actions().shotWatch() || (shellsOf.some(s => hud().ammo[s]) && shellsOf.every(s => hud().blocked[s])));
  const obstruction = () => {
    const target = hud().target;
    if (hud().masked) return 'Behind ' + (hud().fleet?.field.name ?? 'cover');
    const reasons = shellsOf.filter(s => hud().ammo[s]).map(s => hud().blocked[s]);
    if (target && reasons.some(r => r?.startsWith('Fix ±'))) return 'Fix ±' + actions().distance(target.error);
    return reasons[0]?.split(' · ')[0] ?? 'Waiting for a shot';
  };
  const inbound = () => hud().incoming.reduce((sum, f) => sum + f.ids.length, 0);
  const alarm = () => {
    const ids = actions().alert();
    if (!ids?.length) return;
    if (hud().briefing && hud().elapsed < 1) {
      const guard = hud().protect;
      const inbound = guard && hud().contacts.filter(u => !u.friendly && u.target === guard && u.held).length;
      if (inbound) return 'Paused · ' + inbound + ' inbound → ' + guard;
    }
    const track = hud().contacts.find(u => u.id === ids[0]);
    if (!track) return;
    if (isRound(track)) {
      const flight = hud().incoming.find(f => f.ids.includes(track.id));
      if (flight) return 'Paused · ' + flight.label + ' → ' + flight.name +
        (flight.eta === undefined ? '' : ' · ' + clock(flight.eta));
    }
    const target = track.target ? ' → ' + track.target : '';
    const extra = ids.length > 1 ? ' +' + (ids.length - 1) : '';
    return 'Paused · ' + track.name + target + extra + ' · ' + actions().distance(track.range);
  };
  const lastLaunch = () =>
    hud().contacts.find(
      (c) => c.id === actions().launch() && (c.id !== hud().focus.id || props.tactical || props.admiral),
    );

  return (
    <section class="vb" aria-label="Battle controls" data-chart={!!props.chart} data-intercept={!!mission()}>
      <header class="vb-bar">
        <BattleClock controls={actions()} />
        <div class="vb-objective">
          <button
            onClick={(event) => actions().home(!props.admiral || event.detail === 2)}
            aria-label={'Return to ' + hud().flagship}
          >
            <Glyph name="shield" size={16} /> <strong>{hud().flagship}</strong> <b>{hud().health}%</b>
            <i>
              <em style={{ width: hud().health + '%' }} />
            </i>
          </button>
          <span>
            <Show
              when={mission()}
              fallback={
                <>
                  <Show when={props.encounter}>
                    <small>{props.encounter}</small>
                  </Show>
                  {hud().raiders
                    ? hud().raiders + (hud().raiders === 1 ? ' raider' : ' raiders')
                    : hud().result
                      ? 'No raiders left'
                      : inbound() ? inbound() + ' inbound' : 'Searching'}
                </>
              }
            >
              {(link) => (
                <>
                  <small>{link().world} · Intercept</small>
                  {link().order.name}
                </>
              )}
            </Show>
          </span>
        </div>
        <Show when={props.damage}>
          {(damage) => (
            <button
              class="vb-damage"
              aria-label="Damage control"
              aria-expanded={damage().open ? 'true' : 'false'}
              data-alert={damage().casualties > 0}
              title={
                damage().casualties
                  ? damage().casualties +
                    (damage().casualties === 1 ? ' casualty' : ' casualties') +
                    ' · Damage control'
                  : 'Damage control'
              }
              onClick={() => damage().toggle()}
            >
              <Glyph name="flame" size={16} />
              <span>Damage</span>
              <Show when={damage().casualties}>
                <b>{damage().casualties}</b>
              </Show>
            </button>
          )}
        </Show>
        <button
          class="vb-list"
          aria-label={props.compact ? 'Battle contacts' : undefined}
          aria-expanded={actions().drawer() === 'contacts' ? 'true' : 'false'}
          disabled={!!hud().result}
          onClick={() => actions().panel('contacts')}
        >
          <Glyph name={props.compact ? 'radar' : 'panel'} size={16} />
          <span>All tracks</span> <b>{hud().contacts.length}</b>
        </button>
        <Show when={!props.compact}>
          <ChooseScenario controls={actions()} />
          <Show when={!hud().exercise && !actions().noChoice()}><NextRaid controls={actions()} /></Show>
        </Show>
        <Show when={!mission() && !actions().noChoice()}>
          <button
            class="vb-reset"
            aria-label="Restart battle"
            title="Restart battle"
            onClick={() => actions().restart()}
          >
            <Glyph name="reset" />
          </button>
        </Show>
        <button class="vb-exit" aria-label={exitLabel()} title={exitLabel()} onClick={() => props.close()}>
          <Glyph name={mission() ? 'left' : 'close'} />
        </button>
      </header>

      <div class="vb-event" role="status">
        <Show when={props.circular && !hud().result}>
          <nav class="bc-switch" aria-label="Battle projection">
            <button onClick={() => props.overview?.()} title="Centre the chart on the flagship and fit all tracks">
              <Glyph name="focus" size={15} /> Overview
            </button>
            <Show when={props.fighters && hud().shared}>
              <button class="bc-pilots" onClick={() => props.fighters?.()} aria-label="Combat air control">
                <Glyph name="ship" size={15} /> Air
              </button>
            </Show>
            <button onClick={() => props.circular?.()} aria-label="Circular battle view">
              <Glyph name="radar" size={15} /> <span>Circular</span>
            </button>
            <Show when={props.switchGrid}>
              <button onClick={() => props.switchGrid?.()}>{props.onGrid ? 'Fleet' : 'Grid'}</button>
            </Show>
          </nav>
        </Show>
        <div>
          <Show when={alarm() && !actions().draft()}><strong class="bb-alert">{alarm()}</strong></Show>
          <Show when={!alarm() || actions().draft()}>
          <Show when={actions().draft()?.said ?? actions().notice()} fallback={<>{hud().elapsed < 1 ? hud().briefing ?? hud().report.objective : hud().message}</>}>
            <b>{actions().draft()?.said ?? actions().notice()}</b>
          </Show>
          </Show>
        </div>
        <NextEvent controls={actions()} />
        <button
          class="vb-ahead"
          aria-label="Battle timeline"
          aria-expanded={actions().drawer() === 'events' ? 'true' : 'false'}
          onClick={() => actions().panel('events')}
        >
          <Glyph name="panel" size={14} />
          <span>Timeline</span>
        </button>
      </div>
      <div class="vb-desk" hidden={!!hud().result && hud().practice}>
        <div class="vb-info" data-quiet={props.admiral && hud().focus.flagship && !props.panning} data-home={hud().focus.flagship && !props.panning}>
          <button
            class="vb-current"
            data-side={hud().focus.friendly ? 'ally' : 'enemy'}
            onClick={() => actions().refocus()}
            title={props.admiral ? 'Close-up on selected contact' : 'Centre and follow'}
          >
            <small>
              {props.chart ? 'Plotted' : props.panning || (props.tactical && !props.admiral) ? 'Selected' : 'Following'}{' '}
              · {hud().focus.friendly ? (hud().focus.stage ?? 'Allied') : 'Hostile'}
            </small>
            <strong>
              {hud().focus.name} <Glyph name="focus" size={15} />
            </strong>
          </button>
          <Show when={props.frameFighter && hud().focus.friendly && hud().focus.kind === 'Fighter' && !hud().result}>
            <nav class="bc-lenses" aria-label="Fighter zoom">
              <For each={fighterViews}>
                {(level) => (
                  <button
                    title={level.name + ' · ' + actions().distance(level.km * 1000)}
                    onClick={() => props.frameFighter?.(hud().focus.id, level.km)}
                  >
                    {actions().distance(level.km * 1000)}
                  </button>
                )}
              </For>
            </nav>
          </Show>
          <div class="vb-readout">
            <span>
              <small>{hud().focus.track?.frame ?? 'Speed'}</small>
              {hud().focus.track
                ? hud().focus.track!.speed.toFixed(3) + ' km/s'
                : hud().focus.speed.toFixed(0) + ' m/s'}
            </span>
            <span>
              <small>Thrust</small>
              {hud().focus.load.toFixed(1)} g
            </span>
            <span>
              <small>Δv left</small>
              {hud().focus.dv === undefined
                ? 'Unknown'
                : hud().focus.dv! >= 10_000
                  ? (hud().focus.dv! / 1000).toFixed(1) + ' km/s'
                  : Math.round(hud().focus.dv!) + ' m/s'}
            </span>
            <span
              class="vb-heat"
              title={hud().focus.source + (hud().focus.seen ? ' · her heat shows out to ' + actions().distance(hud().focus.seen) : '')}
            >
              <small>Heat · {hud().focus.source}</small>
              <i>
                <em style={{ width: Math.min(100, Math.round(hud().focus.heat * 100)) + '%' }} />
              </i>
              {Math.round(hud().focus.heat * 100)}%
            </span>
          </div>
          <Show when={props.tracks && hud().orbit}>{(orbit) => <OrbitPlot track={orbit()} />}</Show>
          <Show when={hud().focus.to}>
            <span class="vb-pursuit">
              <Glyph name="focus" size={14} />
              {hud().focus.to!.name} · {actions().distance(hud().focus.to!.range)}
            </span>
          </Show>
          <Show when={hud().focus.deck && !hud().result}>
            <button
              class="vb-recall"
              disabled={hud().focus.returning}
              title={'Return ' + hud().focus.name + ' to Aurora'}
              aria-label={'Recall ' + hud().focus.name}
              onClick={() => actions().recall('focus')}
            >
              <Glyph name="reset" size={14} />
              {hud().focus.returning ? 'Returning' : 'Recall'}
            </button>
          </Show>
          <Show
            when={!actions().drawer() && (!hud().focus.deck || actions().launch() !== hud().focus.id) && lastLaunch()}
          >
            {(unit) => (
              <button
                class="vb-watch"
                onClick={(event) =>
                  actions().focus(unit().id, true, props.admiral && event.detail < 2 ? 'follow' : 'close')
                }
              >
                <Glyph name="camera" size={15} />
                Follow {unit().name}
              </button>
            )}
          </Show>
        </div>
        <div class="vb-command" data-searching={searching()} data-waiting={!!waiting()}>
          <Show when={!searching()} fallback={
            <>
              <div class="vb-scan" data-incoming={!!inbound()}>
                <Glyph name={inbound() ? 'shield' : 'radar'} size={22} />
                <div>
                  <strong>{inbound() ? inbound() + ' inbound' : 'Searching for contacts'}</strong>
                  <small>{inbound() ? 'Locating launchers' : hud().posture === 'radar' ? 'Active radar · Position exposed'
                    : hud().posture === 'silent' ? 'Silent running' : 'Passive watch · Fleet link'}</small>
                </div>
              </div>
              <button aria-pressed={hud().posture === 'radar' ? 'true' : 'false'}
                title="Active radar reveals our position. Switch off to share passive tracks."
                onClick={() => {
                  actions().select([hud().flagId]);
                  actions().posture(hud().posture === 'radar' ? 'link' : 'radar');
                }}>Radar {hud().posture === 'radar' ? 'on' : 'off'}</button>
              <button onClick={() => inbound() ? props.overview?.() : actions().panel('contacts')}>
                {inbound() ? 'Fit threats' : 'Fleet tracks'}
              </button>
            </>
          }>
            <button
              class="vb-target"
              aria-label="Choose battle target"
              aria-expanded={actions().drawer() === 'target' ? 'true' : 'false'}
              disabled={!!hud().result}
              onClick={() => actions().panel('target')}
            >
              <Glyph name="focus" size={19} />
              <span class="vb-lock">
                <small>{hud().flagship} target</small>
                {hud().target?.name ?? (hud().unseen ? 'Nothing found' : 'None')}{' '}
                <Show when={hud().target?.resolved}>
                  <em>{hud().target!.hp}%</em>
                </Show>
              </span>
              <Show when={hud().target}>
                {(target) => (
                  <span title={hud().source + ' · ' + (target().stage ?? 'No track') + ' · placed to ' + actions().distance(target().error)}>
                    {actions().distance(target().range)}
                    <small>{hud().masked && !waiting() ? 'Behind ' + (hud().fleet?.field.name ?? 'a world') : (target().stage ?? hud().source)}
                      {props.admiral && !props.compact && !waiting() && target().stage === 'Bearing' && ' ±' + actions().distance(target().error)}</small>
                  </span>
                )}
              </Show>
              <Show when={props.compact}>
                <i style={{ width: (hud().target?.resolved ? hud().target!.hp : 0) + '%' }} />
              </Show>
              <Glyph name="down" size={15} />
            </button>
            <Show when={props.compact}>
              <button
                class="vb-next"
                aria-label="Next hostile target"
                title="Next hostile target"
                disabled={!!hud().result || hud().contacts.filter((c) => !c.friendly && !!c.hp).length < 2}
                onClick={() => actions().nextTarget()}
              >
                <Glyph name="forward" size={18} />
              </button>
            </Show>
            <label class="vb-salvo">
              <small>Salvo</small>
              <select
                aria-label="Rounds in a salvo"
                value={actions().salvo()}
                onChange={(e) => actions().setSalvo(Number(e.currentTarget.value))}
              >
                <For each={salvos}>{(count) => <option value={count}>{count}</option>}</For>
              </select>
            </label>
          </Show>
          <Show when={waiting()}>
            <div class="vb-window">
              <span title={shellsOf.map(s => s + ' · ' + hud().blocked[s]).join('\n')}>{obstruction()}</span>
              <button aria-pressed={actions().shotWatch() ? 'true' : 'false'}
                title="Pause when a selected ship can fire on this target. Resume the clock to continue."
                onClick={() => actions().toggleShotWatch()}>
                <Glyph name="focus" size={16} />{actions().shotWatch() ? 'Cancel watch' : 'Pause for shot'}
              </button>
            </div>
          </Show>
          <For each={searching() || waiting() ? watchOrders : orders}>
            {(item) => {
              const remaining = () => Math.max(0, hud().ready[item.action] - hud().time);
              const left = () => hud().ammo[item.action];
              const hold = () => hud().blocked[item.action];
              const quote = () => (item.action in hud().quotes ? hud().quotes[item.action as Shell] : undefined);
              // The carrier sends her fighters a squadron at a time, and counts the squadrons left.
              const name = () => item.action === 'Slugs' ? hud().gun : (item.action === 'Wing' && hud().squadrons ? 'Squadron' : item.name);
              return (
                <Show
                  when={item.action === 'Wing' && mission()}
                  fallback={
                    <button
                      class="vb-order"
                      data-action={item.action}
                      data-reloading={remaining() > 0}
                      aria-label={
                        item.action === 'Evade'
                          ? hud().evading
                            ? 'Stop evading'
                            : 'Evade'
                          : 'Launch ' + name().toLowerCase() + (hold() ? ' · ' + hold() : '')
                      }
                      aria-pressed={item.action === 'Evade' ? (hud().evading ? 'true' : 'false') : undefined}
                      title={
                        hold() ??
                        (quote()
                          ? 'Arrives in ' +
                            clock(quote()!.seconds) +
                            ' · about ' +
                            Math.round(quote()!.count * quote()!.chance) +
                            ' of ' +
                            quote()!.count +
                            ' get through'
                          : item.action === 'Evade'
                            ? 'Short burns across the line, never the same way twice'
                            : hud().squadrons
                              ? 'Launch the next ready squadron'
                              : undefined)
                      }
                      data-out-of-range={!!hold()}
                      disabled={!!hold() || !left() || !!hud().result || remaining() > 0}
                      onClick={() => actions().order(item.action)}
                    >
                      <Glyph name={item.icon} size={16} />
                      <span>{name()}</span>
                      <b>
                        {item.action === 'Evade'
                          ? hud().evading
                            ? 'On'
                            : 'Off'
                          : remaining() > 0
                            ? remaining().toFixed(1) + 's'
                            : left()}
                      </b>
                      <small>
                        {(props.admiral && hold()?.startsWith('Fix ±') ? hold()?.split(' · ')[1] : hold()?.split(' · ')[0]) ??
                          (quote() ? clock(quote()!.seconds) + ' · ' + Math.round(100 * quote()!.chance) + '%' : '')}
                      </small>
                    </button>
                  }
                >
                  <button
                    class="vb-order"
                    data-action="Attack"
                    aria-pressed={hud().attacking ? 'true' : 'false'}
                    aria-label={hud().attacking ? 'Stop attack' : 'Attack target'}
                    title={hud().attacking ? 'Stop automatic attack' : 'Approach and fire on the selected target'}
                    disabled={!!hud().result || !hud().target || !hud().selection}
                    onClick={() => actions().directAttack()}
                  >
                    <Glyph name="focus" size={16} />
                    <span>
                      {hud().attacking ? 'Stop' : 'Attack'}
                      {hud().selection > 1 ? ' · ' + hud().selection : ''}
                    </span>
                  </button>
                </Show>
              );
            }}
          </For>
          <Show when={props.compact}>
            <button class="vb-fit" aria-label="Fit battle" title="Frame the engagement" onClick={() => props.fit?.()}>
              <Glyph name="focus" size={18} />
              <span>Fit</span>
            </button>
            <button
              class="vb-view"
              aria-label="Battle view"
              aria-expanded={props.tools ? 'true' : 'false'}
              onClick={() => props.toggleTools?.()}
            >
              <Glyph name="cube" size={18} />
              <span>View</span>
            </button>
          </Show>
        </div>
      </div>
      <Show when={actions().drawer() === 'events'}>
        <BattleTimeline controls={props.controls} />
      </Show>
      <Show when={actions().drawer() === 'scenarios'}>
        <BattleScenarios controls={props.controls} />
      </Show>
      <BattleContacts controls={props.controls} admiral={props.admiral} compact={props.compact} />
      <Show when={hud().result && actions().drawer() !== 'scenarios'}>
        <Says word="result" />
        <section class="vb-result" role="status">
          <small>
            {hud().exercise ?? 'Battle'} · {clock(hud().elapsed)}
          </small>
          <h2>{hud().result}</h2>
          <Show when={hud().report.after}><p class="bb-outcome">{hud().report.after}</p></Show>
          <p>{hud().flagship} · {hud().health}% hull</p>
          <p>Remaining · {hud().report.missiles} missiles · {hud().report.torpedoes} torpedoes</p>
          <Show when={hud().squadrons?.reduce((n, s) => n + s.lost, 0)}>
            {lost => <p>Fighters lost · {lost()} · {hud().exercise ? 'Training only' : 'Repair at Damage control'}</p>}
          </Show>
          <Show when={losses().length}><p>Lost · {losses().join(', ')}</p></Show>
          <Show when={props.debrief}><p>{props.debrief}</p></Show>
          <Show when={mission()}>
            {(link) => (
              <p>
                {link().order.name} · {link().world}
                <br />
                {link().members.length > 1
                  ? link().members.length + ' ships returning to Earth'
                  : hud().flagship + (hud().outcome === 'disabled' ? ' under tow' : ' returning to Earth')}
              </p>
            )}
          </Show>
          <Show when={!hud().practice && hud().deployed}>
            <p>Recovering {hud().deployed} · Hide battle to follow landings</p>
          </Show>
          <Show when={!hud().practice && !actions().noChoice()}><NextRaid controls={actions()} /></Show>
          <div>
            <Show when={!mission() && !actions().noChoice()}>
              <button onClick={() => actions().restart()}>Restart battle</button>
              <ChooseScenario controls={actions()} />
            </Show>
            <button onClick={() => props.close()}>{exitLabel()}</button>
          </div>
        </section>
      </Show>
    </section>
  );
}
