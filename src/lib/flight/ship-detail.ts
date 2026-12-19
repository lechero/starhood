import type { Vec3 } from '../astro/kepler';
import { registry, type Class } from './registry';
import type { Detail } from './ship-model';

type Kit = {
  pod: (x: number, y: number, z: number, w: number, d: number, h: number, color: number) => void;
  strip: (x: number, y: number, z: number, w: number, d: number, color: number) => void;
  section: (x: number, y: number, z: number, r: number, h: number) => Vec3[];
  sleeve: (rings: Vec3[][], tones: number[], cap: number) => void;
  face: (tone: number, points: Vec3[]) => void;
  paint: number;
  detail: Detail;
};
const white = 0xe6edf2,
  silver = 0x9bafbf,
  edge = 0x53697f,
  dark = 0x25364b,
  gap = 0x08121e;
const ice = 0x9deaff,
  hot = 0xffac47,
  red = 0xff4a3e,
  green = 0x45ffca;
const alloy = [white, silver, edge, dark, gap, dark, edge, silver];

function collar(k: Kit, x: number, y: number, z: number, r: number) {
  const ring = (radius: number, h: number) =>
    Array.from({ length: 12 }, (_, i): Vec3 => [
      x + radius * Math.cos((i * Math.PI) / 6),
      y + radius * Math.sin((i * Math.PI) / 6),
      z + h,
    ]);
  k.sleeve([ring(r, 0), ring(r, 3), ring(r * 0.83, 4)], alloy, dark);
  k.face(silver, ring(r * 0.75, 4.2));
  k.face(gap, ring(r * 0.56, 4.3));
  k.strip(x - r * 0.36, y - 0.7, z + 4.5, r * 0.72, 1.4, hot);
}

function bridge(k: Kit, x: number, z: number, beam: number) {
  const { pod, strip, paint } = k;
  pod(x, 0, z, 38, beam + 5, 16, silver);
  pod(x + 2, 0, z + 8, 30, beam, 9, dark);
  pod(x + 6, 0, z + 10, 25, beam + 1, 4, ice);
  pod(x + 3, 0, z + 14, 26, beam + 4, 5, white);
  strip(x - 8, -beam * 0.37, z + 16.7, 5, beam * 0.74, paint);
  for (let i = -2; i <= 2; i++) pod(x + 18, i * beam * 0.19, z + 10, 2, 1.1, 5, dark);
  pod(x - 12, 0, z + 17, 1.8, 2, 16, edge);
  pod(x - 12, 0, z + 25, 3, 14, 2, white);
  pod(x - 12, -6, z + 26, 2, 2, 2, red);
}

function container(k: Kit, x: number, y: number, w: number, d: number, loaded: boolean, mark: number) {
  const { pod, strip, paint, detail } = k;
  pod(x, y, 0, w, d, 19, dark);
  pod(x, y, 7, w - 2, d - 2, 9, edge);
  if (!loaded) {
    strip(x - w * 0.35, y - d * 0.32, 11.6, w * 0.7, d * 0.64, gap);
    for (const j of [-1, 1]) pod(x, y + j * d * 0.32, 12, w - 4, 2, 3, silver);
    strip(x - w * 0.22, y - 0.6, 11.8, w * 0.44, 1.2, hot);
    return;
  }
  const tone = mark % 3 === 1 ? white : paint;
  pod(x, y, 9, w - 1, d - 1, 31, tone);
  strip(x - w * 0.37, y - d * 0.32, 24.6, w * 0.74, d * 0.64, dark);
  strip(x - w * 0.35, y - d * 0.3, 24.8, w * 0.7, d * 0.6, tone);
  for (const s of [-1, 1]) {
    pod(x + s * w * 0.41, y, 8, 2.1, d, 34, dark);
    strip(x + s * w * 0.41 - 1, y - 2, 25.3, 2, 4, white);
    pod(x, y + s * d * 0.48, 9, w * 0.65, 1.5, 18, tone);
  }
  if (detail === 'symbol') return;
  for (let j = 0; j < 5; j++) {
    const u = x + w * (j * 0.12 - 0.27);
    strip(u, y - d * 0.26, 25, 1, d * 0.52, edge);
    for (const s of [-1, 1]) pod(u, y + s * d * 0.5, 8, 1, 1, 17, edge);
  }
  strip(x - w * 0.3, y - 3, 25.1, w * 0.6, 6, tone === white ? dark : white);
  strip(x - w * 0.24, y - 1.6, 25.2, w * 0.22, 3, tone);
}

export function fitMerchant(k: Kit, hull: Class, load: number) {
  const { pod, strip, face, section, sleeve, paint, detail } = k;
  const heavy = hull === 'Bulk freighter';
  if (hull === 'Hauler' || heavy) {
    const w = heavy ? 34 : 30,
      beam = heavy ? 32 : 23;
    pod(118, 0, 10, 152, 12, 16, white);
    strip(51, -3, 18.1, 134, 6, dark);
    for (let i = 0; i < 4; i++) {
      const x = (heavy ? 64 : 69) + i * (w + 1);
      pod(x, 0, -3, w - 7, beam * 2 + 9, 15, edge);
      for (const s of [-1, 1]) {
        const y = s * (beam * 0.5 + 7);
        container(k, x, y, w, beam, 2 * i + (s === 1 ? 0 : 1) < load, i + (s === 1 ? 0 : 2));
        if (heavy) pod(x, y, -14, w - 1, beam - 1, 20, load > i * 2 ? paint : dark);
      }
      strip(x - 6, -1.3, 18.4, 12, 2.6, hot);
    }
    bridge(k, 205, 13, heavy ? 38 : 29);
    collar(k, 33, 0, 12, 10);
    for (const s of [-1, 1]) {
      pod(37, s * (heavy ? 39 : 28), 3, 29, 12, 34, white);
      strip(28, s * (heavy ? 39 : 28) - 6, 20.2, 8, 12, paint);
      pod(205, s * (heavy ? 28 : 21), 0, 43, 9, 24, paint);
      pod(202, s * 16, -10, 28, 8, 19, edge);
      pod(113, s * (beam + 8), -5, 145, 3, 4, silver);
    }
  } else if (hull === 'Tanker') {
    for (const s of [-1, 1]) {
      const y = s * 26;
      pod(117, y / 2, 0, 154, 23, 11, dark);
      for (let j = 0; j < 2; j++) {
        const x = 48 + 72 * j;
        const rings = [
          [0, 8],
          [6, 17],
          [14, 20],
          [56, 20],
          [64, 17],
          [70, 8],
        ];
        const tank = (a: number, r: number) =>
          Array.from({ length: 16 }, (_, i): Vec3 => [
            x + a,
            y + Math.cos((i * Math.PI) / 8) * r,
            Math.sin((i * Math.PI) / 8) * r,
          ]);
        sleeve(
          rings.map(([a, r]) => tank(a, r)),
          [silver, silver, white, white, white, white, silver, edge, edge, dark, dark, dark, dark, dark, edge, silver],
          dark,
        );
        for (const a of [14, 22, 44, 55])
          sleeve([tank(a, 20.6), tank(a + 3, 20.6)], [a === 22 || a === 44 ? paint : dark], edge);
        pod(x + 36, y, 20, 19, 5, 2, gap);
        pod(x + 36, y, 21, Math.max(1, load * 2), 3, 1, paint);
      }
      pod(118, s * 6, 14, 146, 4, 5, paint);
    }
    collar(k, 110, 0, 15, 12);
    bridge(k, 203, 13, 26);
  } else if (hull === 'Courier') {
    for (const s of [-1, 1]) {
      sleeve(
        [section(13, s * 26, 0, 9, 9), section(43, s * 30, 0, 12, 11), section(138, s * 14, 0, 4, 4)],
        [paint, white, edge, dark, gap, dark, edge, white],
        edge,
      );
      pod(38, s * 32, 9, 41, 7, 9, paint);
      pod(131, s * 11, 7, 80, 6, 6, white);
      pod(31, s * 36, -5, 36, 3, 25, dark);
    }
    pod(98, 0, 11, 45, 19, 10, load ? paint : dark);
    bridge(k, 166, 9, 17);
    collar(k, 56, 0, 12, 7);
  } else if (hull === 'Prospector') {
    for (const s of [-1, 1]) {
      pod(88, s * 31, 0, 89, 20, 36, paint);
      pod(144, s * 34, -4, 69, 12, 14, dark);
      pod(181, s * 31, 1, 75, 9, 9, paint);
      pod(195, s * 26, 4, 54, 4, 5, silver);
      pod(218, s * 31, 1, 20, 18, 18, dark);
      for (let i = 0; i < 4; i++) pod(228, s * (23 + i * 5), 2, 17 - i * 2, 3, 12, white);
      pod(156, s * 34, 5, 13, 14, 12, silver);
      collar(k, 156, s * 34, 10, 7);
      for (let i = 0; i < 3; i++) pod(62 + i * 25, s * 31, 18, 11, 18, 4, edge);
    }
    bridge(k, 68, 16, 28);
    pod(142, 0, 1, 40, 40, 22, load ? paint : edge);
    for (let i = -2; i <= 2; i++) pod(167, i * 7, 2, 18, 5, 17, silver);
  } else if (hull === 'Liner') {
    for (let j = 0; j < 3; j++) {
      const z = 5 + 7 * j;
      const arcs = [
        section(25 + 17 * j, 0, z, 23 - j * 4, 4),
        section(62 + j * 13, 0, z, 36 - j * 6, 5),
        section(154, 0, z, 29 - j * 6, 5),
        section(205 - j * 13, 0, z, 11, 3),
      ];
      sleeve(arcs, [white, white, paint, silver, edge, dark, paint, white], white);
      if (detail !== 'symbol')
        for (const s of [-1, 1])
          for (let i = 0; i < 13; i++) pod(94 + i * 5, s * (34 - j * 6 - i * 0.38), z, 3.8, 2, 2.4, ice);
    }
    bridge(k, 132, 22, 21);
    for (const s of [-1, 1]) pod(31, s * 30, 0, 48, 13, 23, paint);
    collar(k, 69, 0, 18, 8);
  } else if (hull === 'Cutter') {
    for (const s of [-1, 1]) {
      sleeve(
        [section(19, s * 32, 1, 8, 9), section(60, s * 40, 1, 12, 10), section(111, s * 22, 2, 7, 5)],
        alloy,
        dark,
      );
      pod(64, s * 37, 9, 48, 17, 8, paint);
      pod(169, s * 26, 7, 44, 16, 10, white);
      pod(160, s * 26, 13, 11, 16, 3, paint);
    }
    pod(60, 0, 14, 14, 83, 4, silver);
    for (const s of [-1, 1]) pod(60, s * 39, 19, 13, 7, 6, s === 1 ? red : ice);
    bridge(k, 123, 13, 29);
    collar(k, 176, 0, 12, 11);
  } else return false;
  // Standard docking jaws on the keel.
  for (const s of [-1, 1])
    face(white, [
      [44, s * 6, -12],
      [77, s * 6, -12],
      [71, s * 8, -23],
      [55, s * 8, -23],
    ]);
  return true;
}

// Small stencil letters face up along the keel. They are geometry, so
// the marks also travel with the editable GLBs and require no font atlas.
const stencil: Record<string, string> = {
  F: '111100110100100',
  H: '101101111101101',
  C: '111100100100111',
  X: '101101010101101',
  T: '111010010010010',
  K: '101101110101101',
  P: '111101111100100',
  S: '111100111001111',
  B: '110101110101110',
  L: '100100100100111',
  D: '110101101101110',
  A: '010101111101101',
  V: '101101101101010',
};
function stencilMark(k: Kit, name: Class, x: number, z: number) {
  const u = 1.42;
  k.strip(x - 6.5, -4.8, z, 13, 9.6, dark);
  [...registry[name].code].forEach((letter, i) => {
    const rows = stencil[letter];
    for (let j = 0; j < 15; j++)
      if (rows[j] === '1')
        k.strip(
          x - 3.5 * u + i * 4 * u + (j % 3) * u,
          (1.5 - Math.floor(j / 3)) * u,
          z + 0.1,
          u + 0.02,
          u + 0.02,
          white,
        );
  });
}
export function finishHull(k: Kit, hull: Class, engines: number[], civil: boolean) {
  const { pod, strip, paint, detail, face } = k;
  const carrier = hull === 'Carrier',
    cruiser = hull === 'Cruiser',
    frigate = hull === 'Frigate';
  if (!civil)
    for (const s of [-1, 1]) {
      if (carrier) {
        // Outboard flight elevators, recessed recovery bays and landing thresholds.
        pod(123, s * 53, 0, 149, 10, 24, dark);
        for (const x of [70, 125, 179]) {
          pod(x, s * 57, 3, 38, 4, 13, gap);
          pod(x, s * 59, 8, 28, 1.5, 1.5, ice);
          pod(x, s * 57, -4, 39, 6, 2, silver);
          strip(x - 12, s * 33 - 11, 19, 1, 22, white);
        }
      } else if (cruiser) {
        for (let j = 0; j < 5; j++) {
          const x = 37 + j * 22;
          pod(x, s * 42, -5, 20, 14, 27, j === 1 ? paint : silver);
          pod(x, s * 43, 9, 14, 8, 3, dark);
        }
        collar(k, 152, s * 23, 16, 7);
      } else if (frigate) {
        // Canted stabilizers sweep back past the thermal radiators.
        for (const off of [0, 2])
          face(off ? paint : edge, [
            [24, s * (32 + off), 4],
            [72, s * (23 + off), 4],
            [43, s * (33 + off), 24],
            [25, s * (36 + off), 24],
          ]);
        pod(99, s * 19, -4, 83, 6, 7, dark);
      } else {
        for (const x of [51, 182]) {
          pod(x, s * 24, 15, 25, 13, 7, edge);
          for (let j = 0; j < 4; j++) strip(x - 9 + 5 * j, s * 24 - 4, 18.7, 2.7, 8, j === 0 ? paint : gap);
        }
        pod(207, s * 14, 4, 58, 8, 12, dark);
      }
      pod(82, s * 16, 13, 13, 7, 7, white);
      pod(83, s * 17, 17, 7, 4, 3, gap);
      // Ventral shield and maintenance channel.
      for (let i = 0; i < 4; i++) pod(72 + i * 24, s * 8, -(cruiser ? 16 : 11), 21, 13, 8, i === 2 ? paint : edge);
    }
  const lights: Vec3[] = [];
  for (const s of [-1, 1]) {
    const y = s * (carrier ? 52 : cruiser ? 46 : frigate ? 40 : hull === 'Bulk freighter' ? 42 : 32);
    lights.push([-85, y, 10]);
    pod(36, y, 5, 9, 5, 6, dark);
    pod(35, y, 8, 5, 4, 3, s > 0 ? red : green);
  }
  if (detail === 'symbol') return lights;
  for (const y of engines) {
    const r = frigate ? 9 : 11;
    // Alternating ceramic petals around the bell, aligned with the plume axis.
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6;
      const v = (x: number, b: number, q: number): Vec3 => [x, y + q * Math.cos(b), q * Math.sin(b)];
      face(j % 2 ? edge : silver, [v(2, a, r), v(2, a + 0.38, r), v(10, a + 0.38, r * 1.14), v(10, a, r * 1.14)]);
      face(gap, [v(10, a, r * 1.14), v(10, a + 0.38, r * 1.14), v(16, a + 0.38, r * 0.91), v(16, a, r * 0.91)]);
    }
  }
  if (detail !== 'display') return lights;
  if (!civil) stencilMark(k, hull, 91, (carrier ? 13 : cruiser ? 16 : 11) + 21.15);
  else {
    const top: Partial<Record<Class, [number, number]>> = {
      Hauler: [212, 29.8],
      'Bulk freighter': [212, 29.8],
      Courier: [173, 25.8],
      Liner: [139, 38.8],
      Prospector: [75, 32.8],
      Cutter: [130, 29.8],
      Tanker: [210, 29.8],
    };
    stencilMark(k, hull, ...top[hull]!);
  }
  for (const s of [-1, 1]) {
    const beam = carrier ? 43 : cruiser ? 32 : frigate ? 18 : 22;
    const h = carrier ? 18 : cruiser ? 17 : 11;
    if (carrier || cruiser)
      for (let j = 0; j < 6; j++) {
        const x = 25 + j * 5;
        strip(x, s * beam - 3, h + 1, 2.5, 6, j % 2 ? hot : gap);
      }
    if (hull === 'Hauler' || hull === 'Bulk freighter') {
      const heavy = hull === 'Bulk freighter',
        y = s * (heavy ? 31 : 24);
      pod(201, y, 0, 26, 2, 9, gap);
      for (let j = 0; j < 5; j++) pod(192 + j * 4, y + s, 0, 2, 1.2, 3, ice);
      for (let j = 0; j < 4; j++) {
        const x = 53 + j * (heavy ? 35 : 31);
        const outer = s * (heavy ? 40 : 31);
        face(silver, [
          [x, outer, -6],
          [x + 2, outer, -6],
          [x + 27, outer, -16],
          [x + 25, outer, -16],
        ]);
        face(dark, [
          [x, outer, -16],
          [x + 2, outer, -16],
          [x + 27, outer, -6],
          [x + 25, outer, -6],
        ]);
      }
      pod(115, s * (heavy ? 40 : 31), -16, 138, 3, 3, edge);
    }
    for (const y of engines) for (let j = 0; j < 4; j++) pod(13 + j * 3, y + s * 7, 8, 1, 3, 2, dark);
    if (!civil) {
      for (let j = 0; j < 7; j++) {
        const x = 63 + j * 5;
        strip(x, s * 6 - 1, h + 1, 3, 2, ice);
        pod(x, s * 9, -h - 3, 2, 3, 2, edge);
      }
    }
  }
  return lights;
}
