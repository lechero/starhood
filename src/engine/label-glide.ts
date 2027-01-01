// The way of a name to its place. `label-slots.ts` decides where a name goes, and
// that can be the other side of its mark from one picture to the next. Here it
// travels there, and comes and goes by its ink, so nothing on the view jumps.
type Point = { x: number; y: number };
type Held<T> = { dx: number; dy: number; at: Point; ink: number; data: T };

/** In seconds: two thirds of the way to a new place, and all the way into view. */
const TRAVEL = 0.09;
const APPEAR = 0.16;

export function labelGlide<T = undefined>() {
  let last = new Map<string, Held<T>>();
  let next = new Map<string, Held<T>>();
  let share = 1;
  let fade = 1;
  let moving = false;
  return {
    /** A name is on its way, and wants another picture. */
    get moving() {
      return moving;
    },
    /** Before the first name of a picture. `still` for a viewer who wants no movement. */
    start(dt: number, still = false) {
      last = next;
      next = new Map();
      share = still ? 1 : 1 - Math.exp(-dt / TRAVEL);
      fade = still ? 1 : dt / APPEAR;
      moving = false;
    },
    /** Where the name is now that is to be at `to`, beside its mark at `at`. */
    place(key: string, at: Point, to: Point, data: T) {
      const was = last.get(key);
      const goal = { dx: to.x - at.x, dy: to.y - at.y };
      let { dx, dy } = was ?? goal;
      dx += (goal.dx - dx) * share;
      dy += (goal.dy - dy) * share;
      if (Math.hypot(goal.dx - dx, goal.dy - dy) < 0.4) ({ dx, dy } = goal);
      else moving = true;
      // What is there in the first picture of all is simply there.
      const ink = was ? Math.min(1, was.ink + fade) : last.size ? Math.min(1, fade) : 1;
      if (ink < 1) moving = true;
      next.set(key, { dx, dy, at, ink, data });
      return { x: at.x + dx, y: at.y + dy, ink };
    },
    /** The names that have lost their place, on their way out. Asked after the last name. */
    leaving() {
      const out: (Point & { ink: number; data: T })[] = [];
      for (const [key, held] of last) {
        const ink = held.ink - fade;
        if (next.has(key) || ink <= 0) continue;
        next.set(key, { ...held, ink });
        moving = true;
        out.push({ x: held.at.x + held.dx, y: held.at.y + held.dy, ink, data: held.data });
      }
      return out;
    },
  };
}
export type LabelGlide<T = undefined> = ReturnType<typeof labelGlide<T>>;
