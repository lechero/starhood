import type { AirTrack, Box, PlotScene } from './types';
import { isRound } from './theme';

// What the plot remembers from one drawing to the next. Marks that would
// cover one another are pulled apart, and a label stands on one side of its
// mark. Both are worked out from where they were, so that nothing jumps: what
// has to move glides, and a label changes sides only when it has to.

export interface PlotMark {
  key: string;
  /** Who stands for all of them. */
  lead: AirTrack;
  members: AirTrack[];
  /** Her true place on the screen. */
  p: { x: number; y: number; depth: number };
  /** Where the mark is drawn. */
  x: number;
  y: number;
  width: number;
  mine: boolean;
  hot: boolean;
}
export interface Slot {
  side: number;
  /** From the mark to the middle of the label, in pixels. */
  dx: number;
  dy: number;
  alpha: number;
  /** Seconds it has stood where it may not, or has waited for room. */
  wait: number;
  seen: boolean;
}
export interface Outline {
  /** Metres are of no use here: pixels from the middle of the group, by angle. */
  rim: number[];
  seen: boolean;
}
export interface Loss {
  at: [number, number, number];
  name: string;
  friendly: boolean;
  big: boolean;
  /** Seconds it has been on the plot. */
  age: number;
}
export interface Burst {
  at: [number, number, number];
  from?: [number, number, number];
  how: 'Warhead' | 'Guns' | 'Stopped';
  friendly: boolean;
  age: number;
}
export interface PlotMemory {
  pulls: Map<string, [number, number]>;
  /** Who stood for whom in the last drawing. */
  lead: Map<number, number>;
  slots: Map<string, Slot>;
  /** What the group of a contact was called in the last drawing. */
  names: Map<number, string>;
  outlines: Map<string, Outline>;
  losses: Map<number, Loss>;
  bursts: Map<string, Burst>;
  /** What of it has been shown, for a battle that is held goes on reporting it. */
  told: Set<string>;
  /** What the close-up shows, where it looks, and how far it has faded in. */
  knot?: {
    /** Who is in it, and where each was in the last drawing. */
    ids: Map<number, readonly number[]>;
    center: [number, number, number];
    reach: number;
    idle: number;
    shown: number;
    memory: PlotMemory;
  };
  /** Which way from the middle the distances of the rings stand, and how long that has been in the way. */
  dial: { side: number; wait: number };
  /** Something still glides or fades, so there has to be another drawing. */
  moving: boolean;
}
export const freshMemory = (): PlotMemory => ({
  pulls: new Map(),
  lead: new Map(),
  slots: new Map(),
  names: new Map(),
  outlines: new Map(),
  losses: new Map(),
  bursts: new Map(),
  told: new Set(),
  dial: { side: 0, wait: 0 },
  moving: false,
});
/** The share of the way something goes in this drawing. All of it in the first one. */
export const pace = (seconds: number, rate: number) => (seconds > 0 ? 1 - Math.exp(-rate * seconds) : 1);

/** Pixels across for a mark. They are larger than life at every zoom. */
export function markWidth(t: Pick<AirTrack, 'kind' | 'model'>, reach: number, chosen = false) {
  const near = reach < 30_000 ? 1.5 : reach < 250_000 ? 1.3 : reach < 2_000_000 ? 1.15 : 1.05;
  const base = t.kind === 'Ship' ? 27 : t.kind === 'Slug' ? 7 : isRound(t) ? 11 : 18;
  return base * near * (chosen ? 1.15 : 1);
}

/** Those who fly together and would hide one another share a mark. Two who
 * shared one come apart a little later than they came together. */
export function bundle(scene: Pick<PlotScene, 'air' | 'frame' | 'view' | 'chosen' | 'marked' | 'memory'>): PlotMark[] {
  const { air, frame, view, chosen, marked, memory } = scene;
  const sets = new Map<string, AirTrack[]>();
  // On the lift or the catapult she is still aboard. Close up there is room to show it.
  const deck = air.carrier.length * frame.pixels > 60;
  for (const t of air.tracks) {
    if (t.held && !deck && t.flight !== chosen?.id && t.id !== marked?.id) continue;
    const key = t.flight ?? t.group ?? (isRound(t) ? 'R' + t.kind + t.friendly + t.target : 'T' + t.id);
    const list = sets.get(key);
    if (list) list.push(t);
    else sets.set(key, [t]);
  }
  const marks: PlotMark[] = [];
  const lead = new Map<number, number>();
  for (const list of sets.values()) {
    // A flight gets its orders as one, so it is one mark until there is room for four.
    const close = isRound(list[0]) ? 10 : list[0].flight ? 42 : 15;
    const left = list.map((t) => ({ t, p: frame.project(t.at), old: memory.lead.get(t.id) }));
    while (left.length) {
      const members = [left.shift()!];
      for (let i = 0; i < members.length; i++)
        for (let k = left.length - 1; k >= 0; k--) {
          const a = members[i],
            b = left[k];
          const reach = a.old !== undefined && a.old === b.old ? 1.45 * close : close;
          if (Math.abs(a.p.x - b.p.x) < reach && Math.hypot(a.p.x - b.p.x, a.p.y - b.p.y) < reach)
            members.push(...left.splice(k, 1));
        }
      const first =
        members.find(({ t }) => t.id === marked?.id) ??
        members.find(({ t }) => memory.lead.get(t.id) === t.id) ??
        members[0];
      const { t, p } = first;
      for (const m of members) lead.set(m.t.id, t.id);
      const mine = !!chosen && t.flight === chosen.id;
      const hot = !!marked && members.some((m) => m.t.id === marked.id);
      const width = markWidth(t, view.reach, mine || hot);
      marks.push({ key: 'T' + t.id, lead: t, members: members.map((m) => m.t), p, x: p.x, y: p.y, width, mine, hot });
    }
  }
  memory.lead = lead;
  return marks;
}

const farthestPull = 84;
/** Pull marks apart that lie on one another. Each stays as near to its true
 * place as the others let it, and a thin line leads back there. Rounds stay
 * where they are: a pulled round would seem to miss. */
export function spread(
  marks: PlotMark[],
  home: { x: number; y: number },
  gap: number,
  memory: PlotMemory,
  seconds: number,
) {
  const list = marks.filter((m) => !isRound(m.lead) && Math.abs(m.p.x) < 1e5 && Math.abs(m.p.y) < 1e5);
  const at = list.map((m) => {
    const [dx, dy] = memory.pulls.get(m.key) ?? [0, 0];
    return { x: m.p.x + dx, y: m.p.y + dy };
  });
  const rounds = seconds > 0 ? 8 : 90;
  const back = seconds > 0 ? 0.06 : 0.1;
  for (let n = 0; n < rounds; n++) {
    for (let i = 0; i < list.length; i++) {
      const a = at[i],
        m = list[i];
      a.x += (m.p.x - a.x) * back;
      a.y += (m.p.y - a.y) * back;
      // The carrier is the one mark that never moves.
      push(a, home, gap * 1.15, m.lead.id);
    }
    for (let i = 0; i < list.length; i++)
      for (let k = i + 1; k < list.length; k++) {
        const a = at[i],
          b = at[k];
        const dx = a.x - b.x,
          dy = a.y - b.y;
        if (dx > gap || dx < -gap || dy > gap || dy < -gap) continue;
        const d = Math.hypot(dx, dy);
        if (d >= gap) continue;
        const angle = d > 0.01 ? Math.atan2(dy, dx) : list[i].lead.id * 2.4;
        const half = (gap - d) / 2;
        a.x += half * Math.cos(angle);
        a.y += half * Math.sin(angle);
        b.x -= half * Math.cos(angle);
        b.y -= half * Math.sin(angle);
      }
  }
  const part = pace(seconds, 9);
  const pulls: PlotMemory['pulls'] = new Map();
  list.forEach((m, i) => {
    const [ox, oy] = memory.pulls.get(m.key) ?? [0, 0];
    let dx = at[i].x - m.p.x,
      dy = at[i].y - m.p.y;
    const far = Math.hypot(dx, dy);
    if (far > farthestPull) {
      dx *= farthestPull / far;
      dy *= farthestPull / far;
    }
    dx = ox + (dx - ox) * part;
    dy = oy + (dy - oy) * part;
    if (Math.hypot(dx, dy) < 0.4) dx = dy = 0;
    if (Math.hypot(dx - ox, dy - oy) > 0.12) memory.moving = true;
    pulls.set(m.key, [dx, dy]);
    m.x = m.p.x + dx;
    m.y = m.p.y + dy;
  });
  memory.pulls = pulls;
}
function push(a: { x: number; y: number }, from: { x: number; y: number }, gap: number, id: number) {
  const dx = a.x - from.x,
    dy = a.y - from.y;
  const d = Math.hypot(dx, dy);
  if (d >= gap) return;
  const angle = d > 0.01 ? Math.atan2(dy, dx) : id * 2.4;
  a.x = from.x + gap * Math.cos(angle);
  a.y = from.y + gap * Math.sin(angle);
}

/** Ours and theirs so close together on the plot that nobody can tell them
 * apart there: the fight that is worth a close-up. The one that is shown stays
 * until it is over, unless another has both the flight in hand and the contact
 * in question. */
export function findKnot(
  marks: readonly PlotMark[],
  frame: Pick<PlotScene['frame'], 'sizeAt'>,
  held?: ReadonlyMap<number, unknown>,
  near = 34,
) {
  // Near on the screen is not enough: one may stand far behind the other, or high above her.
  const meets = (a: PlotMark, b: PlotMark) =>
    Math.hypot(a.p.x - b.p.x, a.p.y - b.p.y) < near &&
    frame.sizeAt(a.lead.at, Math.hypot(...a.lead.at.map((x, i) => x - b.lead.at[i]))) < 1.5 * near;
  const left = marks.filter((m) => !isRound(m.lead) && !m.lead.lost && !m.lead.held && m.p.x > -1e4 && m.p.x < 1e4);
  let best: PlotMark[] | undefined;
  let most = 0;
  while (left.length) {
    const knot = [left.pop()!];
    for (let i = 0; i < knot.length; i++)
      for (let k = left.length - 1; k >= 0; k--) if (meets(knot[i], left[k])) knot.push(...left.splice(k, 1));
    const ours = knot.filter((m) => m.lead.flight);
    if (!ours.length || knot.every((m) => m.lead.friendly)) continue;
    const score =
      1 +
      Math.min(0.9, knot.length / 30) +
      2 * Number(knot.some((m) => m.mine)) +
      Number(knot.some((m) => m.hot)) +
      1.5 * Number(!!held && knot.some((m) => m.members.some((t) => held.has(t.id))));
    if (score > most) [best, most] = [knot, score];
  }
  return best;
}

/** A label that looks for a place. The first in the list choose first. */
export interface Tag {
  key: string;
  x: number;
  y: number;
  /** Half the room the thing itself takes, across and up. */
  rx: number;
  ry: number;
  w: number;
  h: number;
  /** It may not go without. */
  must?: boolean;
}
const sides: readonly (readonly [number, number, number])[] = [
  // Across, up, and how far off: 1 touches the mark.
  [1, 0, 1],
  [-1, 0, 1],
  [0, -1, 1],
  [0, 1, 1],
  [1, -1, 1],
  [-1, -1, 1],
  [1, 1, 1],
  [-1, 1, 1],
  [1, -1, 2],
  [-1, -1, 2],
  [1, 1, 2],
  [-1, 1, 2],
  [0, -1, 2],
  [0, 1, 2],
];
const gap = 7;
function offset({ rx, ry, w, h }: Tag, side: number): [number, number] {
  const [across, up, off] = sides[side];
  const dx = across && (up ? 0.7 * rx : rx) + gap * off + w / 2;
  const dy = up && (across ? 0.5 * ry : ry) + gap * (across ? 0.4 : 0.8) + (off - 1) * 20 + h / 2;
  return [across * dx, up * dy];
}
const meets = (a: Box, b: Box, slack = 0) =>
  a.x < b.x + b.w - slack && a.x + a.w > b.x + slack && a.y < b.y + b.h - slack && a.y + a.h > b.y + slack;

export interface Placed {
  tag: Tag;
  /** The left top corner. */
  x: number;
  y: number;
  alpha: number;
}
/** Find a place for each label and keep it there. */
export function place(tags: readonly Tag[], taken: Box[], bounds: Box, memory: PlotMemory, seconds: number): Placed[] {
  for (const slot of memory.slots.values()) slot.seen = false;
  const placed: Placed[] = [];
  for (const tag of tags) {
    const box = (side: number): Box => {
      const [dx, dy] = offset(tag, side);
      return { x: tag.x + dx - tag.w / 2, y: tag.y + dy - tag.h / 2, w: tag.w, h: tag.h };
    };
    const free = (side: number, slack: number) => {
      const b = box(side);
      if (b.x < bounds.x || b.y < bounds.y || b.x + b.w > bounds.x + bounds.w || b.y + b.h > bounds.y + bounds.h)
        return false;
      return !taken.some((other) => meets(b, other, slack));
    };
    let slot = memory.slots.get(tag.key);
    if (!slot) memory.slots.set(tag.key, (slot = { side: -1, dx: 0, dy: 0, alpha: 0, wait: 0, seen: true }));
    slot.seen = true;
    // A label that stands well stays. One that only touches something waits a
    // moment, for the other often moves on.
    const fine = slot.side >= 0 && free(slot.side, 3);
    if (fine) slot.wait = 0;
    else {
      slot.wait += seconds;
      if (slot.side < 0 || !seconds || slot.wait > 0.22) {
        let side = -1;
        for (let i = 0; i < sides.length && side < 0; i++) if (free(i, 0)) side = i;
        // With no room anywhere, one that has to be there stays where it is.
        if (side < 0 && tag.must && slot.side < 0) side = 0;
        if (side >= 0) {
          // One that was out of sight comes up in its new place and does not fly there.
          if (slot.side < 0 || slot.alpha < 0.05) [slot.dx, slot.dy] = offset(tag, side);
          slot.side = side;
          slot.wait = 0;
        }
      }
    }
    const shown = slot.side >= 0 && (slot.wait < 0.22 || !!tag.must);
    const goal = slot.side >= 0 ? offset(tag, slot.side) : [0, 0];
    const before = [slot.dx, slot.dy, slot.alpha];
    // A short way it glides. A long one would lead over its neighbours, so it
    // goes out in the old place and comes up in the new one.
    const leaves = Math.hypot(goal[0] - slot.dx, goal[1] - slot.dy) > 24 && seconds > 0 && slot.alpha > 0.1;
    if (!leaves) {
      const part = slot.alpha > 0.1 ? pace(seconds, 11) : 1;
      slot.dx += (goal[0] - slot.dx) * part;
      slot.dy += (goal[1] - slot.dy) * part;
    }
    const wants = shown && !leaves;
    slot.alpha += (Number(wants) - slot.alpha) * pace(seconds, leaves ? 20 : 9);
    if (slot.alpha < 0.02 && !wants) slot.alpha = 0;
    if (slot.alpha > 0.98 && wants) slot.alpha = 1;
    if (
      Math.abs(slot.dx - before[0]) + Math.abs(slot.dy - before[1]) > 0.15 ||
      slot.alpha !== before[2] ||
      (slot.wait > 0 && slot.wait < 0.4)
    )
      memory.moving = true;
    if (!slot.alpha) continue;
    if (shown) taken.push(box(slot.side));
    placed.push({ tag, x: tag.x + slot.dx - tag.w / 2, y: tag.y + slot.dy - tag.h / 2, alpha: slot.alpha });
  }
  for (const [key, slot] of memory.slots) if (!slot.seen) memory.slots.delete(key);
  return placed;
}

const spokes = 40;
/** The line round a group: as tight as a band about its marks, and as soft.
 * It follows them, and it is no wilder when one of them is lost. */
export function outline(
  key: string,
  middle: { x: number; y: number },
  marks: readonly { x: number; y: number }[],
  room: number,
  memory: PlotMemory,
  seconds: number,
): [number, number][] {
  const old = memory.outlines.get(key);
  const part = pace(seconds, 5);
  const rim: number[] = [];
  for (let i = 0; i < spokes; i++) {
    const a = (2 * Math.PI * i) / spokes;
    const c = Math.cos(a),
      s = Math.sin(a);
    let far = -Infinity;
    for (const m of marks) far = Math.max(far, (m.x - middle.x) * c + (m.y - middle.y) * s);
    far += room;
    const was = old?.rim[i];
    const now = was === undefined ? far : was + (far - was) * part;
    if (was !== undefined && Math.abs(now - was) > 0.1) memory.moving = true;
    rim.push(now);
  }
  memory.outlines.set(key, { rim, seen: true });
  // From how far it goes each way to the points on it.
  return rim.map((h, i) => {
    const a = (2 * Math.PI * i) / spokes;
    const slope = (rim[(i + 1) % spokes] - rim[(i + spokes - 1) % spokes]) / ((4 * Math.PI) / spokes);
    return [middle.x + h * Math.cos(a) - slope * Math.sin(a), middle.y + h * Math.sin(a) + slope * Math.cos(a)];
  });
}
/** A name for every group that stays the same when its first member is lost,
 * or when it takes another in: most of its members had it before. */
export function knownAs(groups: readonly { id: string; members: readonly { id: number }[] }[], memory: PlotMemory) {
  const names = new Map<string, string>();
  const used = new Set<string>();
  const next: PlotMemory['names'] = new Map();
  for (const group of [...groups].sort((a, b) => b.members.length - a.members.length)) {
    const votes = new Map<string, number>();
    for (const { id } of group.members) {
      const old = memory.names.get(id);
      if (old && !used.has(old)) votes.set(old, (votes.get(old) ?? 0) + 1);
    }
    let name = group.id,
      most = 0;
    for (const [old, n] of votes) if (n > most) [name, most] = [old, n];
    while (used.has(name)) name += "'";
    used.add(name);
    names.set(group.id, name);
    for (const { id } of group.members) next.set(id, name);
  }
  memory.names = next;
  return names;
}
/** Forget the groups that are gone. */
export function forget(memory: PlotMemory, groups: ReadonlySet<string>) {
  for (const key of memory.outlines.keys()) if (!groups.has(key)) memory.outlines.delete(key);
}
