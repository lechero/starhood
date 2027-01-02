import type { Vec3 } from '../../../lib/astro/kepler';
import { add, clamp, cross, dot, ease, long, scale, unit, type Lens } from './lens';

// Where the camera stands for each shot. Plain arithmetic in the metres of the
// picture: the craft in hand is the origin, +Z is up as the plot has it. Nothing
// here knows a battle or a screen, so a test can walk round every shot.

/** What somebody can ask for. */
export const cameras = ['Auto', 'Beside', 'Gun', 'Target', 'Deck'] as const;
export type CameraId = (typeof cameras)[number];
/** What can be in the picture. Auto has more to choose from than the buttons say. */
export type ShotId = 'Beside' | 'Lead' | 'Gun' | 'Target' | 'Bay' | 'Launch' | 'Landing' | 'Deck' | 'Wreck';

export type Frame = { eye: Vec3; look: Vec3; up: Vec3; fov: number };
/** Something that may stand in the way: a ball about a hull, in the metres of the picture. */
export type Ball = { at: Vec3; radius: number };
export type Setting = {
  /** The way she points and the way over her head, and her length. */
  nose: Vec3;
  head: Vec3;
  length: number;
  /** Where whom she is after is drawn, and her length. */
  target?: Vec3;
  targetLength?: number;
  /** The way to the Sun, and the worlds behind it all: the way to each, and half the angle it fills. */
  sun: Vec3;
  worlds: readonly { way: Vec3; half: number }[];
  /** Everybody else. */
  others: readonly Ball[];
  /** Width over height of the picture. */
  aspect: number;
  /** Seconds since the cut. It is held at 0 for somebody who asked for less motion. */
  seconds: number;
};
/** Which of its places a shot has taken. It keeps it until the next cut. */
export type Stand = {
  side: 1 | -1;
  /** How far over her, or under her, with 1 as far up as out. */
  high: number;
  /** How far round her: 0 is behind, or ahead for a picture of her face. */
  turn: number;
};

const Z: Vec3 = [0, 0, 1];
const radians = Math.PI / 180;
export const lenses: Record<ShotId, Lens> = {
  Beside: { near: 60, pull: 0.34 },
  Lead: { near: 60, pull: 0.6 },
  Bay: { near: 60, pull: 0.6 },
  Wreck: { near: 60, pull: 0.6 },
  // These two are about somebody far away, and bring her right up.
  Gun: { near: 36, pull: 0.31 },
  Target: { near: 40, pull: 0.3 },
  Launch: { near: 4000, pull: 0.5 },
  Landing: { near: 4000, pull: 0.5 },
  Deck: { near: 4000, pull: 0.5 },
};

/** Half the angle across the narrow side of the picture, for a lens of so many degrees up and down. */
const halfWide = (fov: number, aspect: number) => Math.atan(Math.tan((fov * radians) / 2) * Math.min(1, aspect));
/** How far back something `size` metres wide fills `share` of the picture across. */
export const backFor = (size: number, share: number, fov: number, aspect: number) =>
  size / (2 * share * Math.tan((fov * radians) / 2) * Math.min(1.5, aspect));
/** A picture held upright looks through a wider lens, or there would be nothing beside her. */
const wider = (fov: number, aspect: number) =>
  fov * (aspect < 1 ? 1 + (0.42 * (1 - Math.max(0.45, aspect))) / 0.55 : 1);

/** Level with her, on one side: the way out to port or to starboard. */
function beam(nose: Vec3, side: number): Vec3 {
  const out = cross(Z, nose);
  return scale(unit(out, [0, 1, 0]), side);
}

const angle = (a: Vec3, b: Vec3) => Math.acos(clamp(dot(a, b), -1, 1));
/** From one way to another by so many radians, and not past it. */
function toward(from: Vec3, to: Vec3, by: number): Vec3 {
  const whole = angle(from, to);
  if (whole < 1e-4) return from;
  const k = clamp(by / whole);
  return unit(add(scale(from, Math.sin((1 - k) * whole)), to, Math.sin(k * whole)), from);
}

/** How good a picture is: in the Sun, with a world behind her, and with nobody in between. `at` is who it is of. */
export function worth(
  { eye, look, fov }: Frame,
  { length, sun, worlds, others, aspect, target }: Setting,
  at: Vec3 = [0, 0, 0],
) {
  const line = add(at, eye, -1),
    back = unit(line),
    ahead = unit(add(look, eye, -1)),
    far = long(line),
    half = halfWide(fov, Math.max(1, aspect));
  // A hull is seen best with the light a little from the side, and worst against it.
  const lit = -dot(back, sun);
  let value = clamp(lit + 0.35, -0.6, 1) - 0.25 * ease(lit, 0.85, 1);
  let behind = 0;
  for (const { way, half: wide } of worlds) {
    const off = angle(ahead, way),
      // A whole limb in the picture beats a face that fills it.
      shown = 1 - ease(off, Math.max(0, wide - 0.2 * half), wide + 0.85 * half),
      limb = wide > half ? 0.7 + 0.3 * ease(off, wide - 1.3 * half, wide - 0.4 * half) : 1;
    behind = Math.max(behind, Math.min(1, wide / 0.1) * shown * limb);
  }
  value += 1.5 * behind;
  if (target) value += 0.45 * (1 - ease(angle(ahead, unit(add(target, eye, -1))), 0.75 * half, 1.15 * half));
  for (const { at: middle, radius } of others) {
    const way = add(middle, eye, -1),
      d = long(way);
    if (d < radius * 1.3 + 2) value -= 20;
    else if (d < far + radius)
      value -= 9 * (1 - ease(angle(unit(way), back), 0, Math.atan((radius + 0.6 * length) / d)));
  }
  return value;
}

type Draw = (setting: Setting, stand: Stand) => Frame;

const swing = (seconds: number, reach: number, slow: number) => reach * Math.sin(seconds / slow);

const beside: Draw = ({ nose, length, target, aspect, seconds }, { side, high, turn }) => {
  const fov = wider(38, aspect),
    to = target ? unit(target) : nose,
    // Behind her shoulder, so that her guns and whom she is after are one line.
    along = unit(add(scale(nose, 0.6), to, 0.4)),
    out = beam(along, side),
    far = backFor(length, aspect < 1 ? 0.74 : 0.46, fov, aspect) * (1 - 0.07 * ease(seconds, 0, 14)),
    round = turn + swing(seconds, 0.07, 6);
  const way = unit(add(add(scale(along, -Math.cos(round)), out, Math.sin(round)), Z, high)),
    eye = scale(way, far);
  // She sits to one side, and what she flies at has the other.
  const she = scale(way, -1),
    there = unit(add(target ?? scale(along, 400), eye, -1)),
    off = Math.min((aspect < 1 ? 0.14 : 0.5) * halfWide(fov, aspect), 0.55 * angle(she, there));
  return { eye, look: add(eye, toward(she, there, off), far), up: Z, fov };
};
const lead: Draw = ({ nose, length, aspect, seconds }, { side, high, turn }) => {
  const fov = wider(34, aspect),
    far = backFor(length, aspect < 1 ? 0.68 : 0.52, fov, aspect) * (1 + 0.05 * ease(seconds, 0, 12)),
    round = turn + swing(seconds, 0.09, 7),
    out = beam(nose, side);
  const way = unit(add(add(scale(nose, Math.cos(round)), out, Math.sin(round)), Z, high));
  return { eye: scale(way, far), look: scale(nose, -0.1 * length), up: Z, fov };
};

/** Where the gun camera sits on a hull: behind the nose and over the skin, in her own metres. */
export type Perch = { x: number; z: number; tip: number };
export const gunFrame = ({ nose, head, length, target, aspect }: Setting, { x, z, tip }: Perch): Frame => {
  const eye = add(scale(nose, x), head, z),
    fov = wider(30, aspect),
    ahead: Vec3 = target ?? scale(nose, 30 * length),
    way = unit(add(ahead, eye, -1)),
    // Her own nose stays in the foot of the picture.
    drop = clamp(0.3 * Math.atan2(z - tip, Math.max(0.1, 0.5 * length - x)), 0, 0.07);
  const lower = add(way, head, -drop);
  return { eye, look: add(eye, lower, 50), up: unit(add(scale(Z, 0.4), head, 0.6)), fov };
};

/** From beside the one who is hunted. She is the origin, and `hunter` is where the craft in hand is drawn. */
export function targetFrame(setting: Setting, { side, high, turn }: Stand, hunter: Vec3): Frame {
  const { length, aspect, seconds } = setting,
    fov = wider(32, aspect),
    to = unit(hunter),
    out = beam(to, side),
    far = backFor(length, aspect < 1 ? 0.5 : 0.36, fov, aspect) * (1 - 0.06 * ease(seconds, 0, 12));
  // Held upright there is less room between the two of them, so the eye stands more in line.
  const round = (aspect < 1 ? 0.62 : 1) * turn + swing(seconds, 0.03, 6),
    way = unit(add(add(scale(to, -Math.cos(round)), out, Math.sin(round)), Z, high));
  const eye = scale(way, far);
  // Half way between the two of them: she low on one side, and he coming in on the other.
  const she = unit(scale(eye, -1)),
    he = unit(add(hunter, eye, -1));
  return { eye, look: add(eye, unit(add(scale(she, 0.42), he, 0.58)), 50), up: Z, fov };
}

const wreck: Draw = ({ nose, length, aspect, seconds }, { side, high, turn }) => {
  const fov = wider(40, aspect),
    far = backFor(length, aspect < 1 ? 0.42 : 0.26, fov, aspect) * (1 + 0.1 * ease(seconds, 0, 4)),
    way = unit(add(add(scale(nose, Math.cos(turn)), beam(nose, side), Math.sin(turn)), Z, high));
  return { eye: scale(way, far), look: [0, 0, 0], up: Z, fov };
};

/** From outside of the bay that opens: low, and a little ahead, so that the round comes past the eye. */
export function bayShot(
  { nose, head, length, aspect, seconds }: Setting,
  { side }: Stand,
  bay: { at: Vec3; out: Vec3 },
): Frame {
  const fov = wider(42, aspect),
    far = backFor(length, aspect < 1 ? 1.05 : 0.82, fov, aspect) * (1 + 0.14 * ease(seconds, 1.2, 5)),
    left = cross(head, nose),
    to = (v: Vec3) => add(add(scale(nose, v[0]), left, v[1]), head, v[2]);
  const level = Math.abs(bay.out[1]) > 0.5 ? Math.sign(bay.out[1]) : side,
    way = unit(add(add(scale(nose, 0.42 - 0.3 * ease(seconds, 0, 5)), to(bay.out), 0.66), left, 0.8 * level));
  const middle = to(bay.at);
  return {
    eye: add(scale(middle, 0.7), way, far),
    look: add(scale(middle, 0.75), nose, 0.14 * length),
    up: unit(add([0, 0, 0.5], head, 0.5)),
    fov,
  };
}

export const draws = { Beside: beside, Lead: lead, Wreck: wreck } as const;

const spread = (highs: readonly number[], turns: readonly number[]): readonly Stand[] =>
  turns.flatMap((turn) => highs.flatMap((high) => ([1, -1] as const).map((side) => ({ side, high, turn }))));
const places: Record<ShotId, readonly Stand[]> = {
  Beside: spread([0.24, -0.16, 0.5], [0.95, 0.6, 1.35, 1.85]),
  Lead: spread([0.2, -0.15, 0.45], [0.75, 0.45, 1.15]),
  Target: spread([0.26, 0.06, 0.45], [0.32]),
  Wreck: spread([0.25, -0.2, 0.55], [1.1, 0.4, 1.9, 2.7]),
  Bay: spread([0], [0]),
  Gun: spread([0], [0]),
  Launch: spread([0], [0, 1]),
  Landing: spread([0], [0, 1]),
  Deck: spread([0.3, 0.16], [0.75, 1.15, 1.95, 2.5]),
};
const alike = (a: Stand, b: Stand) => a.side === b.side && a.high === b.high && a.turn === b.turn;
/** The best of the places a shot has, as things stand at the cut. `of` is where in the picture she is. */
export function choose(
  shot: ShotId,
  frame: (stand: Stand) => Frame,
  setting: Setting,
  { before, last, of }: { before?: Stand; last?: Stand; of?: Vec3 } = {},
): Stand {
  let best = places[shot][0],
    most = -Infinity;
  for (const [i, stand] of places[shot].entries()) {
    // The places come in the order of how well they look by themselves.
    let value = worth(frame(stand), setting, of) - 0.012 * i;
    // A move to nearly the same place looks like a mistake.
    if (before && alike(before, stand)) value += 0.15;
    // And the third loss from the very same place looks like a picture that was seen before.
    if (last) value -= alike(last, stand) ? 0.9 : last.side === stand.side && last.turn === stand.turn ? 0.35 : 0;
    if (value > most) [best, most] = [stand, value];
  }
  return best;
}
/** She can no longer be seen from here: somebody flew into the line, or the camera is inside a hull. */
export const spoiled = (frame: Frame, setting: Setting) =>
  worth(frame, { ...setting, worlds: [], target: undefined }) < -3;

// ── About the carrier, in her own metres ─────────────────────────────────

/** Where craft leave a carrier and come home to her. */
export type Berths = {
  /** The mouth of a launch tube on the port side: x, y and z. The other side is its mirror image. */
  tube: Vec3;
  /** The middle of a lift on the port side, and the height of the deck round it. */
  lift: Vec3;
  /** Clear of the hull behind the tubes: metres up from the mouth of one. */
  clear: number;
};
/** A long lens for somebody who flies away: she stays as large as she was. */
const tele = (eye: Vec3, craft: Vec3, length: number, aspect: number, share: number, fov: number) =>
  clamp(
    (2 * Math.atan(length / (2 * share * Math.min(1, aspect) * Math.max(1, long(add(craft, eye, -1)))))) / radians,
    7,
    fov,
  );
/** A camera beside the tubes, ahead of them or behind: she comes out of the door and goes by. */
export function launchFrame(
  { tube, clear }: Berths,
  { turn }: Stand,
  craft: Vec3,
  length: number,
  aspect: number,
): Frame {
  const side = Math.sign(craft[1]) || 1,
    y = side * Math.abs(craft[1] || tube[1]);
  const eye: Vec3 = turn
    ? [tube[0] - 2.6 * length, y + side * 3 * length, tube[2] + clear]
    : [tube[0] + 5.4 * length, side * (Math.abs(tube[1]) + 2.1 * length), tube[2] + 0.5 * length];
  const mouth: Vec3 = [tube[0] - 0.4 * length, y, tube[2]];
  // It waits at the door, and follows her from the moment she is out.
  const out = ease(craft[0], tube[0] - 1.5 * length, tube[0] + length);
  const look = add(scale(mouth, 1 - out), craft, out);
  return { eye, look, up: Z, fov: tele(eye, look, length, aspect, 0.62, wider(44, aspect)) };
}
/** On the deck beside the lift: first up at her as she comes down, then down into the shaft. */
export function landingFrame({ lift }: Berths, { turn }: Stand, craft: Vec3, length: number, aspect: number): Frame {
  const side = Math.sign(craft[1]) || 1,
    end = turn ? 1 : -1,
    place: Vec3 = [lift[0], side * lift[1], lift[2]],
    over = craft[2] - place[2],
    down = 1 - ease(over, 0, 1.4 * length),
    far = aspect < 1 ? 1.5 : 1;
  const low: Vec3 = [end * 2.9 * length * far, side * 1.5 * length * far, 0.5 * length],
    high: Vec3 = [end * 1.5 * length * far, side * 1.15 * length * far, 1.35 * length * far];
  const eye = add(place, add(scale(low, 1 - down), high, down)),
    // Down in the shaft it looks at the shaft, and not through the deck after her.
    look: Vec3 =
      over < 0
        ? [place[0], place[1], Math.max(craft[2], place[2] - 1.2 * length) + 0.1 * length]
        : add(craft, [0, 0, 0.1 * length]);
  return { eye, look, up: Z, fov: tele(eye, look, length, aspect, 0.42, wider(46, aspect)) };
}
/** The whole ship, from a slow pass round her. */
export function deckFrame({ length, aspect, seconds }: Setting, { side, high, turn }: Stand): Frame {
  const fov = wider(36, aspect),
    round = turn + 0.012 * seconds,
    far = backFor(length * (0.35 + 0.65 * Math.abs(Math.sin(round))), 0.8, fov, aspect) + 0.3 * length;
  const way = unit([Math.cos(round), side * Math.sin(round), high]);
  return { eye: scale(way, far), look: [0.04 * length, 0, 0.02 * length], up: Z, fov };
}
