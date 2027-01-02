import type { Shot, ShotFrame } from '~/engine/ship-shot';
import type { Leaver } from '~/engine/uncharted/company-look';

// The moments of Windfall's first voyage that are filmed. At a berth the
// planet and the station are to port of her, so the eye stands to starboard.

export const shots = {
  /** Behind Pip's first words: she lies at Highport, with the Earth behind her. */
  welcome: {
    name: 'welcome', in: 0, out: 3.2, hold: true, clear: '.uc-veil[open] > .uc-card',
    frames: [
      { t: 0, round: -38, rise: 9, span: 66, at: [32, 0, -3] },
      { t: 16, round: -74, rise: 15, span: 118, at: [8, 0, 2] },
    ],
  },
  /** For a captain who comes back: close by her, and out to where the camera was left. */
  back: {
    name: 'back', in: 0, out: 2.6,
    frames: [
      { t: 0, round: -50, rise: 16, span: 92, at: [10, 0, 2] },
      { t: 3, round: -72, rise: 24, span: 130, at: [0, 0, 0] },
    ],
  },
  /** The arm brings the pods aboard. From ahead of her the tugs run in against the dark, and not against the station. */
  cargo: {
    name: 'cargo', in: 1.1, out: 1.2, hold: true, clear: '.uc-loading',
    frames: [
      { t: 0, round: -20, rise: 13, span: 50, at: [3, -12, 5] },
      { t: 5, round: -36, rise: 20, span: 53, at: [-1, -12, 5] },
      { t: 11, round: -52, rise: 25, span: 60, at: [-3, -9, 5] },
    ],
  },
  /** And the arm takes them out again, with what they paid in front. */
  payday: {
    name: 'payday', in: 1.1, out: 1.4, hold: true, clear: '.uc-slip',
    frames: [
      { t: 0, round: -24, rise: 15, span: 58, at: [0, -13, 4] },
      { t: 12, round: -46, rise: 24, span: 70, at: [-3, -10, 3] },
    ],
  },
  /** The clamps let go: from below, where the station and the Ring of the Earth stand over her, and round astern as she lights her engines. */
  depart: {
    name: 'depart', in: 1.2, out: 2.6, clear: '.uc-bubble', whole: 140,
    frames: [
      { t: 0, round: -52, rise: -20, span: 96, at: [22, 0, 8] },
      { t: 4, round: -78, rise: -15, span: 150, at: [6, 0, 8] },
      { t: 7.5, round: -126, rise: 2, span: 160, at: [-8, 0, 2] },
      { t: 11, round: -152, rise: 16, span: 190, at: [0, 0, 0] },
    ],
  },
  /** In on the small jets, from astern, until she lies at her berth. */
  dock: {
    name: 'dock', in: 1.6, out: 3, clear: '.uc-bubble', whole: 140,
    frames: [
      { t: 0, round: -150, rise: 16, span: 170, at: [0, 0, 0] },
      { t: 4, round: -110, rise: 14, span: 130, at: [0, 0, 0] },
      { t: 8.5, round: -66, rise: 15, span: 150, at: [6, 0, 0] },
      { t: 15, round: -52, rise: 19, span: 172, at: [6, 0, 0] },
    ],
  },
} satisfies Record<string, Shot>;

/** From where a ship of ours is seen off, for each side the captain looks from: on his side of her, where nothing stands between. */
const seenOff: Record<Leaver['gaze'], readonly [round: number, rise: number]> = { low: [-96, 12], high: [-112, -24], lee: [60, 42], under: [18, -36] };
/** The first ship of the company casts off: close by her flank, and then after her as she draws away. */
export function castOff({ at: [x, y, z], long, gaze, seconds }: Leaver): Shot {
  const [round, rise] = seenOff[gaze], end = Math.max(8, Math.min(17, seconds * 0.12));
  // She keeps one thrust, so the way she has made goes with the square of the time. When the clock runs fast she is soon out of it.
  const frame = (share: number, turn: number, lift: number, wide: number): ShotFrame => {
    const t = share * end, run = Math.min(420, 9000 * (t / seconds) ** 2);
    return { t, round: round + turn, rise: rise + lift, span: Math.max(70, long * wide) + run * 0.5, at: [x + run * 0.8, y, z] };
  };
  return { name: 'cast-off', in: 1.6, out: 2.6, clear: '.uc-bubble', frames: [frame(0, 26, -6, 1.15), frame(0.4, 10, 0, 1.35), frame(0.7, -8, 3, 1.7), frame(1, -22, 5, 2.4)] };
}
