import { createMemo, createSignal } from 'solid-js';
import type { createBattleControls } from './VesselBattle';
import type { GridReading } from '~/engine/admiral-local';
import { battleGridFit, type LocalTools } from '~/engine/local-plot';
import type { GridFormation, GridShape } from '~/engine/grid-formation';
import { BATTLE_GRID_KM } from '~/engine/admiral-zoom';
import { canCommand } from '~/engine/fleet-orders';
import {
  planLocalGroup,
  destination,
  localAssignment,
  heightLimit,
  localShip,
  metres,
  type Cell,
} from '~/engine/local-command';
import type { DeckStatus } from '~/engine/ship-ports';

type Controls = ReturnType<typeof createBattleControls>;
const eta = (s: number) =>
  s >= 3600 ? (s / 3600).toFixed(1) + ' h' : s >= 60 ? Math.ceil(s / 60) + ' min' : Math.ceil(s) + ' s';

export function createLocalOrders(
  grid: () => GridReading | undefined,
  status: () => DeckStatus,
  battle: Controls,
  wake: () => void,
  begin: (keys: string[]) => void,
  inspect: (key: string) => void,
  allowed: () => boolean,
  flagshipHold: () => string | undefined,
  dispatch: (keys: string[], cell?: Cell, layout?: GridFormation) => string | undefined,
) {
  const active = createMemo(() => !!grid() && battle.enabled() && !!battle.hud()?.fleet);
  const [overview, setOverview] = createSignal(() => {
    active();
    return false;
  });
  const detail = createMemo(() => active() && !overview());
  const frameId = createMemo(() => [grid()?.center.host, grid()?.center.key, detail()].join('|'));
  const [keys, setKeys] = createSignal<string[]>(() => {
    frameId();
    return [];
  });
  const key = () => keys()[0] ?? '';
  const [boxing, setBoxing] = createSignal(() => {
    frameId();
    return false;
  });
  const [editing, setEditing] = createSignal(() => {
    frameId();
    return false;
  });
  const fleetFormation = createMemo(() => (detail() ? battle.hud().fleet?.formation : undefined));
  const [customShape, setCustomShape] = createSignal<GridShape | undefined>(() => {
    frameId();
    fleetFormation();
    return undefined;
  });
  const [manualSpacing, setSpacing] = createSignal<number | undefined>(() => {
    frameId();
    return undefined;
  });
  const [manualRange, setRange] = createSignal<number>();
  const [focus, setFocus] = createSignal<number>();
  const framing = createMemo(() => detail() && battle.hud() && battleGridFit(battle.game()!, focus()));
  const range = () => manualRange() ?? (framing() || undefined)?.radius ?? 18;
  const roster = () => (active() ? battle.hud().fleet!.roster : []);
  const selected = createMemo(() => roster().filter((u) => u.selected));
  const options = createMemo(() => grid()?.vessels.filter((p) => p.key === 'aurora' || localShip(p.key)) ?? []);
  const name = () => options().find((p) => p.key === key())?.name;
  const selection = createMemo(() =>
    detail()
      ? selected()
          .map((u) => u.id)
          .join(',')
      : keys().join(','),
  );
  // A change of unit or reference frame cancels a draft in the same update.
  const [draft, setDraft] = createSignal<Cell | undefined>(() => {
    frameId();
    selection();
    return undefined;
  });
  const [note, setNote] = createSignal(() => {
    frameId();
    selection();
    return '';
  });
  const members = createMemo(() =>
    detail()
      ? selected().map((u) => ({ key: String(u.id), name: u.name }))
      : keys().map((k) => ({ key: k, name: options().find((p) => p.key === k)?.name ?? k })),
  );
  const grouped = () => members().length > 1;
  const shape = () => customShape() ?? (detail() ? undefined : 'Line');
  const spacing = () => manualSpacing() ?? (detail() ? 1.5 : Math.max(1, (draft()?.block ?? grid()?.block ?? 4) / 4));
  const layout = () => {
    const value = shape();
    return grouped() && value ? { shape: value, spacing: spacing() * (detail() ? 1000 : 1) } : undefined;
  };
  function configure(value: GridShape | undefined, gap?: number) {
    setCustomShape(value);
    setSpacing(gap);
    setNote('');
    wake();
  }
  function box() {
    setEditing(false);
    setBoxing((b) => !b);
    if (battle.armed()) battle.arm();
    setNote('');
    wake();
  }
  const closeShip = (id: string) => id === 'aurora' || id === 'fleet/vigil';
  const hasTrack = (id: string) => !!localAssignment(status(), id);
  function editGroup() {
    clear();
    setEditing((value) => !value);
  }
  function toggleMember(id: string) {
    clear();
    setKeys((list) => (list.includes(id) ? list.filter((k) => k !== id) : [...list, id]));
  }
  function selectAll() {
    clear();
    setKeys(options().map((p) => p.key));
  }
  function selectBox(ids: string[], additive: boolean) {
    if (!enabled()) return;
    setBoxing(false);
    setEditing(false);
    if (!ids.length) {
      setNote('No commandable ships in box');
      return;
    }
    clear();
    const current = members().map((p) => p.key);
    const group = additive ? [...new Set([...current, ...ids])] : ids;
    if (detail()) {
      if (group.length > 1 && !customShape()) setCustomShape('Line');
      battle.select(group.map(Number));
      return;
    }
    const ships = group.filter((id) => options().some((p) => p.key === id));
    // Keep the original close-up shortcut for a fresh escort-only box.
    // A mixed group, an additive gesture or an existing track stays in Local.
    if (!additive && ships.length && ships.every((id) => closeShip(id) && !hasTrack(id))) {
      setKeys([]);
      setOverview(false);
      begin(ships);
    } else setKeys(ships);
  }
  function remove(id: string) {
    clear();
    if (detail()) battle.select([Number(id)], true);
    else setKeys((list) => list.filter((k) => k !== id));
  }
  function clear() {
    setDraft(undefined);
    setNote('');
    wake();
  }
  function cancel() {
    clear();
    setKeys([]);
    setEditing(false);
    setBoxing(false);
    if (battle.armed()) battle.arm();
  }
  function choose(id: string) {
    clear();
    setBoxing(false);
    setEditing(false);
    if (detail()) {
      if (id) battle.select([Number(id)]);
      return;
    }
    if (closeShip(id) && !hasTrack(id)) {
      setKeys([]);
      setOverview(false);
      begin([id]);
    } else setKeys(id ? [id] : []);
  }
  function toggle() {
    cancel();
    setOverview((v) => !v);
  }
  function zoom(factor: number) {
    setRange(Math.max(0.25, Math.min(BATTLE_GRID_KM, range() * factor)));
    wake();
  }
  function fit() {
    setOverview(false);
    setFocus(undefined);
    setRange(undefined);
    clear();
  }
  function center(id: number, km?: number) {
    if (km !== undefined) setRange(km);
    setFocus(id || undefined);
    clear();
  }
  function contact(id: number, additive: boolean, context: boolean) {
    if (!enabled()) return;
    const game = battle.game(),
      unit = game?.get(id);
    if (!unit || !game || game.result) return;
    setBoxing(false);
    clear();
    if (!unit.friendly) {
      if (context || battle.armed() === 'Attack') battle.issue({ kind: 'Attack', target: id });
      else battle.lock(id);
    } else if (canCommand(unit)) battle.select([id], additive);
  }
  const enabled = () => !!grid() && allowed();
  const ready = () => enabled() && (detail() ? !!selected().length && !battle.hud().result : !!key() && !!name());
  function place(cell: Cell | string) {
    if (!ready()) return;
    if (detail() && battle.armed() === 'Attack') {
      setNote('Select a hostile contact');
      return;
    }
    if (typeof cell === 'string') {
      setNote(cell);
      wake();
      return;
    }
    setNote('');
    setEditing(false);
    setDraft((last) => ({ ...cell, z: Math.max(-heightLimit(cell), Math.min(heightLimit(cell), last?.z ?? 0)) }));
    wake();
  }
  function height(z: number) {
    if (!Number.isFinite(z)) return;
    setDraft((c) => c && { ...c, z: Math.max(-heightLimit(c), Math.min(heightLimit(c), z)) });
    setNote('');
    wake();
  }
  const assignments = createMemo(() => {
    if (!grid() || !keys().length) return [];
    return keys().map((id) => localAssignment(status(), id));
  });
  const canRecall = () => assignments().some((a) => a && !a.returning);
  function hold(ships: string[]) {
    const reason = ships.includes('aurora') && flagshipHold();
    if (reason) return reason;
    if (!ships.some(closeShip)) return;
    const hud = battle.hud();
    if (battle.remote()) return 'Leave the remote engagement first';
    if (hud?.operating && hud.fighting) return 'Finish the battle before moving this group';
    if (hud?.operating && hud.deployed) return 'Recover deployed craft first';
  }
  const quote = createMemo(() => {
    const cell = draft();
    if (!cell || !ready()) return;
    if (detail()) {
      // The quote is for now, and is asked again as the fight goes on.
      battle.hud();
      const game = battle.game();
      if (!game?.commands || cell.host !== 'battle') return;
      if (selected().some((u) => u.returning)) return { error: 'Deselect returning craft' };
      const movement = game.commands.previewMove(metres(destination(cell)), layout());
      if (movement.error) return { error: movement.error };
      if (movement.goals.some((goal) => Math.hypot(...goal.map((x, i) => x / 1000 - cell.origin[i])) > BATTLE_GRID_KM + 1e-6))
        return { error: 'Formation extends beyond the battle grid' };
      return {
        movement,
        text: eta(movement.seconds) + ' · ' + Math.ceil(movement.dv) + ' m/s Δv' + (movement.goals.length > 1 ? ' max' : ''),
      };
    }
    const reason = hold(keys());
    if (reason) return { error: reason };
    const courses = planLocalGroup(status(), keys(), cell, layout());
    if (typeof courses === 'string') return { error: courses };
    const peak = Math.max(...courses.map((p) => p.burn));
    return {
      courses,
      text: eta(courses[0].end - courses[0].start) + ' · ' + peak.toFixed(1) + ' km/s Δv' + (grouped() ? ' max' : ''),
    };
  });
  function send() {
    const cell = draft();
    if (!cell || !quote()?.text || !ready()) return;
    if (detail()) {
      battle.issue({ kind: 'Move', point: metres(destination(cell)), layout: layout(), beside: true });
      const warning = battle.game()?.commands?.warning;
      if (warning) {
        setNote(warning);
        return;
      }
    } else {
      const error = hold(keys()) ?? dispatch(keys(), cell, layout());
      if (error) {
        setNote(error);
        return;
      }
    }
    clear();
  }
  function recall() {
    const returning = keys().filter((_, i) => assignments()[i] && !assignments()[i]?.returning);
    const error = hold(returning) ?? dispatch(returning);
    clear();
    if (error) setNote(error);
  }
  function info() {
    inspect(key());
    cancel();
  }
  function message() {
    if (note()) return note();
    if (draft()) return quote()?.error ?? quote()?.text;
    if (detail()) {
      const hud = battle.hud(),
        first = selected()[0];
      if (hud.fleet?.warning) return hud.fleet.warning;
      if (battle.armed() === 'Attack') return 'Select a hostile contact';
      if (!first) return 'Select a friendly vessel';
      const longest = Math.max(...selected().map((u) => u.eta ?? 0));
      if (longest) return 'Move · ' + eta(longest);
      return first.action === 'Auto' || battle.armed() === 'Move' ? 'Pick a block' : first.action;
    }
    if (grouped() && assignments().some((a) => !a)) return 'Pick a block';
    const assignment = assignments()
      .filter((a) => !!a)
      .sort((a, b) => b.end - a.end)[0];
    if (assignment) {
      const seconds = assignment.end - status().state.elapsed;
      return seconds <= 0
        ? 'Holding position'
        : (assignment.returning ? 'Returning' : 'En route') + ' · ' + eta(seconds);
    }
    return key() ? 'Pick a block' : 'Select a ship';
  }
  function layer(): LocalTools | undefined {
    if (!grid()) return;
    return {
      key: ready() ? selection() : undefined,
      cell: ready() ? draft() : undefined,
      invalid: !!quote()?.error,
      courses: quote()?.courses,
      keys: keys(),
      flagship: status().freeFlight?.waypoint,
      frameId: frameId(),
      boxing: boxing(),
      canBox: enabled() && !(active() && battle.hud().result),
      selectBox,
      movement: quote()?.movement,
      detail: detail() ? range() : undefined,
      center: (framing() || undefined)?.center,
      place,
      zoom,
      contact,
    };
  }
  return {
    key,
    options,
    name,
    members,
    grouped,
    editing,
    editGroup,
    toggleMember,
    selectAll,
    keys,
    spacing,
    shape,
    configure,
    canRecall,
    box,
    boxing,
    remove,
    clear,
    cancel,
    choose,
    toggle,
    layer,
    detail,
    active,
    ready,
    enabled,
    range,
    zoom,
    fit,
    draft,
    height,
    quote,
    message,
    send,
    recall,
    info,
    focus,
    center,
    roster,
    selected,
    battle,
  };
}
export type LocalOrders = ReturnType<typeof createLocalOrders>;
