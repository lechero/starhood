import { MOGUL, ORBITS, STAR, VOID } from '../logo';
import { smooth } from './flight-plan';

// The logo as two beams cut it into the rock. They follow its outlines, each
// on its own half of the star, and then a word each. All of it is worked out
// once, into a sheet that says for every place on the rock how far it is from
// an edge and when a beam comes by. The film only has to say what time it is.

type P2 = readonly [x: number, y: number];

/** The part of the rock's face that the logo is on, in units of the film. */
export const SHEET: P2 = [14.6, 10];
/** How far from an edge the sheet knows its way: further in than any stroke goes, and as far out as the glow does. */
export const REACH = 0.52;
/** How long the beams take, in seconds. */
export const SECONDS = 5.2;
/** When the last cut has burnt in as well. The beams themselves are done at 1. */
export const WHOLE = 1.12;

const STAR_SIZE = 0.044,
  STAR_UP = 0.98,
  WORD_WIDE = 12.4,
  WORD_UP = -3.28;
const star = ([x, y]: P2): P2 => [(x - ORBITS.middle[0]) * STAR_SIZE, STAR_UP - (y - ORBITS.middle[1]) * STAR_SIZE];
const k = WORD_WIDE / 534;

/** The corners of a path made of straight lines, one list for every closed loop. */
export function loops(d: string): P2[][] {
  const all: P2[][] = [];
  let x = 0,
    y = 0;
  for (const [, way, rest] of d.matchAll(/([MHLVZ])([^MHLVZ]*)/g)) {
    const n = rest.trim()
      ? rest
          .trim()
          .split(/[\s,]+/)
          .map(Number)
      : [];
    if (way === 'M') all.push([]);
    if (way === 'H' || way === 'V')
      for (const v of n) {
        if (way === 'H') x = v;
        else y = v;
        all.at(-1)!.push([x, y]);
      }
    else
      for (let i = 0; i < n.length; i += 2) {
        [x, y] = [n[i], n[i + 1]];
        all.at(-1)!.push([x, y]);
      }
  }
  return all;
}

const far = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const long = (way: readonly P2[]) => way.slice(1).reduce((sum, p, i) => sum + far(way[i], p), 0);
/** How far `p` is from the line between two places, and how far along that line it is nearest. */
function near(p: P2, a: P2, b: P2): [off: number, along: number] {
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return [Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t), t];
}
function within(p: P2, rings: readonly (readonly P2[])[]) {
  let inside = false;
  for (const ring of rings)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, ay] = ring[i],
        [bx, by] = ring[j];
      if (ay > p[1] !== by > p[1] && p[0] < ((bx - ax) * (p[1] - ay)) / (by - ay) + ax) inside = !inside;
    }
  return inside;
}

/** What one beam follows in one go, and from when to when. The whole work takes from 0 to 1. */
export interface Stroke {
  /** Which beam: 0 on the left, 1 on the right. */
  beam: 0 | 1;
  way: P2[];
  from: number;
  to: number;
}
/** A piece of the logo: filled between its outlines, or a line of some width. */
interface Piece {
  /** 0 ivory, 1 gold, 2 pale, 3 blue. */
  tone: number;
  rings?: P2[][];
  wide: number;
  strokes: Stroke[];
}

/** The pieces in the order they are cut, with the times their strokes are. */
export function plan(): Piece[] {
  const pieces: Piece[] = [];
  const cut = (tone: number, rings: P2[][] | undefined, wide: number, ways: [0 | 1, P2[]][]) =>
    pieces.push({ tone, rings, wide, strokes: ways.map(([beam, way]) => ({ beam, way, from: 0, to: 0 })) });

  // The star is the same on both sides: each beam goes down its own half, and they meet in the middle.
  const half = (d: string, tone: number, first: number, last: number) => {
    const ring = loops(d)[0],
      n = ring.length;
    const go = (step: 1 | -1) => {
      const way = [ring[first]];
      for (let i = first; i !== last; way.push(ring[i])) i = (i + step + n) % n;
      return way.map(star);
    };
    const [a, b] = [go(1), go(-1)];
    const right = a[1][0] > b[1][0] ? a : b;
    cut(tone, [ring.map(star)], 0, [
      [0, right === a ? b : a],
      [1, right],
    ]);
  };
  const whole = (d: string, tone: number, beam: 0 | 1) => {
    const ring = loops(d)[0].map(star);
    cut(tone, [ring], 0, [[beam, [...ring, ring[0]]]]);
  };
  half(STAR.top.d, 0, 0, 3);
  whole(STAR.left.d, 1, 0);
  whole(STAR.right.d, 1, 1);
  half(STAR.mid.d, 0, 2, 7);
  half(STAR.low.d, 1, 2, 5);
  const shards = pieces.map((piece) => piece.rings!);
  const acts = [pieces.length];

  // The orbits go round behind the star, so they stop short of it on both sides.
  const [sin, cos] = [Math.sin, Math.cos].map((f) => f((ORBITS.tilt * Math.PI) / 180));
  const clear = (p: P2) =>
    shards.every(
      (rings) =>
        !within(p, rings) &&
        rings.every((ring) => ring.every((a, i) => near(p, a, ring[(i + 1) % ring.length])[0] > 0.2)),
    );
  for (const [orbit, tone, wide] of [
    [ORBITS.outer, 1, 0.056],
    [ORBITS.inner, 0, 0.036],
  ] as const)
    for (const beam of [0, 1] as const) {
      const runs: P2[][] = [[]];
      for (let i = 0; i <= 150; i++) {
        const p = onOrbit(orbit, (beam ? 0 : Math.PI) + (i / 150) * Math.PI, sin, cos);
        if (clear(p)) runs.at(-1)!.push(p);
        else if (runs.at(-1)!.length) runs.push([]);
      }
      cut(
        tone,
        undefined,
        wide,
        runs.filter((run) => long(run) > 0.5).map((run) => [beam, run]),
      );
    }
  acts.push(pieces.length);

  // A word for each beam.
  for (const [word, tone, beam] of [
    [VOID, 2, 0],
    [MOGUL, 3, 1],
  ] as const)
    for (const [x, d] of word.letters) {
      const rings = loops(d).map((ring) =>
        ring.map(([u, v]): P2 => [
          (word.from + (x + u) * word.scale[0] - 267) * k,
          WORD_UP - (1 + v * word.scale[1] - 30) * k,
        ]),
      );
      cut(
        tone,
        rings,
        0,
        rings.map((ring) => [beam, [...ring, ring[0]]]),
      );
    }
  acts.push(pieces.length);

  // Both beams begin and end every part together. Between two strokes a beam is off for a moment.
  const OFF = 0.013;
  const parts = [
    [0, 0.43],
    [0.455, 0.67],
    [0.695, 1],
  ];
  acts.forEach((end, act) => {
    const mine = pieces.slice(acts[act - 1] ?? 0, end).flatMap((piece) => piece.strokes);
    for (const beam of [0, 1]) {
      const strokes = mine.filter((stroke) => stroke.beam === beam);
      const [from, to] = parts[act];
      const pace =
        (to - from - OFF * (strokes.length - 1)) / strokes.reduce((sum, stroke) => sum + long(stroke.way), 0);
      let at = from;
      for (const stroke of strokes) {
        stroke.from = at;
        stroke.to = at += long(stroke.way) * pace;
        at += OFF;
      }
    }
  });
  return pieces;
}

function onOrbit({ rx, ry }: { rx: number; ry: number }, turn: number, sin: number, cos: number): P2 {
  const x = rx * Math.cos(turn),
    y = ry * Math.sin(turn);
  return star([ORBITS.middle[0] + x * cos - y * sin, ORBITS.middle[1] + x * sin + y * cos]);
}
/** Where the two worlds are on their orbits, and whether each is in front of the star. */
export function worldsAt(time: number) {
  const tilt = (ORBITS.tilt * Math.PI) / 180;
  return ([ORBITS.outer, ORBITS.inner] as const).map((orbit, i) => {
    const turn = i ? 2.6 - time * 0.42 : -0.68 + time * 0.3;
    return { at: onOrbit(orbit, turn, Math.sin(tilt), Math.cos(tilt)), front: Math.sin(turn) > 0 };
  });
}

/** Where both beams are at a moment of the work, and whether they burn. */
export function beamsOf(pieces: readonly Piece[]) {
  const lanes = [0, 1].map((beam) =>
    pieces
      .flatMap((piece) => piece.strokes)
      .filter((stroke) => stroke.beam === beam)
      .map((stroke) => {
        const reach = [0];
        for (let i = 1; i < stroke.way.length; i++) reach.push(reach[i - 1] + far(stroke.way[i - 1], stroke.way[i]));
        return { ...stroke, reach };
      }),
  );
  return (beam: 0 | 1, now: number): { x: number; y: number; on: boolean } => {
    const lane = lanes[beam];
    let i = lane.findLastIndex((stroke) => stroke.from <= now);
    if (i < 0) i = 0;
    const next = lane[i + 1];
    // Off: it stays where it was, and then waits where it goes on.
    if (now > lane[i].to && next && now > (lane[i].to + next.from) / 2) {
      const [x, y] = next.way[0];
      return { x, y, on: false };
    }
    const { way, reach, from, to } = lane[i];
    const at = Math.min(1, Math.max(0, (now - from) / (to - from))) * reach.at(-1)!;
    let j = 1;
    while (j < way.length - 1 && reach[j] < at) j++;
    const t = (at - reach[j - 1]) / (reach[j] - reach[j - 1] || 1);
    return {
      x: way[j - 1][0] + (way[j][0] - way[j - 1][0]) * t,
      y: way[j - 1][1] + (way[j][1] - way[j - 1][1]) * t,
      on: now >= from && now <= to,
    };
  };
}

/**
 * The sheet, from the bottom left: how far every place is from an edge (inside
 * is below nought), when a beam passes there, and which tone it gets. `fine` is
 * how many places there are to a unit. It rests between the pieces.
 */
export async function sheetOf(pieces: readonly Piece[], fine: number, rest: () => unknown = () => {}) {
  const wide = Math.round(SHEET[0] * fine),
    high = Math.round(SHEET[1] * fine);
  const off = new Float32Array(wide * high).fill(REACH),
    when = new Float32Array(wide * high).fill(2),
    tone = new Float32Array(wide * high);
  const column = (x: number) => (x + SHEET[0] / 2) * fine - 0.5,
    row = (y: number) => (y + SHEET[1] / 2) * fine - 0.5;
  let since = 0;
  for (const piece of pieces) {
    const corners = piece.strokes.flatMap((stroke) => stroke.way);
    const x0 = Math.max(0, Math.floor(column(Math.min(...corners.map((p) => p[0])) - REACH))),
      x1 = Math.min(wide - 1, Math.ceil(column(Math.max(...corners.map((p) => p[0])) + REACH))),
      y0 = Math.max(0, Math.floor(row(Math.min(...corners.map((p) => p[1])) - REACH))),
      y1 = Math.min(high - 1, Math.ceil(row(Math.max(...corners.map((p) => p[1])) + REACH)));
    const w = x1 - x0 + 1,
      mine = new Float32Array(w * (y1 - y0 + 1)).fill(REACH),
      times = new Float32Array(mine.length).fill(2);
    // The nearest outline, looked for only round each line of it.
    for (const { way, from, to } of piece.strokes) {
      const all = long(way);
      let gone = 0;
      for (let i = 1; i < way.length; i++) {
        const a = way[i - 1],
          b = way[i],
          step = far(a, b);
        const left = Math.max(x0, Math.floor(column(Math.min(a[0], b[0]) - REACH))),
          right = Math.min(x1, Math.ceil(column(Math.max(a[0], b[0]) + REACH))),
          low = Math.max(y0, Math.floor(row(Math.min(a[1], b[1]) - REACH))),
          top = Math.min(y1, Math.ceil(row(Math.max(a[1], b[1]) + REACH)));
        const ux = (b[0] - a[0]) / (step || 1),
          uy = (b[1] - a[1]) / (step || 1);
        for (let y = low; y <= top; y++) {
          const dy = (y + 0.5) / fine - SHEET[1] / 2 - a[1];
          for (let x = left; x <= right; x++) {
            const dx = (x + 0.5) / fine - SHEET[0] / 2 - a[0];
            const along = Math.min(step, Math.max(0, dx * ux + dy * uy)),
              ex = dx - ux * along,
              ey = dy - uy * along,
              d = Math.sqrt(ex * ex + ey * ey);
            const at = (y - y0) * w + x - x0;
            if (d < mine[at]) {
              mine[at] = d;
              times[at] = from + ((gone + along) / all) * (to - from);
            }
          }
        }
        gone += step;
        since += (right - left) * (top - low);
        if (since > 90_000) {
          since = 0;
          await rest();
        }
      }
    }
    for (let y = y0; y <= y1; y++) {
      const v = (y + 0.5) / fine - SHEET[1] / 2;
      // Where this row of places goes in and out of the piece.
      const doors = (piece.rings ?? [])
        .flatMap((ring) =>
          ring.map((a, i) => {
            const b = ring[(i + 1) % ring.length];
            return a[1] > v !== b[1] > v ? ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1]) + a[0] : Infinity;
          }),
        )
        .filter((x) => x < Infinity)
        .sort((a, b) => a - b);
      let door = 0;
      for (let x = x0; x <= x1; x++) {
        const u = (x + 0.5) / fine - SHEET[0] / 2;
        while (door < doors.length && doors[door] < u) door++;
        const at = (y - y0) * w + x - x0,
          all = y * wide + x;
        const d = piece.rings ? (door % 2 ? -mine[at] : mine[at]) : mine[at] - piece.wide;
        if (d < off[all]) {
          off[all] = d;
          when[all] = times[at];
          tone[all] = piece.tone;
        }
      }
    }
  }
  return { wide, high, off, when, tone };
}

/**
 * What time it is on the rock, from 0 to WHOLE. The beams begin when the camera has
 * come to the rock and take their time, but are done before it leaves. Wound
 * back, the rock closes again.
 */
export function etcher() {
  let now = 0,
    done = 0;
  return {
    step(dt: number, beat: number) {
      const may = smooth(14.02, 14.14, beat) * WHOLE,
        must = smooth(14.5, 14.9, beat) * WHOLE;
      const before = now;
      now = Math.min(may, Math.max(must, now + dt / SECONDS));
      const cuts = now > before && now < 1;
      done = now < WHOLE ? 0 : done + dt;
      return {
        now,
        cuts,
        /** Seconds since it was finished. */
        done,
      };
    },
  };
}
