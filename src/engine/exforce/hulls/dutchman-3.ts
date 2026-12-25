import type { Vec3 } from '../../../lib/astro/kepler';
import type { Halo, ShipModel } from '../model';
import { HullBuilder, U, bell, blade, both, curve, finish, hoop, spot, tube, type P2, type P3, type Rib } from '../parts';
import { block, bottle, cylinder, drums, garland, hangarBays, head, mark, mast, paints, panel, seat, spun, strut, turnTo, turnedFace } from '../kit-thuranin';
import { casing, fitting, foil, machinery, over, sentry, tile, warDrive, type Fitting } from '../kit-thuranin-war';

// The Flying Dutchman 3.0. A Guardian cut her in half. The bow is hers, and the
// rest was found in a graveyard of ships: nothing behind the collar matches,
// and nothing on one side is repeated on the other.
const { pale, bone, slate, steel, frame, under, pit, sage, rust, red, hot, lamp } = paints;
// Maxolhx gunmetal with cold slits, Bosphuraq bronze, and the glazed clay of
// the Esselgin, of whom little more is known than their wrecks.
const gunmetal = 0x3f4856,
  night = 0x2a303a,
  edge = 0x7d8ba3,
  slit = 0x8fc4ff,
  bronze = 0xa87a42,
  tan = 0xc9a878,
  clay = 0xb5673f,
  glaze = 0xd8b48c,
  amber = 0xffa040,
  tape = 0xaab4b8,
  scorched = 0x5f605a,
  fresh = 0xeef3ef;
const tau = 2 * Math.PI,
  up = Math.PI / 2,
  metres = 800,
  k = 2400 / metres,
  m = 1000 / metres;
// The two engines stand at one height and one distance from the keel. That is
// the only thing they agree on.
const axis = { y: 99, z: 2 };
// The same untidy number every time for the same place, from 0 to 1.
const chance = (i: number) => ((i * 7919 + 4831) % 997) / 997;

const scars: Record<string, number> = {
  '0-5': scorched, '1-0': fresh, '1-3': scorched, '1-6': scorched, '2-2': fresh, '2-4': scorched, '2-8': scorched, '2-9': gunmetal,
  '3-0': scorched, '3-3': fresh, '3-4': bronze, '4-1': scorched, '4-5': fresh, '4-7': gunmetal, '4-9': scorched, '4-11': fresh,
};
const rims: Record<string, number> = { '0-2': scorched, '0-9': fresh, '0-20': gunmetal, '1-1': scorched, '1-12': bronze, '1-19': fresh, '1-27': scorched, '2-3': fresh, '2-10': scorched, '2-17': gunmetal, '2-21': fresh };

// The cut. The ring round it is made of whatever could be bolted on. Inside
// the ring her decks still end where the Guardian left them, some with the
// lights on.
function wound(b: HullBuilder) {
  const s = 560,
    face = 598;
  spun(b, [[s - 8, 62], [s - 4, 88], [s + 2, 94], [s + 42, 94], [s + 44, 90, frame], [s + 44, 86, scorched], [face, 86, pit]], under, { n: 40 });
  spun(b, [[face, 86], [face, 0]], pit, { n: 40 });
  // Sheared decks, one every four metres, each broken off where it pleased.
  let n = 0;
  for (let z = -78; z < 80; z += 5.2) {
    const wide = Math.sqrt(84 ** 2 - z * z),
      parts = Math.max(1, Math.round(wide / 17));
    for (let i = 0; i < parts; i++) {
      n++;
      const w = (2 * wide) / parts,
        y = -wide + (i + 0.5) * w;
      if (Math.abs(y) < 30 && Math.abs(z) < 34) continue;
      const end = face + 4 + 15 * chance(n) ** 1.6;
      block(b, face - 1, end, y, w - 0.4, z - 0.6, z + 0.6, [scorched, slate, bone, scorched, steel][n % 5], { bevel: 0 });
      if (chance(n + 400) > 0.62) b.quad(spot([face + 0.3, y - w * 0.3, z + 1.1]), spot([face + 0.3, y + w * 0.3, z + 1.1]), spot([face + 0.3, y + w * 0.3, z + 3.6]), spot([face + 0.3, y - w * 0.3, z + 3.6]), chance(n + 90) > 0.4 ? lamp : amber, 1.1);
      if (n % 3 === 0) b.quad(spot([face, y + w / 2, z]), spot([end - 2, y + w / 2, z]), spot([end - 4, y + w / 2, z + 5]), spot([face, y + w / 2, z + 5]), slate);
    }
  }
  // Splinters of the old skin curl out from under the ring.
  for (let i = 0; i < 34; i++) {
    const a = ((i + 0.6 * chance(i)) * tau) / 34,
      long = 6 + 16 * chance(i + 50),
      bend = 88 + (chance(i + 120) - 0.45) * 12,
      p = (q: number, r0: number, t: number) => spot([q, r0 * Math.cos(a + t), r0 * Math.sin(a + t)]);
    b.quad(p(s + 41, 90, -0.07), p(s + 41, 90, 0.07), p(s + 44 + long, bend, 0.015), p(s + 44 + long * 0.8, bend, -0.03), i % 4 ? scorched : bone);
  }
  // Fourteen saddles from seven ships, each with its bolts and a gusset.
  for (let i = 0; i < 14; i++)
    turnTo(b, ((i + 0.3) * tau) / 14, (b) => {
      const tint = [bone, slate, gunmetal, pale, bone, bronze, slate][(i * 3) % 7],
        top = 102 + (i % 3) * 2.4,
        half = 10 + (i % 4),
        [s0, s1] = [s - 16 - (i % 3) * 3, s + 40 + (i % 2) * 5];
      const h = (z: number) => (z - 84) / 2;
      casing(b, [[s0, 0, 84 + h(top - 6), half - 2, h(top - 6), 2], [s0 + 6, 0, 84 + h(top), half, h(top), 3], [s1 - 5, 0, 84 + h(top), half, h(top), 3], [s1, 0, 84 + h(top - 5), half - 2, h(top - 5), 2]], (f) => (f === 4 ? tint : f === 3 || f === 5 ? steel : slate));
      for (const q of [s0 + 10, s1 - 10]) for (const y of [-1, 1]) strut(b, [q, y * half * 0.5, top - 1], [q, y * half * 0.5, top + 2], 1.8, frame, 6);
      casing(b, [[s - 2, 0, top + 0.6, half * 0.5, 1.4, 0.6], [s + 26, 0, top + 0.6, half * 0.5, 1.4, 0.6]], i % 2 ? slate : bone);
      if (i % 3 === 0) fitting(b, cylinder(top + 1.6), s + 12, up, m, 'hatch');
      if (i % 3 === 1) mark(b, cylinder(top), s + 32, up, 3, 3, i % 2 ? amber : lamp, 1.6, 0.5);
    });
  // Torn chords of the old spine, and cut cables that hang from them.
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6 + 0.2,
      [y, z] = [50 * Math.cos(a), 50 * Math.sin(a)],
      long = [44, 20, 62, 30, 16, 50][i];
    strut(b, [face, y, z], [face + 10 + long, y * 1.04, z * 1.04], 3.6, i % 2 ? scorched : bone, 7, 3);
    strut(b, [face, y, z], [face + 20 + long * 0.4, y * 0.7, z * 0.7 + 9], 1.8, slate, 5, 0.6);
    tube(b, [[face, y * 1.2, z * 1.2], [face + 14, y * 1.2, z * 1.2 - 3], [face + 22 + long * 0.2, y * 1.16, z * 1.2 - 14 - long * 0.15]], 0.9, i % 2 ? rust : frame, { n: 4 });
  }
}

// The girders that push. They run from the ring to the shoulder of an engine,
// and no two are the same length or came from the same yard.
function thrust(b: HullBuilder, side: number, shoulder: number, r: number) {
  const tints = side > 0 ? [bone, bronze, slate] : [gunmetal, bone, edge];
  [0.95, 0, -0.9].forEach((a, i) => {
    const from: P3 = [598, side * (74 + (i === 1 ? 8 : 0)), Math.sin(a) * 62],
      to: P3 = [shoulder + i * 7, side * axis.y + side * r * 0.72 * Math.cos(a + 0.5 * (i - 1)), axis.z + r * 0.72 * Math.sin(a)];
    strut(b, from, to, 5.4 - i * 0.6, tints[i], 8);
    const at = (t: number): P3 => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t];
    strut(b, at(0.36), at(0.52), 7.4 - i * 0.6, i === 1 ? steel : frame, 8);
    strut(b, at(0.94), at(1.06), 8.4, slate, 8);
  });
}

// Port: the largest Thuranin drive they could find, pale and round.
function portDrive(b: HullBuilder) {
  const { y, z } = axis,
    r = 60;
  const nose = turnedFace([[634, 9], [640, 24], [654, 40], [676, 51], [712, 55]], y, z),
    outer = over(nose, 3);
  spun(b, [[640, 0], [635, 6, frame], [634, 10], [641, 22, under], [654, 37], [676, 48], [712, 53]], slate, { n: 28, y, z });
  const patch: Record<number, number> = { 1: scorched, 4: fresh, 6: bronze, 11: scorched, 13: fresh, 15: gunmetal };
  for (const [row, s0, s1] of [[0, 644, 670], [1, 674, 704]] as const)
    for (let i = 0; i < 9; i++) {
      const a = ((i + row * 0.5) * tau) / 9;
      panel(b, nose, s0, s1, a + 0.03, a + tau / 9 - 0.03, patch[row * 9 + i] ?? (i % 3 ? pale : bone), { lift: 3, tilt: 1, ns: 2, na: 3, bevel: 1.2 });
      const kind = ([undefined, 'hatch', 'lamps', undefined, 'studs', 'vent'] as (Fitting | undefined)[])[(i * 5 + row * 2) % 6];
      if (kind && row) fitting(b, outer, 689, a + tau / 18, m, kind);
    }
  warDrive(b, 700, 1000, y, z, r, { n: 32, petals: 10, rings: 5, m, repaint: (i, paint) => ({ 2: scorched, 5: fresh, 8: gunmetal, 12: fresh, 16: scorched, 17: bronze, 23: scorched, 27: slate })[i] ?? paint });
  const belt = cylinder(r * 0.96, y, z);
  (['cover', 'lamps', 'hatch', 'rungs', 'vent', 'studs', 'hatch'] as Fitting[]).forEach((kind, i) => fitting(b, belt, 716 + (i % 3) * 3, 0.32 + i * 0.63, m, kind));
  // A strap of silver tape round the shoulder, which is what Skippy says it
  // is. It ends in a buckle, and the tail of it flaps loose.
  spun(b, [[738, 58], [738, 63.6], [739, 64.6], [759, 64.6], [760, 63.6], [760, 58]], tape, { n: 32, y, z });
  spun(b, [[746, 64.6], [747, 66], [751, 66], [752, 64.6]], fresh, { n: 32, y, z });
  const tail = (s: number, a: number, h: number) => spot([s, y + h * Math.cos(a), z + h * Math.sin(a)]);
  b.patch([0, 1, 2, 3].map((i) => [tail(740 + i * 3, 1.9 + i * 0.1, 65.4 + i * i * 0.9), tail(757 + i * 3, 1.9 + i * 0.1, 65.4 + i * i * 0.9)]), tape);
  seat(b, (b) => casing(b, [[735, 0, 66, 5, 3, 1], [763, 0, 66, 5, 3, 1]], steel), { y, z, roll: 1.9 - up });
  // Two saddles tie it to the keel, over whatever was there before.
  for (const [s0, s1, z0, tint] of [[664, 722, 20, slate], [776, 816, 24, gunmetal], [664, 716, -26, bone], [770, 820, -30, slate]] as const) {
    casing(b, [[s0, 38, z0, 14, 8, 3], [s0 + 6, 38, z0, 16, 10, 4], [s1 - 6, 38, z0, 16, 10, 4], [s1, 38, z0, 14, 8, 3]], (f) => (f === 4 ? tint : steel), frame);
    for (const q of [s0 + 12, s1 - 12]) strut(b, [q, 32, z0 + 9], [q, 32, z0 + 12.4], 2.2, frame, 6);
  }
  thrust(b, 1, 660, 46);
  seat(b, (b) => sentry(b, 790, 61, 5.4), { y, z, roll: 0.5 });
}

// Starboard: a slab of a Maxolhx drive, six sides and three small bells.
function starboardDrive(b: HullBuilder) {
  const [y, z] = [-axis.y, axis.z],
    flat = 40;
  const six = (s: number, r: number) => Array.from({ length: 6 }, (_, i) => spot([s, y + (r / Math.cos(tau / 12)) * Math.cos((i * tau) / 6), z + (r / Math.cos(tau / 12)) * Math.sin((i * tau) / 6)]));
  const body: [number, number, number][] = [[652, 0, night], [650, 13, night], [660, 22, gunmetal], [692, flat - 2, night], [930, flat - 2, night], [944, flat - 8, edge], [946, 0, night]];
  body.slice(1).forEach(([s1, r1, paint], j) => {
    const [p, q] = [six(body[j][0], body[j][1]), six(s1, r1)];
    for (let i = 0; i < 6; i++) b.quad(p[i], p[(i + 1) % 6], q[(i + 1) % 6], q[i], paint);
  });
  // Shells on every side in steps, a cold slit under the lip of each. The one
  // that is missing shows what the others hide.
  const shells: [number, number, number, number][] = [[670, 732, 5, 15], [738, 806, 9, 19], [812, 874, 6, 20], [880, 936, 10, 18]];
  for (let i = 0; i < 6; i++)
    seat(
      b,
      (b) => {
        for (const [j, [s0, s1, h, w]] of shells.entries()) {
          const top = flat + h,
            low = (z0: number, z1: number) => [(z0 + z1) / 2, (z1 - z0) / 2];
          if (i === 4 && j === 2) {
            machinery(b, s0 + 3, s1 - 3, flat - 3, 9, 15, m * 1.6, 3);
            continue;
          }
          const paint = (i + j) % 4 === 3 ? night : gunmetal,
            [z0, hz] = low(flat - 6, top - 4),
            [z1, hy] = low(flat - 6, top),
            nose = j ? hz : hz - 2;
          casing(b, [[s0, 0, z0, w - 3, nose, 1.5], [s0 + 7, 0, z1, w, hy, 4], [s1 - 12, 0, z1, w, hy, 4], [s1, 0, z0, w - 4, hz, 2]], (f) => (f === 4 ? paint : f === 3 || f === 5 ? edge : night), night);
          // An inner plate, the slit, and the small things a crew needs.
          casing(b, [[s0 + 14, 0, top, w * 0.52, 0.9, 0.5], [s1 - 22, 0, top, w * 0.52, 0.9, 0.5]], (i + j) % 3 ? night : gunmetal);
          b.quad(spot([s1 - 16, -w * 0.62, top + 0.2]), spot([s1 - 13.6, -w * 0.62, top + 0.2]), spot([s1 - 13.6, w * 0.62, top + 0.2]), spot([s1 - 16, w * 0.62, top + 0.2]), slit, j % 2 ? 1.5 : 0.7);
          for (const q of [-1, 1]) b.quad(spot([s0 + 10, q * w * 0.72, top + 0.2]), spot([s1 - 24, q * w * 0.72, top + 0.2]), spot([s1 - 24, q * (w * 0.72 + 0.8), top + 0.2]), spot([s0 + 10, q * (w * 0.72 + 0.8), top + 0.2]), edge);
          const kind = (['hatch', 'studs', 'cover', 'vent', 'lamps', 'jets'] as Fitting[])[(i * 2 + j * 5) % 6];
          fitting(b, cylinder(top + 1), (s0 + s1) / 2 - 4, up, m, kind);
        }
        // Coolant runs in the notch between two sides.
        if (i % 2) strut(b, [684, 23.5, flat - 3], [928, 23.5, flat - 3], 2, i === 3 ? sage : edge, 5);
      },
      { y, z, roll: ((i + 0.5) * tau) / 6 },
    );
  // Cold fins on the outer side, cut short by the shears that freed them.
  for (const [h, long] of [[24, 100], [2, 128], [-20, 84]]) {
    const ribs: Rib[] = [
      { lead: spot([800, -144, z + h]), trail: spot([800 + long, -144, z + h]), thick: 2 },
      { lead: spot([822, -161, z + h]), trail: spot([788 + long, -161, z + h]), thick: 1.2 },
    ];
    blade(b, ribs, [0, 0, 1], gunmetal, edge, 0.08);
    const on = foil(ribs, [0, 0, 1]);
    for (const f of [1, -1]) for (let j = 0; j < 4; j++) tile(b, on, [0.3, 0.86], [0.2 + j * 0.19, 0.23 + j * 0.19], f, 0.6, slit, { glow: j % 2 ? 0.5 : 1.2 });
  }
  // The stern plate and its three bells, each with a collar of its own.
  for (let i = 0; i < 3; i++) {
    const a = up + (i * tau) / 3,
      [c, d] = [y + 23 * Math.cos(a), z + 23 * Math.sin(a)];
    spun(b, [[930, 17], [946, 17, edge], [949, 20.6], [955, 20.6, night], [957, 17], [960, 14]], gunmetal, { n: 18, y: c, z: d });
    bell(b, 990, c, d, 18, 34, steel, amber, hot, { n: 18 });
    for (let j = 0; j < 6; j++) {
      const t = ((j + 0.5) * tau) / 6;
      strut(b, [953, c + 19 * Math.cos(t), d + 19 * Math.sin(t)], [978, c + 17.4 * Math.cos(t), d + 17.4 * Math.sin(t)], 1.1, edge, 4);
    }
  }
  spun(b, [[944, 9], [962, 6], [966, 0]], night, { n: 6, y, z });
  for (const [s0, z0, tint] of [[704, 26, slate], [704, -14, bone], [850, 24, gunmetal], [850, -14, sage]] as const) {
    casing(b, [[s0, -44, z0, 20, 6, 2], [s0 + 6, -44, z0, 24, 9, 3], [s0 + 42, -44, z0, 24, 9, 3], [s0 + 48, -44, z0, 20, 6, 2]], (f) => (f === 4 ? tint : steel), frame);
    for (const q of [s0 + 12, s0 + 36]) strut(b, [q, -38, z0 + 8], [q, -38, z0 + 11.4], 2.2, frame, 6);
  }
  thrust(b, -1, 668, 30);
  seat(b, (b) => sentry(b, 770, flat + 10, 5.4, gunmetal), { y, z, roll: tau / 12 - up + tau / 6 });
}

// The first reactor: a ball of glazed Esselgin clay in a cage. The tiles have
// shrunk with age, and the light gets out between them.
function clayReactor(b: HullBuilder, s: number, y: number, z: number, r: number) {
  const girth = (h: number) => Array.from({ length: 13 }, (_, i) => [s - r + (i * r) / 6, Math.sqrt(Math.max(0.01, r * r - (r - (i * r) / 6) ** 2)) + h]);
  spun(b, girth(-1.2).map(([q, h]) => [q, Math.max(0, h)]), amber, { n: 24, y, z, glow: 1.15 });
  const skin = turnedFace(girth(0), y, z);
  const rows = [-0.86, -0.56, -0.2, 0.2, 0.56, 0.86];
  rows.slice(1).forEach((to, row) => {
    const n = [7, 10, 12, 10, 7][row];
    for (let i = 0; i < n; i++) {
      const no = row * 13 + i,
        a = ((i + chance(row) * 0.8) * tau) / n;
      // Some tiles fell out. Two of the holes have steel over them.
      if (no % 17 === 5) continue;
      const mended = no % 23 === 7,
        crack = 0.022 + 0.035 * chance(no);
      panel(b, skin, s + rows[row] * r + 0.8, s + to * r - 0.8 - 1.4 * chance(no + 9), a + crack, a + tau / n - 0.022, mended ? steel : [clay, clay, 0xa4552f, clay, 0xc27848][no % 5], { lift: mended ? 2.6 : 1.4, ns: 2, na: 3, bevel: 0.8, rim: mended ? frame : 0x7a3a20 });
    }
  });
  for (const d of [-1, 1]) spun(b, [[s + d * r * 0.85, r * 0.54], [s + d * r * 0.96, r * 0.5], [s + d * r * 1.03, r * 0.34, steel], [s + d * r * 1.03, 0]], glaze, { n: 16, y, z });
  // The cage: three hoops across, two along, all from the scrap heap.
  for (const q of [-25, 0, 25]) hoop(b, s + q, y, z, Math.sqrt((r + 3) ** 2 - q * q), q ? 1.8 : 2.8, q ? steel : glaze, { steps: 22, n: 4 });
  for (const q of [-1, 1]) hoop(b, s, y + q * 15, z, r + 1, 1.8, gunmetal, { axis: 'y', steps: 22, n: 4 });
  mast(b, s - 4, [[z + r - 3, 17], [z + r + 4, 17], [z + r + 7, 13], [z + r + 7, 9], [z + r + 5, 8]].map(([h, q]) => [h, q]), glaze);
  mast(b, s - 4, [[z + r + 5.4, 8], [z + r + 5.4, 0]], amber, 1.5);
}

// The new shield generator is Maxolhx: a black stone with cold rings on it,
// on a foot that was made for something else.
function shieldGenerator(b: HullBuilder, s: number, y: number) {
  const cut = (h: number, w: number, l: number): Vec3[] => ([[-l, -w * 0.5], [-l * 0.4, -w], [l * 0.7, -w], [l, -w * 0.4], [l, w * 0.4], [l * 0.7, w], [-l * 0.4, w], [-l, w * 0.5]] as P2[]).map(([q, v]) => spot([s + q, y + v, h]));
  terraceOf(b, [cut(30, 25, 31), cut(38, 25, 31), cut(40, 22, 28)], bone);
  b.loft([cut(39, 20, 26), cut(76, 17, 24), cut(92, 12, 17), cut(98, 8, 12)], gunmetal, night);
  for (const v of [-1, 1]) {
    b.quad(spot([s - 9, y + v * 20.4, 46]), spot([s + 15, y + v * 20.4, 46]), spot([s + 14, y + v * 18.6, 68]), spot([s - 8, y + v * 18.6, 68]), night);
    for (const h of [50, 57, 64]) b.quad(spot([s - 7, y + v * (22.9 - h * 0.05), h]), spot([s + 13, y + v * (22.9 - h * 0.05), h]), spot([s + 13, y + v * (22.9 - h * 0.05), h + 1.6]), spot([s - 7, y + v * (22.9 - h * 0.05), h + 1.6]), slit, 1.4);
    tube(b, [[s + 10, y + v * 14, 80], [s + 26, y + v * 20, 74], [s + 34, y + v * 22, 50], [s + 34, y + v * 18, 30]], 2, v > 0 ? sage : rust, { n: 5 });
  }
  // Three rings that stand on edge, the middle one alight.
  spun(b, [[s - 6, 10], [s - 6, 16], [s - 4, 17], [s + 4, 17], [s + 6, 16], [s + 6, 10]], edge, { n: 24, y, z: 113 });
  spun(b, [[s - 5, 9.8], [s + 5, 9.8]], slit, { n: 24, y, z: 113, glow: 1.5 });
  for (const q of [-11, 11]) spun(b, [[s + q - 1.6, 8], [s + q - 1.6, 12], [s + q + 1.6, 12], [s + q + 1.6, 8]], night, { n: 18, y, z: 110 });
}
const terraceOf = (b: HullBuilder, loops: Vec3[][], paint: number) => b.loft(loops, slate, paint);

// Between the drives: a keel of girders, two old reactors, tanks and pipes.
function middle(b: HullBuilder) {
  // The girder box is Thuranin at the front and something else behind.
  const box = (s0: number, s1: number, y: number, z: number, w: number, h: number, bays: number, r: number, paint: number, brace: number) => {
    const c = (i: number): P2 => [y + ((i === 0 || i === 3 ? -1 : 1) * w) / 2, z + ((i < 2 ? -1 : 1) * h) / 2],
      step = (s1 - s0) / bays;
    for (let i = 0; i < 4; i++) {
      strut(b, [s0, ...c(i)], [s1, ...c(i)], r, paint, 6);
      for (let j = 0; j <= bays; j++) {
        strut(b, [s0 + j * step, ...c(i)], [s0 + j * step, ...c((i + 1) % 4)], r * 0.6, brace, 4);
        if (j < bays) strut(b, [s0 + j * step, ...c((i + j) % 2 ? i : (i + 1) % 4)], [s0 + (j + 1) * step, ...c((i + j) % 2 ? (i + 1) % 4 : i)], r * 0.5, brace, 4);
      }
    }
  };
  box(599, 790, 4, 0, 62, 62, 6, 4, bone, slate);
  box(772, 930, -6, 6, 52, 48, 5, 4.6, gunmetal, edge);
  // The shaft of the plant runs through the box, with boxes of its own.
  spun(b, [[598, 24], [660, 24], [664, 20], [760, 20], [764, 26, slate], [796, 26], [800, 18, night], [926, 18], [932, 30, steel], [946, 30], [948, 22, pit], [940, 18]], under, { n: 20 });
  spun(b, [[941, 18], [940, 0]], red, { n: 20, glow: 0.9 });
  garland(b, cylinder(26), 780, 18, 10, 4, lamp, { skip: 3, h: 0.4 });
  for (const a of [up, 0.4, Math.PI - 0.4, -up, -0.6, Math.PI + 0.6]) turnTo(b, a, (b) => machinery(b, 668, 758, 18, 9, 7, m * 1.8, Math.round(a * 3) + 6));
  for (const a of [0.7, 2.3, -0.9, -2.3]) turnTo(b, a, (b) => machinery(b, 804, 922, 16, 7, 6, m * 2, Math.round(a * 5) + 13));
  // A walkway along the top of the box, with a rail and lamps.
  for (const [s0, s1] of [[606, 664], [764, 826]]) {
    block(b, s0, s1, 27, 7, 33.4, 34.6, steel, { bevel: 0 });
    for (const h of [37, 39.4]) strut(b, [s0, 30.4, h], [s1, 30.4, h], 0.36, fresh, 4);
    for (let s = s0; s <= s1; s += (s1 - s0) / 6) strut(b, [s, 30.4, 34], [s, 30.4, 39.6], 0.4, fresh, 4);
    for (let s = s0 + 6; s < s1; s += 13) b.quad(spot([s, 25, 34.8]), spot([s + 1.6, 25, 34.8]), spot([s + 1.6, 28, 34.8]), spot([s, 28, 34.8]), lamp, 1.6);
  }

  const [rs, ry, rz] = [712, -14, 74];
  clayReactor(b, rs, ry, rz, 39);
  for (const [s, y] of [[680, -40], [744, -40], [680, 12], [744, 12]]) strut(b, [s, y, 26], [s, ry + (y - ry) * 1.05, 64], 4, y < 0 ? gunmetal : bone, 6);
  // The second is a Thuranin bottle older than anyone aboard can say. It
  // wears patches, and hangs from the keel on whatever would hold it.
  const [oy, oz] = [22, -72];
  bottle(b, 640, 806, oy, oz, 27, scorched, { n: 22, bands: 5, band: rust });
  for (const [i, s] of [664, 690, 716, 742, 768].entries())
    for (const a of [-up - 0.95, -up - 0.1, -up + 0.75]) {
      if ((i * 3 + Math.round(a * 4)) % 4 === 0) continue;
      panel(b, cylinder(27, oy, oz), s, s + 20, a, a + 0.76, i === 2 ? fresh : i % 2 ? slate : bone, { lift: 2, ns: 1, na: 3, bevel: 0.8 });
    }
  fitting(b, cylinder(29.2, oy, oz), 700, -up, m, 'hatch');
  fitting(b, cylinder(29.2, oy, oz), 752, -up + 0.3, m, 'vent');
  for (const s of [660, 780]) {
    strut(b, [s, -10, -28], [s, 4, -58], 4, slate, 6);
    strut(b, [s, 34, -28], [s, 42, -58], 4, bronze, 6);
    casing(b, [[s - 5, oy, oz + 25, 22, 4, 1.5], [s + 5, oy, oz + 25, 22, 4, 1.5]], steel);
  }
  spun(b, [[800, 17], [816, 17], [816, 12], [810, 11]], frame, { n: 18, y: oy, z: oz });
  spun(b, [[811, 11], [811.6, 0]], red, { n: 16, y: oy, z: oz, glow: 1.3 });

  // Tanks from three yards, lashed on where there was room.
  const tanks: [number, number, number, number, number, number, number, number, number][] = [
    [808, 918, 34, 50, 17, sage, 16, 3, frame],
    [820, 904, 2, 58, 14, tan, 14, 2, bronze],
    [690, 790, -52, -50, 19, bone, 16, 3, frame],
    [822, 922, -34, -46, 21, gunmetal, 6, 2, edge],
    [836, 916, 18, -44, 13, rust, 14, 2, steel],
  ];
  tanks.forEach(([s0, s1, y, z, r, tint, n, bands, band], i) => {
    bottle(b, s0, s1, y, z, r, tint, { n, bands, band });
    fitting(b, cylinder(r + 0.4, y, z), s0 + (s1 - s0) * 0.62, z > 0 ? up - 0.3 : -up + 0.4, m, i % 2 ? 'studs' : 'cover');
    // A valve on the end, and the ring it was once lifted by.
    spun(b, [[s1 - 1, r * 0.36], [s1 + 4, r * 0.36], [s1 + 4, r * 0.2], [s1 + 8, r * 0.2], [s1 + 8, 0]], band, { n: 8, y, z });
  });
  for (const [s, y0, z0, y1, z1] of [[836, 34, 50, 10, 24], [892, 34, 50, 10, 24], [720, -52, -50, -20, -26], [764, -52, -50, -20, -26], [850, -34, -46, -20, -16], [896, 18, -44, 10, -16]]) strut(b, [s, y0, z0], [s, y1, z1], 4, slate, 5);
  shieldGenerator(b, 640, 44);

  // A Bosphuraq tail: four bronze feathers in a stack, each with its quill and
  // its vanes.
  const root = spot([858, -8, 66]);
  for (let i = 0; i < 4; i++) {
    const rise = (22 + i * 23) * U,
      long = (92 - i * 13) * U,
      y = root[1] - i * 0.9;
    const ribs: Rib[] = [
      { lead: [root[0] + 12 - i * 4, y, root[2] + i * 2.4], trail: [root[0] + 12 - i * 4 - long, y, root[2] + i * 2.4], thick: 4 },
      { lead: [root[0] - 6 - i * 7, y - 1.4, root[2] + rise], trail: [root[0] - 10 - i * 7 - long * 0.62, y - 1.4, root[2] + rise + 3], thick: 1.6 },
    ];
    blade(b, ribs, [0, 1, 0], i % 2 ? tan : bronze, i % 2 ? bronze : amber, 0.09);
    const on = foil(ribs, [0, 1, 0]);
    for (const f of [1, -1]) {
      for (let j = 0; j < 4; j++) tile(b, on, [0.44 + j * 0.13, 0.54 + j * 0.13], [0.2 + j * 0.03, 0.9], f, 0.7, (i + j) % 2 ? bronze : tan, { rim: 0x6b4a24 });
      tile(b, on, [0.05, 0.97], [0.1, 0.15], f, 0.9, 0x6b4a24);
    }
  }
  casing(b, [[822, -8, 54, 8, 8, 3], [834, -8, 57, 14, 12, 5], [910, -8, 57, 14, 12, 5], [930, -8, 53, 8, 7, 3]], (f) => (f === 4 ? tan : bronze));
  for (const s of [842, 862, 882, 902]) both((side) => strut(b, [s, -8 + side * 14, 56], [s, -8 + side * 16, 56], 2, frame, 6));

  // Pipes of every colour find their own way.
  const runs: [P3[], number, number][] = [
    [[[600, 70, 52], [640, 74, 66], [690, 60, 66], [740, 46, 44], [800, 40, 30]], 5, rust],
    [[[600, -66, 50], [640, -64, 60], [690, -58, 60], [740, -46, 46]], 5, sage],
    [[[600, -70, -36], [650, -62, -48], [700, -76, -62], [780, -60, -66], [850, -56, -40]], 4.4, bone],
    [[[604, 40, -72], [630, 60, -78], [680, 66, -72], [760, 60, -66], [820, 50, -40]], 4, glaze],
    [[[702, 8, 92], [740, 34, 94], [780, 40, 70], [810, 38, 56]], 4, clay],
    [[[604, -20, 84], [640, -30, 92], [682, -22, 88]], 4.6, tape],
    [[[800, -30, -60], [850, -8, -70], [900, 6, -58], [932, 4, -30]], 3.6, sage],
    [[[606, 84, -46], [650, 56, -52], [700, 44, -46]], 3.4, steel],
    [[[746, -14, 80], [770, -16, 64], [790, -30, 40], [812, -46, 26], [840, -56, 20]], 3.2, tape],
  ];
  for (const [path, r, tint] of runs) {
    const line = curve(path, 4);
    tube(b, line, r, tint, { n: 6 });
    // Couplings where two lengths were joined, all of one kind for once.
    for (const i of [4, 8]) if (line[i]) spun(b, [[line[i][0] - 5, r], [line[i][0] - 4, r * 1.5], [line[i][0] + 4, r * 1.5], [line[i][0] + 5, r]], steel, { n: 8, y: line[i][1], z: line[i][2] });
  }

  // Two masers that look back, on mounts from two different ships, and what
  // point defence was left.
  for (const [i, [y, z]] of [[52, 72], [-62, -74]].entries()) {
    casing(b, [[904, y, z, 7, 7, 3], [910, y, z, 11, 10, 4], [932, y, z, 11, 10, 4], [940, y, z, 6, 6, 2]], i ? gunmetal : pale, slate);
    spun(b, [[936, 5.4], [950, 5.4], [951, 7.4], [958, 7.4], [959, 4.8], [978, 4.4], [978.6, 3, pit], [974, 0]], steel, { n: 10, y, z });
    for (const s of [963, 969]) spun(b, [[s, 4.6], [s + 0.6, 6], [s + 3, 6], [s + 3.6, 4.6]], i ? edge : bone, { n: 8, y, z });
    spun(b, [[978, 2.8], [977.6, 0]], hot, { n: 10, y, z, glow: 2 });
    for (const w of [-1, 1]) strut(b, [922 + w * 6, y, z], [908 + w * 4, y * 0.4 + w * 5, z * 0.4], 3.6, slate, 6);
  }
  for (const [a, paint] of [[0.75, pale], [2.3, gunmetal], [-2.2, bone]]) turnTo(b, a, (b) => sentry(b, 584, 106, 6, paint));
}

function geometry() {
  const b = new HullBuilder();
  const muzzles = head(b, { k, repaint: (row, i, paint) => scars[`${row}-${i}`] ?? paint });
  drums(b, { k, repaint: (drum, i, paint) => rims[`${drum}-${i}`] ?? paint });
  // Patches on the old head, riveted over the holes and never painted.
  const scalp = turnedFace([[100, 104], [126, 110.4], [180, 116], [228, 113], [270, 102]]);
  for (const [s0, s1, a0, a1, tint] of [[118, 150, 0.95, 1.2, gunmetal], [140, 172, 2.05, 2.36, bronze], [132, 158, -0.86, -0.62, bone], [150, 176, -2.5, -2.2, steel]]) {
    panel(b, scalp, s0, s1, a0, a1, tint, { lift: 6, ns: 2, na: 2, bevel: 1, rim: frame });
    for (let i = 0; i < 5; i++) for (const q of [s0 + 3, s1 - 3]) mark(b, scalp, q, a0 + (a1 - a0) * (0.1 + i * 0.2), 1.6, 1.6, frame, 0, 6.6);
  }
  // A splint of Maxolhx girders runs along the back over the neck.
  both((side) => {
    casing(b, [[300, side * 14, 107, 3.4, 3.4, 1], [584, side * 14, 116, 3.4, 3.4, 1]], side > 0 ? gunmetal : bone, frame);
    for (const s of [330, 440, 552]) {
      casing(b, [[s - 3, side * 14, 100, 6, 12, 2], [s + 1, side * 14, 106, 8, 15.4, 3], [s + 17, side * 14, 106, 8, 15.4, 3], [s + 21, side * 14, 100, 6, 12, 2]], (f) => (f === 4 ? (side > 0 ? edge : pale) : side > 0 ? gunmetal : slate), frame);
      for (const q of [s + 4, s + 14]) strut(b, [q, side * 14, 120], [q, side * 14, 124], 2.2, frame, 6);
    }
  });
  for (const s of [385, 412, 496, 524]) strut(b, [s, -14, 108.6 + (s - 300) * 0.032], [s + 14, 14, 109 + (s - 300) * 0.032], 1.8, steel, 5);
  wound(b);
  portDrive(b);
  starboardDrive(b);
  middle(b);
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 1.1, plates: [5.5, 2.8], gloss: 0.8, sheen: 0x5f8f98 },
  glow: red,
  // Her two hangars are in the widest drum, ahead of the cut, so she kept them.
  bays: hangarBays(metres),
  docked: { 'hangar-port': 'dragon', 'hangar-starboard': 'thuranin-falcon' },
  // One great bell to port and three small ones to starboard.
  drives: [
    [axis.y * U, axis.z * U, 90 * U, -200, true],
    ...[0, 1, 2].map((i): Halo => {
      const a = up + (i * tau) / 3;
      return [(23 * Math.cos(a) - axis.y) * U, (axis.z + 23 * Math.sin(a)) * U, 34 * U, -197.5, true];
    }),
  ],
  close: [
    { label: 'Reactors', pose: [-90, 0, 14, 2.5, 0.95, 220] },
    { label: 'The cut', pose: [-42, 0, -10, -0.62, 2.1, 190] },
  ],
  guns: { name: 'Forward masers', bolt: 'pulse', color: 0xff5a3c },
};
