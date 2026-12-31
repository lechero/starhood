/** One line of words as it is laid out on the rock. Places are parts of the plaque, from 0 to 1. */
export interface Line {
  letters: string[];
  /** The height of its type. */
  size: number;
  /** Where every letter begins, and where the last one ends. */
  edges: number[];
  /** Where there is a letter to cut at `x`, from its middle line up, for `t` from 0 to 1. Nothing between letters. */
  ink?: (x: number, t: number) => number | undefined;
}

export const alike = (a: readonly string[], b: readonly string[]) => {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return i;
};

/** Where a place in the row of letters is on the plaque: 2.5 is the middle of the third letter. */
export function placeOf(line: Line, at: number) {
  const i = Math.min(line.letters.length, Math.max(0, Math.floor(at)));
  const from = line.edges[i],
    to = line.edges[i + 1] ?? from;
  return from + (to - from) * Math.min(1, Math.max(0, at - i));
}

/**
 * The work on the rock. A name that changes keeps the letters it begins with:
 * they move over to make room, the beam rubs out what is no longer there, and
 * then it cuts what is new.
 */
export function carving(first: Line) {
  let now = first,
    old: Line | undefined,
    // How many letters stand, how far the old ones still do, and how many of those stay.
    done = 0,
    left = 0,
    kept = 0,
    rested = 9;
  const frame = { x: first.edges[0], size: first.size };
  const rubbing = () => !!old && left > kept;
  const shown = (line: Line, x: number) => frame.x + ((x - line.edges[0]) * frame.size) / line.size;

  return {
    /** Puts other words up. Says whether the words that were there have to stay to be rubbed out. */
    write(line: Line) {
      // Whatever still has to go holds everything that can be seen, so it is finished first.
      const fresh = !rubbing();
      if (fresh) {
        old = now;
        left = done;
      }
      kept = alike(old!.letters, line.letters);
      done = Math.min(done, alike(now.letters, line.letters));
      if (left <= kept) done = Math.max(done, left);
      now = line;
      rested = 0;
      return fresh;
    },
    /** `goal`: how much of the name may stand by now, from 0 to 1. */
    step(dt: number, goal: number) {
      const end = goal * now.letters.length;
      if (rubbing()) left = Math.max(kept, left - dt * (9 + 5 * (left - kept)));
      else if (done > end) done = end;
      else done = Math.min(end, done + dt * (4.5 + 2.4 * (end - done)));
      const rub = rubbing(),
        cut = !rub && done < end - 0.001;
      // Words that have nothing in common with the last ones do not move over: they come where they belong.
      const to = rub && !kept ? old! : now;
      const k = !rub && done <= 0.001 ? 1 : 1 - Math.exp(-dt * 9);
      frame.x += (to.edges[0] - frame.x) * k;
      frame.size += (to.size - frame.size) * k;
      rested = rub || cut || goal < 1 ? 0 : rested + dt;
      const line = rub ? old! : now,
        x = placeOf(line, rub ? left : done);
      return {
        now,
        old,
        frame,
        /** On the plaque as each line was written. */
        cut: placeOf(now, done),
        left: old ? placeOf(old, left) : 0,
        kept: old ? placeOf(old, kept) : 0,
        /** What the beam does, and where it is on the rock. */
        work: rub ? ('rub' as const) : cut ? ('cut' as const) : undefined,
        x: shown(line, x),
        /** How far off the middle of the letters the beam is, at a moment of its swing. Nothing: it is between two letters. */
        swing(t: number) {
          const y = line.ink?.(x, t);
          return y === undefined ? undefined : (y * frame.size) / line.size;
        },
        /** A glint runs over the name once it is finished: from 0 to 1, and 2 when there is none. */
        shine: rested > 0.25 && rested < 1.25 ? rested - 0.25 : 2,
      };
    },
  };
}
export type Carving = ReturnType<typeof carving>;
