import type { Vec3 } from '../lib/astro/kepler';

// A shot of the ship: for a few seconds the eye leaves the place the captain
// gave it, goes round her and comes back. A shot is laid out on her own hull,
// so it is the same at every berth and on every screen. The captain's camera
// goes on underneath it, and takes over again as the shot lets go.

/** Where the eye stands at one moment of a shot. */
export interface ShotFrame {
  /** Seconds into the shot. */
  t: number;
  /** Where the eye stands: so far round from her bow towards port, and so far up from her deck. Degrees. */
  round: number;
  rise: number;
  /** How many metres at her fill the short side of the view. */
  span: number;
  /** What the eye looks at, in metres from her middle: fore, port and up. */
  at: Vec3;
}
export interface Shot {
  name: string;
  frames: readonly ShotFrame[];
  /** Seconds it takes to come in from the captain's camera, and to go back to it. 0 is a cut. */
  in: number;
  out: number;
  /** It stays on its last frame until it is told to let go. */
  hold?: boolean;
  /** What lies over the view meanwhile, as a selector. She is kept clear of it. */
  clear?: string;
  /** Her length in metres, for a shot that shows all of her. On an upright screen that takes more than its span. */
  whole?: number;
}
export type ShotPose = Omit<ShotFrame, 't'>;

const numbers = (f: ShotPose) => [f.round, f.rise, Math.log(f.span), ...f.at];

/** Metres across the short side of an upright view, for all of her to be in it from where the eye stands. */
export const acrossHer = (round: number, length: number) => length * (0.25 + 0.85 * Math.abs(Math.sin((round * Math.PI) / 180)));

/** Where the eye stands so many seconds into a shot: through every frame, without a stop or a jerk at any of them. */
export function poseIn(shot: Shot, seconds: number): ShotPose {
  const { frames } = shot, last = frames.length - 1;
  if (seconds <= frames[0].t || !last) return pick(numbers(frames[0]));
  if (seconds >= frames[last].t) return pick(numbers(frames[last]));
  let i = 0;
  while (frames[i + 1].t < seconds) i++;
  const a = frames[i], b = frames[i + 1], length = b.t - a.t, u = (seconds - a.t) / length;
  const from = numbers(a), to = numbers(b), before = i ? numbers(frames[i - 1]) : undefined, after = i + 2 <= last ? numbers(frames[i + 2]) : undefined;
  return pick(from.map((p, k) => {
    // The speed through a frame is that of the way past it. A shot starts and ends at rest.
    const leave = before ? ((to[k] - before[k]) / (b.t - frames[i - 1].t)) * length : 0;
    const reach = after ? ((after[k] - p) / (frames[i + 2].t - a.t)) * length : 0;
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * p + (u3 - 2 * u2 + u) * leave + (3 * u2 - 2 * u3) * to[k] + (u3 - u2) * reach;
  }));
}
const pick = ([round, rise, span, x, y, z]: number[]): ShotPose => ({ round, rise, span: Math.exp(span), at: [x, y, z] });

const smooth = (t: number) => t * t * (3 - 2 * t);
/** A finger on the view wants it now. */
const LET_GO = 0.35;
/** Seconds a shot waits for the view to come to her. */
const PATIENCE = 4;

/** Plays one shot at a time. `weight` is how much of the view is the shot's: 0 is the captain's own camera. */
export class ShotPlayer {
  private shot: Shot | undefined;
  private clock = 0;
  private share = 0;
  private leaving = 0;
  private waited = 0;
  /** The pose at the moment a new shot took over from another, and how far the change has come. */
  private from: ShotPose | undefined;
  private change = 1;
  private pose: ShotPose | undefined;

  get name() {
    return this.leaving ? undefined : this.shot?.name;
  }
  get clear() {
    return this.shot?.clear;
  }
  get whole() {
    return this.shot?.whole ?? 0;
  }
  get moving() {
    return !!this.shot && (!this.shot.hold || !!this.leaving || this.share < 1 || this.change < 1 || this.clock < this.shot.frames.at(-1)!.t);
  }
  get weight() {
    return smooth(this.share);
  }

  /** Begin a shot, or with none let go of the one that plays. */
  play(shot: Shot | undefined) {
    if (!shot) {
      if (this.shot && !this.leaving) this.leaving = Math.max(1e-3, this.shot.out);
      return;
    }
    if (shot.name === this.name) return;
    this.from = this.share > 0 ? this.pose : undefined;
    this.change = this.from ? 0 : 1;
    this.shot = shot;
    this.clock = this.leaving = this.waited = 0;
    if (!shot.in) {
      this.share = 1;
      this.change = 1;
    }
  }

  /** One frame on. `still`: no travel, so a shot is a cut to its last frame and a cut back. `touched`: the captain takes the view.
   * `away`: the view is not on her, or on its way there. A shot waits for that, and one that plays lets go. */
  step(dt: number, still: boolean, touched: boolean, away = false): ShotPose | undefined {
    const { shot } = this;
    if (!shot) return;
    if (away && !this.share && !touched && !this.leaving && (this.waited += dt) < PATIENCE) return;
    if (touched || away) this.leaving = Math.min(this.leaving || LET_GO, LET_GO);
    const end = shot.frames.at(-1)!.t;
    this.clock = still ? end : Math.min(end, this.clock + dt);
    // A shot that does not hold is back with the captain as its last frame comes.
    if (!shot.hold && !this.leaving && this.clock >= end - shot.out) this.leaving = Math.max(1e-3, shot.out);
    // Nothing would be seen of a shot that only passes by.
    if (still && !shot.hold) this.share = 0;
    else if (this.leaving) this.share = still ? 0 : Math.max(0, this.share - dt / this.leaving);
    else this.share = still ? 1 : Math.min(1, this.share + dt / Math.max(1e-3, shot.in));
    if (this.share <= 0 && (this.leaving || still)) {
      this.shot = this.pose = this.from = undefined;
      this.leaving = 0;
      return;
    }
    let pose = poseIn(shot, this.clock);
    if (this.from) {
      this.change = still ? 1 : Math.min(1, this.change + dt / Math.max(1e-3, shot.in));
      const u = smooth(this.change), from = this.from, mix = (a: number, b: number) => a + (b - a) * u;
      // The shorter way round her.
      const turn = ((((pose.round - from.round) % 360) + 540) % 360) - 180;
      pose = {
        round: from.round + turn * u,
        rise: mix(from.rise, pose.rise),
        span: Math.exp(mix(Math.log(from.span), Math.log(pose.span))),
        at: pose.at.map((v, i) => mix(from.at[i], v)) as unknown as Vec3,
      };
      if (this.change >= 1) this.from = undefined;
    }
    return (this.pose = pose);
  }
}
