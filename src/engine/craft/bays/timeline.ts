// One clock for a bay: her doors open, the module comes out, it fires, it goes
// back in and the doors shut. Everything is a pure function of the seconds, so
// the page can move through it in either direction and a test can read it.

/** When each move begins and ends, in seconds. */
export const DOORS_OPEN = [0, 1] as const,
  MODULE_OUT = [1.05, 1.9] as const,
  /** Out and waiting. A page that only opens the bay stops here. */
  READY = 2,
  FIRE = 2.2,
  /** No module lets anything go after this. */
  CEASE = 5.5,
  MODULE_IN = [5.6, 6.45] as const,
  DOORS_SHUT = [6.5, 7.5] as const,
  BAY_SECONDS = 8;

const ease = (t: number, [from, to]: readonly [number, number]) => {
  const k = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return k * k * k * (k * (6 * k - 15) + 10);
};

export type BayPhase = 'shut' | 'opening' | 'out' | 'ready' | 'firing' | 'in' | 'closing';
export const phaseLabel: Record<BayPhase, string> = {
  shut: 'Doors shut',
  opening: 'Doors opening',
  out: 'Module coming out',
  ready: 'Ready',
  firing: 'Firing',
  in: 'Module going in',
  closing: 'Doors closing',
};
export type BayState = {
  /** 0 is shut and 1 is open. */
  doors: number;
  /** 0 is stowed in the room and 1 is out in the stream. */
  out: number;
  /** Seconds since the order to fire. Below zero there was none yet. */
  fired: number;
  phase: BayPhase;
};
export function bayAt(seconds: number): BayState {
  const t = Math.min(BAY_SECONDS, Math.max(0, seconds));
  const phase: BayPhase =
    t <= 0 || t >= DOORS_SHUT[1]
      ? 'shut'
      : t < MODULE_OUT[0]
        ? 'opening'
        : t < MODULE_OUT[1]
          ? 'out'
          : t < FIRE
            ? 'ready'
            : t < MODULE_IN[0]
              ? 'firing'
              : t < DOORS_SHUT[0]
                ? 'in'
                : 'closing';
  return {
    doors: ease(t, DOORS_OPEN) - ease(t, DOORS_SHUT),
    out: ease(t, MODULE_OUT) - ease(t, MODULE_IN),
    fired: t - FIRE,
    phase,
  };
}

/** Whether the camera stands back to watch the shot, and does not look into the room. */
export const watches = (seconds: number) => seconds > READY && seconds < DOORS_SHUT[1] - 0.1;

/** The same minute for somebody who asked for less motion: a few stills, each held until the next one.
 * `moment` is the second that shows the module at work. */
export function calmBay(seconds: number, moment: number) {
  const stills = [0, DOORS_OPEN[1], READY, moment, MODULE_IN[0] - 0.01, DOORS_SHUT[1]];
  return stills.findLast((still) => still <= seconds) ?? 0;
}
