import { plinth, type Measure, type Stand } from './layout';
import { bow, deck, floor, lift } from './ship';

// One trip of one craft: off her stand, down the aisle to the catapult, out of
// the mouth, round the ship, home along the lane and down the lift to her
// stand. Plain data in the meters of ship.ts, so that the picture, the buttons
// and the tests all read one clock.

type P = [x: number, y: number, z: number];
/** Her middle, where her nose points, and how far she climbs and leans, in radians. */
export type Fix = { at: P; heading: number; pitch: number; bank: number; speed: number };
export const phases = ['Stand', 'Aisle', 'Catapult', 'Away', 'Pass', 'Homeward', 'Recovery', 'Lift', 'Home'] as const;
export type Phase = (typeof phases)[number];
export const saying: Record<Phase, string> = {
  Stand: 'Her stand turns her nose to the bow, and a sled draws her into the aisle.',
  Aisle: 'She rolls down the aisle to the catapult.',
  Catapult: 'The catapult throws her out of the mouth.',
  Away: 'She climbs out ahead of the ship and turns to port.',
  Pass: 'She comes down the port side, close in, past all the tubes.',
  Homeward: 'She turns in far astern and lines up with the lane.',
  Recovery: 'Home along the lane. Had she missed, she would fly on and out over the bow.',
  Lift: 'The lift takes her down to the gallery.',
  Home: 'The sled draws her back to her stand.',
};

// Round the ship, from the mouth to the stern. The pass clears the port wing
// tip, which is 407 m off the keel, by more than the longest craft.
const round = (m: Measure): P[] => {
  const off = 500 + m.span / 2 + m.length * 0.4;
  return [
    [bow + 230, 0, -14],
    [bow + 620, 40, 24],
    [bow + 1010, 250, 120],
    [bow + 1000, 560, 205],
    [bow + 560, off + 130, 205],
    [260, off + 20, 112],
    [-520, off, 92],
    [-1420, off - 8, 122],
    // Half a circle astern, and she is on the line of the lane.
    ...[0, 1, 2, 3, 4].map((n): P => {
      const a = (n * Math.PI) / 4,
        r = (off - 10) / 2;
      return [-1980 - r * Math.sin(a), r + r * Math.cos(a), 140 - 14 * n + 30 * Math.sin(a)];
    }),
    [-1400, 0, 54],
  ];
};

const catmull = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
const smooth = (t: number) => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** The short way round between two headings. */
export const turned = (from: number, to: number, t: number) =>
  from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * t;

/** How a craft is shown at rest: a third of a turn off the aisle, so that her side and her nose both show. */
export const restHeading = ({ turns, side }: Stand) => (turns ? (side ? -side * 0.62 : 0.34) : 0);

export function sortie(stand: Stand, m: Measure) {
  const half = m.height / 2,
    low = floor + plinth + half,
    high = deck + 0.8 + half,
    from = lift.x;
  // The flight itself is one line, from the catapult back to the lift.
  const knots: P[] = [
    [from - 300, 0, low],
    [from, 0, low],
    [bow, 0, low],
    ...round(m),
    [-bow - 60, 0, high + 17],
    [-bow + 260, 0, high + 5],
    [-bow + 620, 0, high],
    [-100, 0, high],
    [from, 0, high],
    [from + 400, 0, high],
  ];
  const line: P[] = [];
  const marks: number[] = [];
  const fine = 24;
  for (let i = 1; i + 2 < knots.length; i++)
    for (let j = 0; j < fine; j++) {
      if (!j) marks.push(line.length);
      line.push(
        [0, 1, 2].map((k) => catmull(knots[i - 1][k], knots[i][k], knots[i + 1][k], knots[i + 2][k], j / fine)) as P,
      );
    }
  line.push([...knots.at(-2)!]);
  // The deck is flat, the catapult is straight, and neither may bulge.
  for (const p of line) {
    if (p[1] === 0 && p[0] >= from && p[0] <= bow && p[2] < 0) p[2] = low;
    if (p[1] === 0 && p[0] > -bow + 300 && p[2] > 0 && p[0] <= from) p[2] = Math.max(p[2], high);
  }
  const length = [0];
  for (let i = 1; i < line.length; i++)
    length.push(length[i - 1] + Math.hypot(...[0, 1, 2].map((k) => line[i][k] - line[i - 1][k])));
  const all = length.at(-1)!,
    knot = (n: number) => length[marks[n - 1]] ?? all;
  // Speed along the line: thrown, quick in the open, slower past the ship and over the deck.
  const pace: [s: number, v: number][] = [
    [0, 4],
    [knot(2), 112],
    [knot(4), 190],
    [knot(7), 190],
    [knot(9), 165],
    [knot(11), 215],
    [knot(15), 205],
    [knot(17), 150],
    [knot(20), 138],
    [all, 1.5],
  ];
  const speedAt = (s: number) => {
    let i = 1;
    while (i < pace.length - 1 && pace[i][0] < s) i++;
    const [a, u] = pace[i - 1],
      [b, v] = pace[i],
      t = Math.min(1, Math.max(0, (s - a) / (b - a)));
    // Even thrust and even braking: the square of the speed is what grows evenly.
    return Math.sqrt(mix(u * u, v * v, t));
  };
  // When she is where.
  const clock: [t: number, s: number][] = [[0, 0]];
  for (let s = 0, t = 0; s < all;) {
    const step = Math.min(all - s, 6, Math.max(0.4, speedAt(s) * 0.05));
    t += step / Math.max(1.5, (speedAt(s) + speedAt(s + step)) / 2);
    s += step;
    clock.push([t, s]);
  }
  const flight = clock.at(-1)![0];
  const whenAt = (s: number) => clock.find(([, at]) => at >= s)?.[0] ?? flight;

  const roll = from - stand.x;
  const swing = stand.turns ? 2.6 : 0.8,
    slide = 1.2 + Math.abs(stand.y) / 22,
    drive = 2.4 + Math.sqrt(roll) * 0.46,
    drop = 5.6;
  const out = swing + slide,
    shot = out + drive + 1.4,
    back = shot + flight,
    down = back + 0.8 + drop,
    berth = down + 0.6 + drive,
    end = berth + slide + swing;
  const starts: Record<Phase, number> = {
    Stand: 0,
    Aisle: out,
    Catapult: shot - 1.4,
    Away: shot + whenAt(knot(2)),
    Pass: shot + whenAt(knot(7)),
    Homeward: shot + whenAt(knot(10)),
    Recovery: shot + whenAt(knot(17)),
    Lift: back,
    Home: down,
  };

  const along = (s: number): P => {
    let lo = 0,
      hi = length.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (length[mid] > s) hi = mid;
      else lo = mid;
    }
    const t = Math.min(1, Math.max(0, (s - length[lo]) / (length[hi] - length[lo] || 1)));
    return [0, 1, 2].map((k) => mix(line[lo][k], line[hi][k], t)) as P;
  };
  const way = (s: number): P => {
    const reach = 26,
      a = along(Math.max(0, s - reach)),
      b = along(Math.min(all, s + reach)),
      d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
    return [0, 1, 2].map((k) => (b[k] - a[k]) / d) as P;
  };
  const rest = restHeading(stand);
  const still = (x: number, y: number, z: number, heading = 0): Fix => ({
    at: [x, y, z],
    heading,
    pitch: 0,
    bank: 0,
    speed: 0,
  });

  /** Where she is at a second of her trip. */
  function at(t: number): Fix {
    if (t <= swing) return still(stand.x, stand.y, low, turned(rest, 0, smooth(t / swing)));
    if (t <= out) return still(stand.x, mix(stand.y, 0, smooth((t - swing) / slide)), low);
    if (t <= out + drive) return still(mix(stand.x, from, smooth((t - out) / drive)), 0, low);
    if (t <= shot) return still(from, 0, low);
    if (t < back) {
      const now = t - shot;
      let lo = 0,
        hi = clock.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (clock[mid][0] > now) hi = mid;
        else lo = mid;
      }
      const [t0, s0] = clock[lo],
        [t1, s1] = clock[hi],
        s = mix(s0, s1, (now - t0) / (t1 - t0 || 1)),
        v = speedAt(s),
        ahead = way(s),
        before = way(Math.max(0, s - 70)),
        after = way(Math.min(all, s + 70));
      // She leans into a turn as a pilot would, by the pull she feels.
      const yaw = Math.atan2(before[0] * after[1] - before[1] * after[0], before[0] * after[0] + before[1] * after[1]);
      const pull = ((yaw / 140) * v * v) / 42;
      const free = smooth((s - knot(2)) / 220) * smooth((knot(18) - s) / 260);
      return {
        at: along(s),
        heading: Math.atan2(ahead[1], ahead[0]),
        pitch: Math.asin(Math.max(-1, Math.min(1, ahead[2]))) * free,
        bank: -Math.atan(pull) * free,
        speed: v,
      };
    }
    if (t <= down) return still(from, 0, mix(high, low, smooth((t - back - 0.8) / drop)));
    if (t <= berth) return still(mix(from, stand.x, smooth((t - down - 0.6) / drive)), 0, low);
    if (t <= berth + slide) return still(stand.x, mix(0, stand.y, smooth((t - berth) / slide)), low);
    return still(stand.x, stand.y, low, turned(0, rest, smooth((t - berth - slide) / swing)));
  }
  return {
    at,
    end,
    starts,
    phase(t: number): Phase {
      let now: Phase = 'Stand';
      for (const phase of phases) if (t >= starts[phase]) now = phase;
      return now;
    },
    /** How far the lift is down, from 0 to 1. It waits at the top for her, and goes up again after her. */
    platform: (t: number) =>
      t < shot ? 1 : t < back ? 1 - smooth((t - shot - 5) / 7) : smooth((t - back - 0.8) / drop),
    /** How hard her engines burn, from 0 to 1. */
    burn: (t: number) =>
      t < shot || t > back
        ? 0
        : Math.min(1, smooth((t - shot) / 0.5)) *
          (t > starts.Recovery ? 0.35 : t > starts.Homeward ? 0.6 : 1) *
          smooth((back - t) / 3),
    /** Whether she is under the roof of the gallery or in the throat. */
    inside: (t: number) => t < starts.Away || t > back + 0.8 + drop * 0.35,
    /** Seconds on the sled and in the aisle, for the lights that go before her. */
    shot,
    back,
    down,
    berth,
    drop,
  };
}
export type Sortie = ReturnType<typeof sortie>;
