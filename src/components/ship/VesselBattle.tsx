import { fighterGroups } from '~/engine/fighter-command';
import type { Craft } from '~/engine/aurora/sortie';
import { orbitTrack } from '~/engine/orbit-track';
import { OrbitPlot } from './OrbitPlot';
import { For, Show, createSignal } from 'solid-js';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import type { Wing } from '~/lib/flight/aurora/grid';
import {
  VesselBattle,
  battleLimit,
  weaponRange,
  battleSubject,
  isRound,
  rangeTo,
  wreckLife,
  type BattleScenario,
  type FlagArmor,
  type Order,
  type Unit,
  type Wreck,
} from '~/engine/vessel-battle';
import { AdmiralOrbit } from '~/engine/admiral-orbit';
import { engagementId, type Intercept } from '~/lib/vessel/orders';
import type { InterceptCommand } from '~/engine/fleet-intercepts';
import type { BattleField } from '~/engine/battle-field';
import { heatReach, type TrackLayers, type TrackSource } from '~/engine/battle-tracks';
import { canCommand, type Formation, type Instruction } from '~/engine/fleet-orders';
import { spotName } from '~/engine/aurora/squadrons';
import type { BattleLayer } from '~/engine/vessel-battle-view';
import './vessel-battle.css';

export const admiralRates = [0.25, 1, 1.5, 2, 3, 4, 6, 12];
export const orders = [
  { action: 'Missiles', name: 'Missile', icon: 'rocket' },
  { action: 'Torpedoes', name: 'Torpedo', icon: 'forward' },
  { action: 'Wing', name: 'Fighter', icon: 'ship' },
  { action: 'Evade', name: 'Evade', icon: 'evade' },
] as const;
export const battleDistance = (m: number) =>
  m >= 1000 ? (m / 1000).toFixed(m >= 10000 ? 0 : 1) + ' km' : Math.round(m) + ' m';
const clock = (time: number) =>
  [Math.floor(time / 60), Math.floor(time % 60)].map((n) => String(n).padStart(2, '0')).join(':');
const health = (unit: Unit) => Math.ceil((100 * unit.hp) / unit.maxHp);
const glyph = (u: Unit): 'rocket' | 'station' | 'ship' =>
  isRound(u) ? 'rocket' : u.kind === 'Ship' ? 'station' : 'ship';
const callSign = (u: Unit) => (isRound(u) ? u.kind + ' ' + u.name : u.name);
// How each track is held, in the words of the plot.
const sources: Record<TrackSource, string> = {
  Link: 'Fleet link',
  Radar: 'Radar',
  Heat: 'Heat only',
  Lost: 'Extrapolated',
};
const trackKinds: { key: keyof TrackLayers; name: string; note: string }[] = [
  { key: 'ranges', name: 'Ranges', note: 'Radar, missiles, torpedoes and point defense' },
  { key: 'history', name: 'History', note: 'Where each contact has been' },
  { key: 'forecast', name: 'Extrapolated', note: 'Its coast ahead, with time marks' },
  { key: 'possible', name: 'Possible', note: 'Everything its drive can reach' },
  { key: 'heat', name: 'Heat', note: 'Drive plumes, hot wakes, cold contacts' },
];

// Publish immutable readings at instrument speed. The 3D view uses every tick.
function readings(game: VesselBattle, selection: number) {
  // A hull that has just been lost is still watched while it comes apart.
  const focus = game.get(selection) ?? game.wrecks.find((w) => w.unit.id === selection)?.unit ?? game.flag;
  const target = game.get(game.lock);
  const shooters = game.shooters;
  const ammo = { ...game.ammo };
  const ready = { ...game.ready };
  const blocked: Partial<Record<Order, string>> = {};
  const distance = target && Math.min(...(shooters.length ? shooters : [game.flag]).map((u) => rangeTo(u, target)));
  if (game.staged) {
    for (const action of ['Missiles', 'Torpedoes', 'Evade'] as const) {
      const loaded = shooters.filter((u) => (u.rack ?? game).ammo[action]);
      const inRange = loaded.filter((u) => action === 'Evade' || (target && game.solution(u, target, action)));
      ammo[action] = loaded.reduce((sum, u) => sum + (u.rack ?? game).ammo[action], 0);
      ready[action] = inRange.length ? Math.min(...inRange.map((u) => (u.rack ?? game).ready[action])) : 0;
      if (action !== 'Evade' && loaded.length && !inRange.length)
        blocked[action] =
          (distance ?? 0) - (target && target.length > 8000 ? target.length / 2 : 0) > weaponRange[action]
            ? battleDistance(weaponRange[action])
            : 'No lock';
    }
  }
  const to = game.get(focus.target);
  const track = game.tracks.of(focus);
  const heat = Math.min(1.25, track?.heat ?? 0);
  return {
    orbit: game.field && orbitTrack(game.field, focus, game.origin),
    fleet: game.commands?.summary,
    result: game.result,
    flagship: game.flag.name,
    intercept: game.intercept,
    outcome: game.outcome,
    attacking: !!shooters.length && shooters.every((u) => game.commands?.tasks.get(u.id)?.kind === 'Attack'),
    selection: shooters.length,
    closing: game.closing,
    radar: game.tracks.shipRange,
    source: target && game.tracks.of(target)?.source,
    masked: target && game.field?.occluded(game.flag.position, target.position, game.origin),
    blocked,
    time: game.time,
    elapsed: game.battleTime,
    shared: !!game.deck,
    operating: !!game.deck && game.operating,
    fighting: game.fighting,
    patrolling: game.patrolling,
    deployed: game.deck?.active.length ?? 0,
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
    health: health(game.flag),
    raiders: game.targets.filter((u) => u.kind === 'Ship').length,
    target: target && { id: target.id, name: target.name, hp: health(target), range: distance! },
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
      to: to && to.name + ' · ' + battleDistance(rangeTo(focus, to)),
      load: focus.load,
      dv: focus.deltaV,
      speed: Math.hypot(...focus.velocity),
      heat,
      // Range at which this plume alone still gives a track.
      seen: heatReach(focus.kind, focus.length, heat),
      source: sources[track?.source ?? (focus.friendly ? 'Link' : 'Radar')],
      track: game.orbit?.track(focus, game.origin),
      flagship: focus === game.flag,
    },
    contacts: game.units.map((u) => ({
      id: u.id,
      name: callSign(u),
      friendly: u.friendly,
      icon: glyph(u),
      kind: u.kind,
      squadron: u.deck?.seat?.squadron,
      hp: isRound(u) ? undefined : health(u),
      target: game.get(u.target)?.name,
      range: rangeTo(game.flag, u),
      source: u.friendly ? undefined : sources[game.tracks.of(u)?.source ?? 'Radar'],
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
  frame: (wide: boolean) => void,
  wing: () => Wing,
  holdView?: () => void,
  field?: () => BattleField | undefined,
  launchHold?: (craft: Craft) => string | undefined,
  // Aurora's magazines: what her ready racks hold as a fight opens, how far
  // her sensors reach, and where each round fired is struck off.
  magazine?: {
    kit: () => { Missiles: number; Torpedoes: number; reach: number };
    spend: (round: 'Missiles' | 'Torpedoes') => void;
  },
  damage?: BattleDamage,
  // Who a fight joined now brings besides the exercise's own: a raid's named
  // ships, and the ships that sail with her.
  cast?: () => BattleScenario | undefined,
) {
  let game: VesselBattle | undefined;
  // Tell the battle what her circuits allow and how much hull she has left.
  // A deployed ship fights under her own flag, and Aurora's state is not hers.
  function brief() {
    if (!game || !damage || game.intercept) return;
    const { hull, ...ready } = damage.status();
    Object.assign(game.readiness, ready);
    game.setHull(hull);
  }
  const [armed, arm] = createSignal<'Move' | 'Attack'>();
  let selected = 0,
    published = 0;
  const wreckSeen = new WeakMap<Wreck, number>();
  const [enabled, enable] = createSignal(false);
  const [data, setData] = createSignal<ReturnType<typeof readings>>();
  const hud = () => data()!;
  const [playing, run] = createSignal(false);
  const [advancing, setAdvancing] = createSignal(false);
  function closeRange() {
    if (!game?.closing) return;
    run(!advancing());
    setAdvancing(!advancing());
    wake();
  }
  const sharedClock = () => !!data()?.operating;
  const [flight, setFlight] = createSignal<ReturnType<typeof fighterGroups>>();
  const running = () => (enabled() || sharedClock()) && playing() && !flight();
  const status = () => {
    const { result, time, health } = hud();
    if (result) return health ? 'Won' : 'Lost';
    return running() ? clock(time) : 'Paused';
  };
  const [speed, setSpeed] = createSignal(1);
  const [drawer, open] = createSignal<'contacts' | 'target'>();
  const [filter, setFilter] = createSignal('All');
  const [launch, setLaunch] = createSignal<number>();
  const [spectator, setSpectator] = createSignal<number>();
  function watch(id?: number) {
    setSpectator(id);
    wake();
  }
  const watched = () => battleSubject(hud().contacts, spectator() ?? hud().focus.id);

  function publish() {
    if (game) setData(readings(game, selected));
    wake();
  }
  function briefFighter(id: number) {
    if (!enabled() || !game?.commands || !game.fighting || game.result) return;
    const group = fighterGroups(game, id);
    if (group) {
      open(undefined);
      setFlight(group);
    }
  }
  function dismissFlight() {
    setFlight(undefined);
    wake();
  }
  function select(ids: number[], additive = false) {
    if (!additive && ids.length === 1) briefFighter(ids[0]);
    game?.commands?.select(ids, additive);
    arm(undefined);
    publish();
  }
  function formation(value: Formation) {
    if (game?.commands) game.commands.formation = value;
    publish();
  }
  function issue(order: Instruction) {
    if (!game?.commands) return;
    const accepted = game.commands.issue(order);
    if (accepted || !game.commands.members.length) arm(undefined);
    publish();
    return accepted;
  }
  function toggle() {
    if (!game || (game.result && !(game.deck && game.operating))) return;
    setAdvancing(false);
    run(!playing());
    wake();
  }
  function setLock(id: number) {
    // The interceptor's quick Attack follows the same lock as its weapons.
    if (!game) return;
    game.selectTarget(id);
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
    briefFighter(id);
    if (game.commands && canCommand(unit)) game.commands.select([id]);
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
  function start(keepInventory = false) {
    setFlight(undefined);
    setAdvancing(false);
    const local = field?.();
    arm(undefined);
    const previous = keepInventory || local instanceof AdmiralOrbit ? game?.deck : undefined;
    game = new VesselBattle(wing(), local, !!local);
    if (previous && game.deck) game.deck.restore(previous);
    const kit = magazine?.kit();
    if (kit) {
      game.ammo.Missiles = kit.Missiles;
      game.ammo.Torpedoes = kit.Torpedoes;
      game.tracks.reach = kit.reach;
      game.onFire = magazine!.spend;
    }
    if (damage) {
      damage.muster?.();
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
  function join(combat: boolean, escort?: string) {
    if (!game || (game.deck && !game.operating && (!game.result || !combat))) start(true);
    if (game?.deck) {
      if (combat) {
        if (!game.fighting && !game.result) game.scenario = cast?.();
        game.engage();
      } else game.assemble();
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
    if (home.game?.orbit && home.game.fighting && !home.game.result)
      saved.set('home', encode({ game: home.game, selected: home.selected, speed: home.speed }));
    return saved.size ? [...saved] : undefined;
  }
  function restore(raw: unknown) {
    if (!Array.isArray(raw)) return;
    for (const pair of raw) {
      if (!Array.isArray(pair) || pair.length !== 2) continue;
      const [id, entry] = pair as [string, Saved];
      if (typeof id !== 'string' || entry?.state?.version !== 1 || !admiralRates.includes(entry.speed)) continue;
      if (id !== 'home') {
        unloaded.set(id, entry);
        continue;
      }
      const orbit = field?.();
      if (!(orbit instanceof AdmiralOrbit)) continue;
      try {
        const restored = new VesselBattle(wing(), orbit, true);
        restored.resume(entry.state);
        restored.onFire = magazine?.spend;
        // Her hull is still her own: hits go on landing on the grid.
        if (damage) restored.armor = damage.armor;
        game = restored;
        brief();
        selected = game.get(entry.selected)?.id ?? game.flag.id;
        setSpeed(entry.speed);
        run(false);
        publish();
      } catch {
        // The voyage may already have advanced in another view.
      }
    }
  }
  function parkLocal() {
    return { game, selected, running: playing(), enabled: enabled(), speed: speed(), launch: launch() };
  }
  let local: ReturnType<typeof parkLocal> | undefined;
  function takeCommand(mission: InterceptCommand, field: BattleField) {
    if (local) return;
    local = parkLocal();
    setAdvancing(false);
    const id = engagementId(mission.order);
    const saved = links.get(id);
    const disk = unloaded.get(id);
    game = saved?.game ?? new VesselBattle(wing(), field, false, mission);
    if (saved) game.reinforce(mission);
    else if (disk) {
      unloaded.delete(id);
      try {
        game.resume(disk.state);
      } catch {
        game = new VesselBattle(wing(), field, false, mission);
        game.message = 'Invalid save · Rejoined formation';
      }
    }
    const previous = saved ?? disk;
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
      run(true);
    }
  }
  function held(craft: Craft) {
    const reason = launchHold?.(craft);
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
  function hide() {
    setFlight(undefined);
    arm(undefined);
    enable(false);
    setSpectator(undefined);
    open(undefined);
    wake();
  }
  function restart() {
    if (game?.intercept) return;
    if (game?.deck?.active.length && !globalThis.confirm('Restart the exercise and reset all deployed craft?')) return;
    damage?.refit?.();
    start();
    if (game) game.scenario = cast?.();
    game?.engage();
    publish();
    frame(!!game?.commands);
  }
  function order(action: Order) {
    if (action === 'Wing' && game?.deck && held('eagles')) return;
    brief();
    const unit = game?.order(action);
    // A launcher her circuits have lost says so on the battle bar.
    if (!unit) return publish();
    if (unit !== game?.flag) setLaunch(unit.id);
    publish();
  }
  function panel(mode: 'contacts' | 'target') {
    setFilter('All');
    open(drawer() === mode ? undefined : mode);
  }
  function tick(now: number, seconds: number, canReframe: boolean): BattleLayer | undefined {
    if (!game || (!enabled() && !(game.deck && game.operating))) return;
    if (running()) {
      brief();
      if (advancing() && game.closing) {
        // Step to the first firing solution without skipping through it.
        game.advance(Math.min(6, seconds * 24), true);
        if (!game.closing || game.result) {
          setAdvancing(false);
          run(false);
          publish();
        }
      } else game.advance(seconds * speed());
    }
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
      setData(readings(game, selected));
      published = now;
    }
    if (!enabled()) return;
    const watching = spectator();
    return {
      game,
      focus: contact,
      spectator: watching === undefined ? undefined : battleSubject(game.units, watching),
      control:
        game.commands && !game.result
          ? {
              get armed() {
                return armed();
              },
              select,
              issue,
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
    closeRange,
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
    arm: (value?: 'Move' | 'Attack') => {
      arm(value);
      wake();
    },
    select,
    formation,
    issue,
    flight,
    dismissFlight,
    assignFlight(ids: number[], order?: Instruction) {
      if (!game?.commands || !ids.length) return;
      game.commands.select(ids);
      arm(undefined);
      if (order && !issue(order)) return;
      dismissFlight();
      publish();
    },
    // Clear away a fight that is decided, so the next one joined is new.
    // False while one is still being fought, or her craft are still out.
    fresh() {
      if (!game) return true;
      if (game.intercept || (game.fighting && !game.result)) return false;
      if (!game.result) return true;
      if (game.deck?.active.length) return false;
      start(true);
      return true;
    },
    show: (escort?: string) => join(true, escort),
    command: (escort?: string) => join(false, escort),
    standDown() {
      if (!game?.standDown()) return false;
      hide();
      run(false);
      publish();
      return true;
    },
    hide,
    tick,
    running,
    status,
    toggle,
    setSpeed(value: number) {
      setAdvancing(false);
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

  return (
    <Show when={actions().drawer()}>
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
                    <Glyph name={c().icon} size={16} />
                    <span>
                      {wingOf(c().squadron)?.name ?? c().name}
                      <small>
                        {c().friendly ? 'Allied' : 'Hostile'} ·{' '}
                        {wingOf(c().squadron)
                          ? wingOf(c().squadron)!.stage + ' · ' + wingOf(c().squadron)!.out + ' out'
                          : c().target
                            ? '→ ' + c().target
                            : c().kind}
                        {c().source ? ' · ' + c().source : ''}
                      </small>
                    </span>
                    <span>
                      {battleDistance(c().range)}
                      <small>{c().hp ? c().hp + '% hull' : 'In flight'}</small>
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
      <select
        aria-label="Battle speed"
        value={actions().advancing() ? 24 : actions().speed()}
        onChange={(e) => {
          actions().setSpeed(Number(e.currentTarget.value));
        }}
      >
        <Show when={actions().advancing()}>
          <option value={24}>24×</option>
        </Show>
        <For each={hud().shared ? admiralRates : [0.25, 1, 2, 4, 12]}>
          {(rate) => <option value={rate}>{rate}×</option>}
        </For>
      </select>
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

export function VesselBattlePanel(props: {
  controls: ReturnType<typeof createBattleControls>;
  tactical: boolean;
  admiral?: boolean;
  panning?: boolean;
  compact?: boolean;
  tools?: boolean;
  toggleTools?: () => void;
  circular?: () => void;
  switchGrid?: () => void;
  onGrid?: boolean;
  fit?: () => void;
  tracks?: boolean;
  // On an orbital or solar chart the contacts are plotted at Aurora's fix.
  chart?: boolean;
  // What this call to battle stations is, by where it was sounded.
  encounter?: string;
  // Her fires and open hull, and the plot that fights them.
  damage?: { casualties: number; open: boolean; toggle: () => void };
  close: () => void;
}) {
  const actions = () => props.controls;
  const hud = () => actions().hud();
  const mission = () => hud().intercept;
  const exitLabel = () => (mission() ? 'Back to threats' : 'Hide battle');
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
                  {hud().raiders} raider{hud().raiders === 1 ? '' : 's'}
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
          <span>Contacts</span> <b>{hud().contacts.length}</b>
        </button>
        <Show when={!mission()}>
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
            <button onClick={() => props.circular?.()} aria-label="Circular battle view">
              <Glyph name="radar" size={15} /> Circular
            </button>
            <Show when={props.switchGrid}>
              <button onClick={() => props.switchGrid?.()}>{props.onGrid ? 'Fleet' : 'Grid'}</button>
            </Show>
          </nav>
        </Show>
        <span aria-live="off">
          <Show
            when={hud().closing}
            fallback={
              <>
                {mission() ? 'Time' : 'Hold'} {clock(Math.ceil(Math.max(0, battleLimit - hud().elapsed)))}
              </>
            }
          >
            {hud().masked ? 'Occluded' : hud().source === 'Radar' ? 'Radar lock' : 'Outside radar'}
          </Show>
        </span>
        <div>
          <Show
            when={hud().closing}
            fallback={
              <>
                <Show when={mission()}>{(link) => <b>{link().world} · </b>}</Show>
                {hud().message}
              </>
            }
          >
            <b>{hud().fleet?.field.name} · Approach</b> · Radar {battleDistance(hud().radar)}
          </Show>
        </div>
      </div>
      <div class="vb-desk">
        <div class="vb-info" data-home={hud().focus.flagship && !props.panning}>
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
              {Math.round(hud().focus.dv)} m/s
            </span>
            <span
              class="vb-heat"
              title={hud().focus.source + ' track · a plume this hot is seen from ' + battleDistance(hud().focus.seen)}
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
              {hud().focus.to}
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
        <Show when={hud().closing && !hud().result}>
          <button
            class="vb-approach"
            aria-label={actions().advancing() ? 'Pause approach' : 'Close range at 24×'}
            onClick={() => actions().closeRange()}
            title="Advance at 24× and pause at weapons range"
            aria-pressed={actions().advancing() ? 'true' : 'false'}
          >
            <Glyph name={actions().advancing() ? 'clockwise' : 'forward'} size={15} />
            <span>{actions().advancing() ? 'Pause approach' : 'Close range'}</span> <b>24×</b>
          </button>
        </Show>
        <div class="vb-command">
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
              {hud().target?.name ?? 'None'} <em>{hud().target?.hp ?? 0}%</em>
            </span>
            <span>{battleDistance(hud().target?.range ?? 0)}</span>
            <Show when={props.compact}>
              <i style={{ width: (hud().target?.hp ?? 0) + '%' }} />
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
          <For each={orders}>
            {(item) => {
              const remaining = () => Math.max(0, hud().ready[item.action] - hud().time);
              const left = () => hud().ammo[item.action];
              const hold = () => hud().blocked[item.action];
              // The carrier sends her fighters a squadron at a time, and counts the squadrons left.
              const name = () => (item.action === 'Wing' && hud().squadrons ? 'Squadron' : item.name);
              return (
                <Show
                  when={item.action === 'Wing' && mission()}
                  fallback={
                    <button
                      class="vb-order"
                      data-action={item.action}
                      data-reloading={remaining() > 0}
                      aria-label={item.action === 'Evade' ? 'Evade' : 'Launch ' + name().toLowerCase()}
                      title={
                        hold()
                          ? 'Requires radar lock within ' +
                            battleDistance(weaponRange[item.action as keyof typeof weaponRange])
                          : item.action === 'Wing' && hud().squadrons
                            ? 'Launch the next ready squadron'
                            : undefined
                      }
                      data-out-of-range={!!hold()}
                      disabled={!!hold() || !left() || !!hud().result || remaining() > 0}
                      onClick={() => actions().order(item.action)}
                    >
                      <Glyph name={item.icon} size={16} />
                      <span>{name()}</span>
                      <b>{hold() ?? (remaining() > 0 ? remaining().toFixed(1) + 's' : left())}</b>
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
      <BattleContacts controls={props.controls} admiral={props.admiral} compact={props.compact} />
      <Show when={hud().result}>
        <section class="vb-result" role="status">
          <small>Battle · {clock(hud().elapsed)}</small>
          <h2>{hud().result}</h2>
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
          <Show when={hud().deployed}>
            <p>Recovering {hud().deployed} · Hide battle to follow landings</p>
          </Show>
          <div>
            <Show when={!mission()}>
              <button onClick={() => actions().restart()}>Restart battle</button>
            </Show>
            <button onClick={() => props.close()}>{exitLabel()}</button>
          </div>
        </section>
      </Show>
    </section>
  );
}
