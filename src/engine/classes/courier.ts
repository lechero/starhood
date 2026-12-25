import {
  amber,
  at,
  beacon,
  bell,
  blade,
  cap,
  carbon,
  circle,
  drum,
  ease,
  glass,
  glazed,
  green,
  ice,
  mirror,
  navy,
  outline,
  oval,
  pearl,
  pillar,
  pit,
  point,
  red,
  shade,
  sides,
  silver,
  slab,
  slate,
  spin,
  steel,
  stencil,
  sweep,
  tube,
  turn,
  white,
  type Built,
  type Ctx,
} from './kit';

// The Courier, the free captains' express boat. Two long drive nacelles run
// either side of a needle fuselage, joined to it by a swept wing. The vault
// sits between them, armoured and banded, with its door in the roof, and the
// parcels that will not fit inside ride in canisters on its shoulders. Aft of
// it a single sphere of reaction mass hangs on the tie bar.

// Station, half beam, crown and keel.
const fuselage = [
  [56, 4, 3.4, -3.4],
  [68, 9, 7.4, -6.4],
  [100, 12, 9.6, -8],
  [150, 11, 9, -7.4],
  [200, 6.6, 5.8, -4.8],
  [228, 2.8, 2.6, -2.1],
  [238.5, 0.4, 0.4, -0.3],
];
// Station and radius.
const nacelle = [
  [19, 7.4],
  [30, 8.6],
  [72, 8.6],
  [112, 7.2],
  [142, 4.6],
  [156, 1.7],
  [159, 0.2],
];
// Station, half beam, crown, keel and corner radius.
const vault = [
  [60, 12, 8.6, -8.6, 3],
  [66, 15.6, 10.2, -10.2, 3.6],
  [106, 15.6, 10.2, -10.2, 3.6],
  [112, 12, 8.6, -8.6, 3],
];
const abeam = 26;

export function courier(c: Ctx): Built {
  const { b, paint } = c;
  const engines = [-abeam, abeam];
  const round = c.fine ? 36 : c.mid ? 18 : 10,
    k = c.fine ? 4 : c.mid ? 2 : 1;

  // The fuselage: white over a dark belly, with a cheat line down each side.
  const body = sweep(
    c,
    fuselage,
    ([, half, top, bottom]) => oval(half, top, bottom, 2.3, round),
    (s, y, z) => {
      const [, half, top, bottom] = ease(fuselage, s),
        f = (z - bottom) / (top - bottom);
      if (s > 226) return slate;
      if (Math.abs(y) > half * 0.72 && f > 0.46 && f < 0.62) return s > 120 ? paint : steel;
      return f < 0.3 ? steel : f < 0.46 ? silver : f > 0.9 ? pearl : white;
    },
  );
  cap(c, body[0], steel);
  if (c.mid) tube(c, point(237.6, 0, 0), point(240.6, 0, 0), 0.26, silver, { r2: 0.08 });

  // The drive nacelles: a bell, a long fuel cell and a fine entry.
  for (const side of sides) {
    const y = side * abeam;
    const pod = sweep(
      c,
      nacelle,
      ([, r]) => circle(r, round),
      (s, _y, z) => {
        const r = ease(nacelle, s)[1];
        if (s < 28) return slate;
        if (s > 146 || (s > 100 && s < 106)) return paint;
        return z < -r * 0.4 ? steel : z > r * 0.82 ? pearl : white;
      },
      { y },
    );
    cap(c, pod[0], carbon);
    bell(c, y, 9, { root: 20.5 });
    if (c.mid)
      for (const s of [44, 80])
        turn(
          c,
          y,
          0,
          [
            [s - 1.4, 8.62],
            [s - 1, 9.1],
            [s + 1, 9.1],
            [s + 1.4, 8.62],
          ],
          slate,
          { seg: round },
        );
    if (c.fine) {
      // Coolant lines along the crown and the access doors on the flank.
      for (const v of [-2.2, 2.2])
        tube(c, point(34, y + v, 8.5), point(96, y + v, 7.6), 0.42, amber, { glow: 0.6, seg: 5 });
      for (const s of [56, 66]) b.box(at(s), y + side * 8.5, 0.4, 6, 0.5, 4.4, pit);
    }

    // The wing that carries the nacelle, and the fin swept up from its flank.
    blade(
      c,
      [
        { lead: point(124, side * 8, 0), trail: point(62, side * 8, 0), thick: 4.2 },
        { lead: point(98, side * abeam, 0), trail: point(58, side * abeam, 0), thick: 3 },
      ],
      [0, 0, 1],
      silver,
      paint,
    );
    blade(
      c,
      [
        { lead: point(66, side * 32.5, 3.4), trail: point(30, side * 32.5, 3.4), thick: 2.2 },
        { lead: point(40, side * 45, 15.4), trail: point(25, side * 45, 15.4), thick: 0.7 },
      ],
      [0, -side * 0.69, 0.72],
      shade(slate, -0.15),
      paint,
    );
  }
  // The tie bar between the nacelles, and the sphere of reaction mass on it.
  blade(
    c,
    [
      { lead: point(52, -abeam, 0), trail: point(34, -abeam, 0), thick: 2.6 },
      { lead: point(52, abeam, 0), trail: point(34, abeam, 0), thick: 2.6 },
    ],
    [0, 0, 1],
    steel,
  );
  drum(c, 34, 54, 0, 0, 8.6, white, { seg: round, head: 8.6 });
  if (c.mid)
    turn(
      c,
      0,
      0,
      [
        [42.6, 8.7],
        [42.6, 9.3],
        [45.4, 9.3],
        [45.4, 8.7],
      ],
      paint,
      { seg: round },
    );

  // The vault: an armoured strongroom with the operator's band round it.
  const strong = sweep(
    c,
    vault,
    ([, half, top, bottom, radius]) => {
      const h = top - bottom;
      return outline(
        mirror([
          [half * 0.6, bottom, radius * 0.7],
          [half, bottom + h * 0.24],
          [half, bottom + h * 0.44, 0],
          [half, bottom + h * 0.6, 0],
          [half, top - h * 0.22],
          [half * 0.62, top, radius * 0.7],
        ]),
        radius,
        k,
      );
    },
    (s, y, z) => {
      const [, half, top, bottom] = ease(vault, s),
        f = (z - bottom) / (top - bottom);
      if (Math.abs(y) > half * 0.97 && f > 0.44 && f < 0.6) return paint;
      return f > 0.94 ? steel : f < 0.2 ? navy : slate;
    },
    { step: c.fine ? 3 : c.step },
  );
  cap(c, strong[0], navy);
  cap(c, strong.at(-1)!, navy);
  // The door in the roof: a ring, a wheel and the lock lamps.
  const door = c.fine ? 20 : c.mid ? 12 : 8;
  spin(
    c,
    86,
    0,
    10,
    [
      [6.2, 0],
      [6.2, 1.2],
      [5, 1.8],
      [5, 1],
    ],
    silver,
    { seg: door },
  );
  spin(
    c,
    86,
    0,
    10,
    [
      [5, 1.1],
      [1.6, 1.1],
      [1.6, 2],
      [0, 2],
    ],
    navy,
    { seg: door },
  );
  if (c.fine) {
    for (let j = 0; j < 3; j++) {
      const a = (j * Math.PI) / 3;
      tube(
        c,
        [at(86) - 4.6 * Math.cos(a), -4.6 * Math.sin(a), 11.5],
        [at(86) + 4.6 * Math.cos(a), 4.6 * Math.sin(a), 11.5],
        0.3,
        pearl,
        { seg: 5 },
      );
    }
    for (let j = 0; j < 6; j++) {
      const a = (j * Math.PI) / 3 + Math.PI / 6;
      b.box(at(86) + 5.6 * Math.cos(a), 5.6 * Math.sin(a), 11.4, 0.9, 0.9, 0.6, j % 3 ? amber : paint, 1.2);
    }
    for (const side of sides) for (const s of [70, 102]) b.box(at(s), side * 15.7, -3.4, 4, 0.5, 4, carbon);
  }

  // The parcels carried outside: four canisters on each shoulder of the vault.
  for (const side of sides) {
    if (c.mid) slab(c, 63, 109, side * 11, 3.4, 8.4, 10.4, steel, { round: 0.6, bevel: 1 });
    for (let i = 0; i < 4; i++) {
      if (2 * i + (side === 1 ? 0 : 1) >= c.racks) continue;
      const s = 66 + i * 10.6;
      drum(c, s, s + 9.4, side * 11, 12.7, 2.7, (i + (side === 1 ? 0 : 1)) % 2 ? white : paint, {
        seg: c.fine ? 14 : 8,
        head: 1.6,
      });
      if (c.fine) b.box(at(s + 4.7), side * 11, 15.45, 3, 1.4, 0.2, navy);
    }
  }

  // The cockpit: a low canopy on the crown.
  pillar(
    c,
    [
      { z: 6.6, s0: 158, s1: 197, w: 11.4 },
      { z: 9.2, s0: 161, s1: 193.4, w: 9.4 },
      { z: 10.8, s0: 167, s1: 186, w: 6 },
    ],
    (level) => (level ? pearl : glass),
    { roof: pearl, glow: glazed(0), round: 4 },
  );
  if (c.mid) {
    tube(c, point(151, 0, 8.8), point(151, 0, 17.4), 0.42, silver);
    spin(
      c,
      143,
      0,
      9.2,
      [
        [0.5, 0],
        [0.7, 1.2],
        [2.6, 2.1],
        [2.8, 2.5],
        [0.6, 1.7],
        [0, 1.7],
      ],
      white,
    );
    beacon(c, 151, 0, 17.9, amber, 0.8);
  }
  if (c.fine) {
    b.box(at(127), 0, 9.42, 11, 8, 0.1, navy);
    stencil(c, 'CX', 127, -2.4, 9.5, 5.2);
    for (const side of sides)
      for (const s of [172, 180, 188])
        b.box(
          at(s),
          side * (ease(fuselage, s)[1] * 0.96),
          1.6,
          3.4,
          0.5,
          1,
          s === 180 ? ice : pit,
          s === 180 ? 1.5 : 0,
        );
  }

  // Red to port and green to starboard on the fin tips.
  const lights = sides.map((side) => beacon(c, 32, side * 45.2, 15.6, side > 0 ? red : green));
  return { engines, lights };
}
