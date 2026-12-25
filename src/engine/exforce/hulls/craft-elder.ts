import { Color, Vector3 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { HullBuilder, finish, hoop, tube, turned, type P3 } from '../parts';
import { Smooth, look, type Form, type Look, type Plane, type Tint } from '../kit-elder';

// The Elder dropship: a drop of dark amber that seems lit from inside. No
// door, no window and no legs. To let someone in, a part of the skin turns
// clear, and a tongue of light runs down to the ground. Our own design. One
// unit is ten centimetres.

const ember = 0xffb45c,
  candle = 0xfff0cf;
const drop =
  (inset = 0): Form =>
  (t, a) => {
    // Blunt ahead and drawn out behind, as a drop is that has just let go.
    const swell = Math.sin(Math.PI * t ** 0.92) ** (0.94 + 0.34 * t ** 3),
      x = (200 - inset) * Math.cos(Math.PI * t);
    const c = Math.sin(a),
      d = Math.cos(a),
      turn = Math.abs(Math.atan2(c, d));
    // The tail lifts a little, so she looks about to rise. A soft fold starts at
    // each side of the nose, runs up over the shoulder and dies on the back.
    const lift = 17 * (0.5 - x / 400) ** 2,
      fold = 0.05 * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 2 * Math.exp(-(Math.sqrt((turn - 1.75 + 1.25 * t) ** 2 + 0.003) - 0.055) / 0.2);
    const z = d > 0 ? (72 - inset) * d : -(56 - inset) * (-d) ** 0.92,
      k = swell * (1 + fold);
    return [x, (82 - inset) * k * Math.sign(c) * Math.abs(c) ** 0.94, z * k + lift];
  };

// Amber: dark at the ends, and brighter where it is thick. Sheets of an older
// flow hang in it, thin and bright on one side and soft on the other. Fine
// threads run along the skin from nose to tail.
const shades = [0x3a1005, 0x8f3a0b, 0xe07f24, 0xffc877].map((hex) => new Color(hex));
const amber =
  (cols: number): Tint =>
  (p, n, _t, _a, u) => {
    const thick = Math.exp(-(((p.x - 24) / 122) ** 2)),
      low = 0.5 - 0.5 * n.z;
    // How far a point lies behind the front of the sheet before it, 0 to 1.
    const flow = p.x * 0.0125 + 0.34 * Math.sin(p.z * 0.021 + p.x * 0.006) + (p.y * p.y) / 21000,
      phase = flow - Math.floor(flow),
      // The front rises over a few rows of the mesh. A sharper one would show
      // the rows as steps.
      rise = Math.min(1, phase / 0.3),
      sheet = phase < 0.3 ? rise * rise * (3 - 2 * rise) : (1 - (phase - 0.3) / 0.7) ** 2.2,
      haze = 0.5 + 0.5 * Math.sin(p.x * 0.036 + 1.5 * Math.sin(p.z * 0.034 + p.x * 0.012) + (p.y * p.y) / 6400);
    const thread = (Math.round(u * cols) % 2 ? -1 : 1) * 0.09 * Math.sin(p.x * 0.045 + p.z * 0.03) * thick;
    const k = Math.min(2.99, Math.max(0, 0.16 + 1.2 * thick * (0.3 + 0.4 * low) + 0.5 * thick * haze ** 2 + 0.85 * sheet * (0.25 + 0.75 * thick) + thread)),
      i = Math.min(2, Math.floor(k));
    return { color: shades[i].clone().lerp(shades[i + 1], k - i), glow: 0.07 + 0.3 * thick * (0.35 + 0.65 * haze) + 0.22 * sheet * thick };
  };

const closed = () => {
  const m = new Smooth();
  m.sheet(Smooth.sample(drop(), amber(76), { rows: 84, cols: 76 }));
  return m.geometry();
};

// The door: an oval on the port side, given as the station and height of its
// middle with its two half axes. The ground is where the tongue ends.
const door = { x: 34, z: -8, w: 25, h: 29 },
  ground = -88,
  sides = 28;
const oval = (k: number, grow = 0): [number, number] => {
  const a = (k * 2 * Math.PI) / sides;
  return [door.x + (door.w + grow) * Math.cos(a), door.z + (door.h + grow) * Math.sin(a)];
};
// The skin at a station and a height on the port side.
const flank = (form: Form, x: number, z: number, inset = 0): Vec3 => {
  const t = Math.acos(x / (200 - inset)) / Math.PI;
  let lo = 0,
    hi = Math.PI;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (form(t, mid)[2] > z) lo = mid;
    else hi = mid;
  }
  return form(t, lo);
};

const floor = -30;
function open() {
  const m = new Smooth();
  // Cut the door through the port half only.
  const planes: Plane[] = Array.from({ length: sides }, (_, k) => {
    const [ax, az] = oval(k),
      [bx, bz] = oval(k + 1);
    const n = new Vector3(bz - az, 0, ax - bx).normalize();
    return { n, d: n.x * ax + n.z * az };
  });
  m.pierced(Smooth.sample(drop(), amber(34), { rows: 64, cols: 34, a: [0, Math.PI] }), planes);
  m.sheet(Smooth.sample(drop(), amber(28), { rows: 54, cols: 28, a: [Math.PI, 2 * Math.PI] }));

  // The skin is a hand thick. Its cut edge is grown in layers, and the
  // innermost is still wet with light.
  const lines = ([[3.4, 0], [1.4, 1.1], [0, 0], [0, -2.2], [0.8, -2.4], [0.8, -5], [2.4, -8]] as const).map(([grow, out]) =>
    Array.from({ length: 2 * sides + 1 }, (_, i): Vec3 => {
      const [x, z] = oval(i / 2, grow),
        [, y] = flank(drop(), x, z);
      return [x, y + out, z];
    }),
  );
  m.ribbon(lines, [look(0xc9701f, 0.25), look(candle, 0.8), look(0xe07f24, 0.3), look(0x8f3a0b, 0.1), look(ember, 0.7), look(candle, 0.95)]);

  // Inside is one room of light with a level floor. Ribs run up its walls and
  // meet along the crown.
  const wall = drop(9);
  const room: Form = (t, a) => {
    const [x, y, z] = wall(t, a);
    return [x * 0.6 + 14, y, Math.max(floor, z)];
  };
  const inner: Tint = (p) => {
    const step = (0.5 + 0.5 * Math.cos((p.x - door.x) * 0.26)) ** 5,
      flat = p.z <= floor + 0.5;
    // Rings lie in the floor round the stand in the middle.
    const ring = (0.5 + 0.5 * Math.cos(Math.hypot(p.x - 8, p.y + 14) * 0.52)) ** 4;
    return { color: new Color(ember).lerp(new Color(candle), flat ? 0.35 * ring : 0.2 + 0.6 * step), glow: flat ? 0.3 + 0.35 * ring : 0.2 + 0.6 * step };
  };
  m.sheet(Smooth.sample(room, inner, { rows: 36, cols: 24 }));
  const b = new HullBuilder();
  // A stand that has grown out of the floor, with a light held over it, and a
  // low bench round the far wall. An Elder needs no more than that.
  const s = (x: number) => 500 - x / 0.4;
  const column = [[13, floor], [7, floor + 2], [3.6, floor + 7], [3, floor + 11], [5.4, floor + 14], [4.6, floor + 14.6]].map(([r, z]) =>
    Array.from({ length: 14 }, (_, i): Vec3 => [8 + r * Math.cos((i * Math.PI) / 7), -14 + r * Math.sin((i * Math.PI) / 7), z]),
  );
  b.skin(column, 0xb5551a);
  turned(b, -14 / 0.4, (floor + 21) / 0.4, [[s(8) - 9, 0.4], [s(8) - 5, 7], [s(8), 9], [s(8) + 5, 7], [s(8) + 9, 0.4]], candle, { n: 12, glow: 1 });
  hoop(b, s(8), -14 / 0.4, (floor + 21) / 0.4, 15, 0.9, 0xb5551a, { axis: 'z', steps: 20, n: 4 });
  const bench = Array.from({ length: 15 }, (_, i): P3 => {
    const x = 62 - i * 8;
    return [s(x), (0.82 * flank(drop(9), (x - 14) / 0.6, floor + 6, 9)[1] * -1) / 0.4, (floor + 4) / 0.4];
  });
  tube(b, bench, [3, 9, 10, 9, 3], 0xa84a12, { n: 7, flat: 0.62 });
  m.add(finish(b));

  // The tongue: a ribbon of skin that runs from the sill to the ground, ribbed
  // across for the feet, with a raised edge of light at each side.
  const sill = floor - 0.5,
    steps = 40;
  const along = (t: number, u: number, up: number): Vec3 => {
    const ease = t * t * (3 - 2 * t),
      wide = 14 + 9 * t ** 2;
    return [door.x + u * wide, 60 + 92 * t, sill + (ground - sill) * ease + up];
  };
  const line = (u: number, up: number) => Array.from({ length: steps + 1 }, (_, i): Vec3 => along(i / steps, u, up * (1 - (i / steps) ** 6) + (Math.abs(u) < 0.9 && i % 2 ? 0.55 : 0)));
  const hue = (dark: number): Look[] =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      return { color: new Color(candle).lerp(new Color(ember), t ** 0.7).multiplyScalar(i % 2 ? 1 : dark), glow: (0.75 * (1 - t) ** 1.4 + 0.12) * (i % 2 ? 1 : dark) };
    });
  const edge = look(candle, 0.9),
    under = look(0x8f3a0b, 0.08);
  m.ribbon([line(-1, -2.2), line(-1.04, 1.6), line(-0.92, 1.8), line(-0.86, 0.5), line(0.86, 0.5), line(0.92, 1.8), line(1.04, 1.6), line(1, -2.2), line(-1, -2.2)], [under, edge, edge, hue(0.62), edge, edge, under, under]);
  return m.geometry();
}

export const model: ShipModel = {
  geometry: closed,
  skin: { seams: 0, gloss: 2, sheen: 0xffb060, film: 0.08 },
  glow: 0xffb45c,
  drives: [],
  close: [
    { label: 'Amber', pose: [60, 30, 0, 2.5, 1.2, 190] },
    { label: 'Crown', pose: [10, 0, 50, 0.8, 0.8, 220] },
  ],
  states: [
    { id: 'closed', label: 'Closed' },
    {
      id: 'open',
      label: 'Open',
      geometry: open,
      people: [
        [36, 58, floor],
        [22, 172, ground],
        [58, 196, ground],
      ],
      shot: { label: 'Doorway', pose: [34, 90, -30, 2.75, 1.3, 200] },
    },
  ],
};
