import { moonSite, PEAK_LIT, type MoonSite } from './moon-sites';
import { moons, noonAt, overhead, type Giant, type Moon, type MoonId } from './moons';
import { outline, rockInks, type Point } from './rock-look';
import { classes, rockOf, sizeWords } from './rocks';
import { roll } from './types';

// What the ground of a moon looks like, drawn flat: its face with the claim
// marked on it, its soil cut open under a rig, and the sky over it. The sky is
// reckoned and not invented. Every one of these moons keeps one side to its
// planet, so the planet stands still over a claim for ever, as high as the
// claim's own place has it, and on the far side it never comes up at all.

// ── The sky ────────────────────────────────────────────────────────────

/** A direction in the sky of a claim: degrees over the horizon, and degrees from north by way of east. */
export interface Aim { high: number; round: number }
const rad = Math.PI / 180, turn = (degrees: number) => ((degrees % 360) + 360) % 360;
/** Where something stands that is overhead at a longitude on the equator. */
export function aimAt(lat: number, lon: number, over: number): Aim {
  const a = lat * rad, d = (over - lon) * rad;
  const east = Math.sin(d), north = -Math.sin(a) * Math.cos(d), up = Math.cos(a) * Math.cos(d);
  return { high: Math.asin(Math.max(-1, Math.min(1, up))) / rad, round: turn(Math.atan2(east, north) / rad) };
}
/** The longitude where it is noon. Our Moon's is the true one. The hour of day on the others is ours: only its length is theirs. */
export const noonOn = (moon: Pick<Moon, 'id' | 'day'>, jd: number) =>
  moon.id === 'moon' ? noonAt(jd) : turn(roll(moon.id, 'noon') * 360 - ((jd - 2_451_545) * 24 * 360) / moon.day);
export interface Sky {
  planet: Giant;
  /** How wide it is, in degrees. */
  wide: number;
  at: Aim;
  /** Whether any of it clears the horizon. Under the haze of Titan nobody has ever seen Saturn. */
  seen: boolean;
  sun: Aim;
  /** The share of the planet's face that is lit, and the side the light comes from: 1 from the right, -1 from the left. */
  lit: number;
  side: 1 | -1;
}
/** What hangs over a claim at a moment. */
export function skyOver(s: MoonSite, jd: number): Sky {
  const moon = moons[s.moon], noon = noonOn(moon, jd), wide = overhead(moon), at = aimAt(s.at[0], s.at[1], 0);
  const sun = aimAt(s.at[0], s.at[1], noon);
  // On a peak of light it goes round the horizon, a hand over it. In a floor that never sees it, it is behind the rim.
  const low = s.sun === 'peak' ? { ...sun, high: Math.max(1.5, sun.high) } : s.sun === 'dark' ? { ...sun, high: Math.min(-2, sun.high) } : sun;
  // Seen from the moon the planet is full when the Sun is behind us: when it is noon on the far side.
  return { planet: moon.over, wide, at, seen: !moon.air && at.high > -wide / 2, sun: low, lit: (1 - Math.cos(noon * rad)) / 2, side: turn(noon) < 180 ? 1 : -1 };
}
/** How much light falls on a claim at a moment: 1 in the day, and something in the night when the planet is up and lit. */
export function daylight(s: MoonSite, jd: number) {
  const { sun, seen, lit, wide } = skyOver(s, jd), moon = moons[s.moon];
  if (moon.air) return 0.35 + 0.4 * Math.max(0, Math.sin(sun.high * rad));
  const day = s.sun === 'peak' ? PEAK_LIT : Math.max(0, Math.min(1, (sun.high + 1) / 8));
  return Math.max(day, seen ? Math.min(0.3, lit * (0.06 + wide / 200)) : 0.03);
}
/** The sky in words, for who cannot see it: what stands in it, and whether it is day. */
export function skyWords(s: MoonSite, jd: number) {
  const { seen, at, wide, sun, planet } = skyOver(s, jd), moon = moons[s.moon];
  if (moon.air) return 'Orange haze from one end to the other. ' + (sun.high > 0 ? 'It is day, as far as one can tell.' : 'It is night.');
  const name = planet === 'earth' ? 'The Earth' : planet[0].toUpperCase() + planet.slice(1);
  const size = wide / 0.53, times = size < 1.5 ? '' : ', ' + Math.round(size) + ' times as wide as the Moon is from the Earth';
  return (!seen ? name + ' never comes up here.' : at.high < 6 ? name + ' stands on the horizon' + times + '.' : name + ' stands ' + Math.round(at.high) + ' degrees high and does not move' + times + '.') +
    (s.sun === 'dark' ? ' The Sun never gets in.' : sun.high > 0 ? ' It is day.' : ' It is night.');
}

// ── The ground ─────────────────────────────────────────────────────────

/** Soil, its edge in the light, and what is under it, as the drawings of a rock have them. */
export const moonInks: Record<MoonId, { rock: string; edge: string; inside: string }> = {
  moon: { rock: '#6d6c69', edge: '#d8d5cc', inside: '#2a2b2e' },
  phobos: { rock: '#4d4038', edge: '#b39a88', inside: '#211b18' },
  deimos: { rock: '#63533f', edge: '#cbb493', inside: '#29221b' },
  callisto: { rock: '#57514a', edge: '#c9bda9', inside: '#232327' },
  ganymede: { rock: '#6a6056', edge: '#d9ccb6', inside: '#27262a' },
  io: { rock: '#8a7430', edge: '#f0dc86', inside: '#33240f' },
  titan: { rock: '#6d4218', edge: '#e0a257', inside: '#2b1a0c' },
  enceladus: { rock: '#93aabb', edge: '#f5fbff', inside: '#22394a' },
};
/** The ground a deed is on, as its drawings need it: a rock of ours or a moon. */
export interface Face { id: string; name: string; metres: number; solid: boolean; ink: { rock: string; edge: string; inside: string }; words: string; moon?: MoonSite }
const compass = (n: number, plus: string, minus: string) => Math.abs(n).toFixed(1) + '° ' + (n < 0 ? minus : plus);
export const whereWords = (s: MoonSite) => compass(s.at[0], 'N', 'S') + ' ' + s.at[1].toFixed(1) + '° E';
export function faceOf(id: string): Face | undefined {
  const s = moonSite(id);
  if (s) return { id, name: s.name, metres: 3_000, solid: true, ink: moonInks[s.moon], words: moons[s.moon].name + ' · ' + whereWords(s), moon: s };
  const rock = rockOf(id);
  return rock && { id, name: rock.name, metres: rock.metres, solid: rock.solid, ink: rockInks[rock.cls], words: classes[rock.cls].name + ' · ' + sizeWords(rock.metres) };
}
/** Level ground with a little in it, from one edge of a drawing to the other and down out of it. */
function soil(id: string, cx: number, top: number, foot: number, n = 22): Point[] {
  const wave = [3, 5, 8, 13].map((k) => ({ k, a: 5 / Math.sqrt(k), at: roll(id, 'soil', k) * 2 * Math.PI })), half = cx + 24;
  const line = Array.from({ length: n + 1 }, (_, i): Point => {
    const x = -24 + (2 * half * i) / n, out = Math.min(1, Math.abs(x - cx) / 60);
    // Flat where the rig stands.
    return [Math.round(x * 10) / 10, Math.round((top + out * wave.reduce((sum, w) => sum + w.a * Math.sin((w.k * x) / 60 + w.at), 0)) * 10) / 10];
  });
  return [...line, [2 * cx + 30, foot], [-30, foot]];
}
/** The edge of what a base is cut in: all round a rock, and straight across for a moon. */
export const groundShape = (id: string, cx: number, cy: number, rx: number, ry: number, points = 26): Point[] =>
  moonSite(id) ? soil(id, cx, cy - ry, cy + ry + 60) : outline({ id }, cx, cy, rx, ry, points);

// ── A face ─────────────────────────────────────────────────────────────

/** A spot on the face of a moon, in parts of its radius, when a point of it is turned to us. */
function seenAt(lat: number, lon: number, from: [number, number]) {
  const a = lat * rad, b = from[0] * rad, d = (lon - from[1]) * rad;
  return { x: Math.cos(a) * Math.sin(d), y: -(Math.cos(b) * Math.sin(a) - Math.sin(b) * Math.cos(a) * Math.cos(d)), z: Math.sin(b) * Math.sin(a) + Math.cos(b) * Math.cos(a) * Math.cos(d) };
}
export interface Mark { x: number; y: number; r: number; squeeze: number; tilt: number; ink: string; alpha: number }
/** What is on each moon that one would know it by: latitude, longitude, size in degrees, colour and how strong it is. */
const marks: Record<MoonId, [lat: number, lon: number, size: number, ink: string, alpha: number][]> = {
  // The seas, the rays of Tycho and the dark floor at the south pole.
  moon: [[18, 303, 24, '#5f5f60', 0.8], [33, 344, 17, '#626261', 0.85], [28, 17, 11, '#5b5b5d', 0.9], [8, 31, 13, '#58595c', 0.95], [-8, 51, 11, '#606062', 0.85], [17, 59, 7, '#57585b', 0.9], [-21, 343, 9, '#68686a', 0.7], [-24, 321, 7, '#636365', 0.8], [-43, 349, 5, '#e8e6df', 0.9], [-43, 349, 15, '#d6d3ca', 0.25], [9.6, 340, 3.5, '#e4e2da', 0.9]],
  // Stickney takes half of it.
  phobos: [[1, 311, 26, '#3b302a', 0.95], [-11, 306, 7, '#2b231e', 0.9], [-45, 4, 9, '#54463c', 0.8], [20, 30, 10, '#4a3d35', 0.7], [-20, 60, 8, '#463a32', 0.8], [45, 330, 11, '#54463c', 0.6]],
  deimos: [[12.5, 1.8, 8, '#5d4f3e', 0.9], [-5, 352, 5, '#55483a', 0.9], [30, 40, 16, '#b09a7e', 0.45], [-30, 330, 14, '#a8937a', 0.4], [-40, 40, 9, '#5f5140', 0.6]],
  // A dark ball full of bright holes, and two rings of ridges where something large came in.
  callisto: [[15, 304, 19, '#b8ab97', 0.35], [15, 304, 9, '#d3c7b2', 0.6], [32, 220, 17, '#b1a591', 0.35], [32, 220, 7, '#cfc3ae', 0.6], [-57, 338, 9, '#ece4d6', 0.85], [-20, 20, 4, '#ddd2c0', 0.8], [40, 10, 3, '#e5dbc9', 0.8], [5, 250, 4, '#d9cebc', 0.8], [-30, 270, 5, '#d9cebc', 0.7], [-10, 190, 3, '#e5dbc9', 0.8], [-45, 200, 4, '#d3c7b2', 0.7]],
  ganymede: [[36, 222, 33, '#5b4f45', 0.75], [-15, 180, 26, '#62564b', 0.6], [-25, 275, 24, '#5f5348', 0.65], [1, 200, 10, '#cabfae', 0.6], [-40, 205, 7, '#f2ebdf', 0.9], [20, 320, 20, '#5d5147', 0.6], [60, 210, 12, '#e6dfd4', 0.45]],
  // Every dark spot is a vent, and Pele has a red ring.
  io: [[-18.7, 104.7, 20, '#c0522a', 0.6], [-18.7, 104.7, 12, '#d9be5a', 0.85], [-18.7, 104.7, 4, '#2e2117', 1], [13, 51, 9, '#3c2c1c', 0.9], [13, 51, 4, '#6b4a24', 1], [-2, 75, 5, '#4b3820', 0.9], [20, 120, 5, '#54401f', 0.9], [-50, 60, 12, '#9a8a50', 0.6], [45, 90, 14, '#b9aa6a', 0.6], [-35, 130, 6, '#f2ead0', 0.8], [30, 20, 5, '#4b3820', 0.9]],
  titan: [[67, 43, 13, '#3b230f', 0.55], [79, 112, 8, '#3b230f', 0.6], [0, 100, 20, '#8a5720', 0.45], [-15, 30, 18, '#90602a', 0.4]],
  enceladus: [[-82, 210, 5, '#5aa6c9', 0.9], [-79, 75, 5, '#5aa6c9', 0.9], [-35, 60, 8, '#c6d8e4', 0.6], [-20, 180, 9, '#c9dbe6', 0.6], [-50, 140, 7, '#bed3e0', 0.6]],
};
/** The way each is turned when a claim on it is shown: so far off the middle that one sees it is a ball. */
const viewOf = (s: MoonSite): [number, number] => [Math.max(-58, Math.min(58, s.at[0] * 0.72)), s.at[1] - 22];
/** The marks that face us, and where the claim is, for a moon drawn so large. */
export function moonFace(s: MoonSite, cx: number, cy: number, r: number): { marks: Mark[]; pin: { x: number; y: number } } {
  const from = viewOf(s), at = (lat: number, lon: number) => seenAt(lat, lon, from), pin = at(...s.at);
  const list = marks[s.moon].flatMap(([lat, lon, size, ink, alpha]): Mark[] => {
    const p = at(lat, lon);
    return p.z < 0.06 ? [] : [{ x: cx + p.x * r, y: cy + p.y * r, r: r * Math.sin(size * rad), squeeze: Math.max(0.2, p.z), tilt: Math.atan2(p.y, p.x) / rad, ink, alpha }];
  });
  return { marks: list, pin: { x: cx + pin.x * r, y: cy + pin.y * r } };
}
/** Phobos and Deimos are not round. */
export const lumpy = (moon: MoonId) => moon === 'phobos' || moon === 'deimos';
export const moonBall = (moon: MoonId, cx: number, cy: number, r: number) => outline({ id: 'moon-' + moon }, cx, cy, r, r * (moon === 'phobos' ? 0.84 : 0.8), 22);
export const giantInks: Record<Giant, [light: string, band: string, dark: string]> = {
  earth: ['#8fc1ee', '#e9f3fb', '#16283d'], mars: ['#c9764a', '#8f4a2c', '#2a1510'], jupiter: ['#dcc3a0', '#a5744f', '#2b2119'], saturn: ['#e6d3a3', '#bb9f6b', '#2c2618'],
};
