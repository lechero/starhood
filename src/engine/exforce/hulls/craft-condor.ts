import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { HullBuilder, U, blade, both, curve, finish, spot, tube, type P2, type P3, type Rib } from '../parts';
import { bead, block, bottle, cylinder, garland, leg, mark, number, paints, panel, roundDoor, snout, spun, strut } from '../kit-thuranin';
import { casing, fitting, foil, fuselage, intake, over, rounded, sentry, tile, topHatch, warDrive, type Fitting } from '../kit-thuranin-war';

// The Condor, the large dropship of the Thuranin: the sealed nose of their
// ships on a long round body, wide wings that fold up for the hangar, and two
// engines at the back. The windscreen is human work, cut in with a torch.
const { pale, bone, slate, steel, frame, under, pit, sage, rust, red, lamp, cold } = paints;
const primer = 0xc08a45,
  raw = 0x9aa0a0,
  soot = 0x55544f,
  glass = 0x16283a;
const tau = 2 * Math.PI,
  up = Math.PI / 2;
// She is 56 m long. A man is 32 units tall, and a hatch 30 wide.
const m = 1000 / 56;

// Station, half beam, height above and below the widest line, its height, and
// how square the section is.
const body = [
  [0, 17, 17, 17, -2, 2],
  [8, 28, 28, 27, -2, 2],
  [36, 44, 45, 42, -1, 2],
  [84, 57, 59, 53, 0, 2],
  [150, 65, 67, 58, 0, 2.05],
  [230, 67, 69, 59, 0, 2.35],
  [660, 67, 69, 59, 0, 2.35],
  [760, 62, 65, 51, 3, 2.25],
  [850, 48, 55, 36, 9, 2.1],
  [905, 36, 44, 25, 13, 2],
  [930, 26, 34, 16, 14, 2],
];
const skin = rounded(body),
  hull = over(skin, 2.4);
const hinge = { y: 178, z: 40 };
const ground = -122;

// One wing. The outer panel turns about its hinge by the fold.
function wing(b: HullBuilder, side: number, fold: number) {
  const rib = (y: number, z: number, s0: number, s1: number, thick: number, turn = 0): Rib => {
    const dy = y - hinge.y,
      dz = z - hinge.z,
      q = hinge.y + dy * Math.cos(turn) - dz * Math.sin(turn),
      h = hinge.z + dy * Math.sin(turn) + dz * Math.cos(turn);
    return { lead: spot([s0, side * q, h]), trail: spot([s1, side * q, h]), thick: thick * U };
  };
  const inner = [rib(40, 38, 380, 668, 34), rib(86, 40, 404, 664, 27), rib(172, 40, 451, 658, 20)];
  blade(b, inner, [0, 0, 1], slate, steel, 0.1);
  const near = foil(inner, [0, 0, 1]);
  // Skin plates, a slat along the front edge and a flap along the back one.
  for (const f of [1, -1]) {
    const tones = f > 0 ? [pale, bone, pale, bone] : [bone, slate, slate, bone];
    ([[1.02, 1.5, 0.13, 0.44], [1.02, 1.5, 0.46, 0.8], [1.53, 1.97, 0.13, 0.44], [1.53, 1.97, 0.46, 0.8]] as const).forEach(([u0, u1, c0, c1], i) => tile(b, near, [u0, u1], [c0, c1], f, 1.4, tones[i], { rim: frame }));
    tile(b, near, [1.05, 1.95], [0.84, 0.97], f, 0.9, f > 0 ? slate : steel);
  }
  // The hinge is a row of knuckles, each on its own ram.
  for (let i = 0; i < 5; i++) {
    const s = 462 + i * 38;
    strut(b, [s, side * hinge.y, hinge.z], [s + 32, side * hinge.y, hinge.z], i % 2 ? 12 : 10.5, i % 2 ? steel : slate, 7);
    if (i % 2) strut(b, [s + 16, side * 146, hinge.z + 13], [s + 16, side * (hinge.y - 4), hinge.z + 9], 3.4, bone, 6);
  }
  for (const s of [459, 649]) bead(b, s, side * hinge.y, hinge.z, 10, steel);

  const out: Vec3 = [0, -side * Math.sin(fold), Math.cos(fold)];
  const outer = [rib(184, 40, 458, 656, 19, fold), rib(290, 42, 518, 650, 13, fold), rib(388, 44, 578, 646, 7, fold), rib(400, 46, 600, 640, 3, fold)];
  blade(b, outer, out, slate, steel, 0.1);
  const far = foil(outer, out);
  for (const f of [1, -1]) {
    const tones = f > 0 ? [pale, bone, pale, pale, sage, bone] : [bone, slate, bone, slate, bone, slate];
    ([[0.05, 0.62, 0.13, 0.44], [0.05, 0.62, 0.46, 0.78], [0.65, 1.2, 0.13, 0.44], [0.65, 1.2, 0.46, 0.78], [1.23, 1.92, 0.14, 0.46], [1.23, 1.92, 0.48, 0.76]] as const).forEach(([u0, u1, c0, c1], i) => tile(b, far, u0 < 1 && u1 > 1 ? [u0, 0.99] : [u0, u1], [c0, c1], f, 1.2, tones[i], { rim: frame }));
    for (const [u0, u1] of [[0.06, 0.5], [0.53, 0.97], [1.02, 1.9]] as P2[]) tile(b, far, [u0, u1], [0.82, 0.97], f, 0.8, u0 > 1 ? slate : steel);
    // The stealth field leaves from these studs along the front edge.
    for (const u of [0.2, 0.55, 0.9, 1.3, 1.7]) tile(b, far, [u, u + 0.03], [0.14, 0.19], f, 1.5, cold, { glow: 0.9 });
  }
  // The rams of the flaps lie in fairings under the wing.
  for (const u of [0.3, 0.75]) {
    const [p, q] = [far(u, 0.56, -1, 1), far(u, 1.04, -1, 1)],
      [e, d] = [far(u, 0.56, -1, 6), far(u, 0.94, -1, 5)];
    for (const w of [-1, 1]) b.quad([p[0], p[1] + w * 1.4, p[2]], [q[0], q[1], q[2]], [d[0], d[1], d[2]], [e[0], e[1], e[2]], slate);
  }
  b.quad(far(2.96, 0.2, 1, 1.2), far(2.96, 0.8, 1, 1.2), far(2.96, 0.8, -1, 1.2), far(2.96, 0.2, -1, 1.2), side > 0 ? red : cold, 1.8);
}

type Look = { fold?: number; gear?: boolean; funnel?: boolean };
function build({ fold = 0, gear = false, funnel = false }: Look = {}) {
  const b = new HullBuilder();
  const muzzles: Vec3[] = [];
  fuselage(b, skin, [4, 12, 36, 84, 150, 230, 660, 760, 850, 905, 930], 16, 0.6);
  // The petal over the cockpit is missing: that is where the humans cut.
  snout(b, body, [14, 62, 134], 8, { lift: 2.6, repaint: (row, i, paint) => (row === 1 && (i === 1 || i === 2) ? undefined : paint) });

  // The windscreen in its frame of raw plate. Primer and soot show round it,
  // and every pane has a welded rim.
  panel(b, skin, 64, 143, up - 0.88, up + 0.88, primer, { lift: 2, ns: 2, na: 6, bevel: 1.4 });
  panel(b, skin, 71, 137, up - 0.76, up + 0.76, raw, { lift: 4, ns: 2, na: 6, bevel: 1.4, rim: steel });
  for (const [a0, a1] of [[-0.66, -0.25], [-0.2, 0.2], [0.25, 0.66]]) {
    panel(b, skin, 77, 114, up + a0 - 0.02, up + a1 + 0.02, steel, { lift: 5.2, ns: 1, na: 2, bevel: 1, rim: frame });
    panel(b, skin, 80, 111, up + a0 + 0.015, up + a1 - 0.015, glass, { lift: 6, ns: 1, na: 2, bevel: 0.8, rim: pit });
    mark(b, over(skin, 6), 84, up + (a0 + a1) / 2, 2, 10, 0x35566b, 0.25);
  }
  for (const a of [-0.45, 0, 0.45]) mark(b, skin, 124, up + a, 6, 7, lamp, 0.9, 4.6);
  for (let i = 0; i < 9; i++) for (const s of [74, 133]) mark(b, skin, s, up - 0.68 + i * 0.17, 2, 2, frame, 0, 4.4);
  for (const [s, a, l, w] of [[66, 0.93, 9, 5], [97, 0.97, 16, 4], [128, 0.94, 10, 6], [80, -0.95, 12, 5], [118, -0.96, 18, 5], [146, 0.4, 5, 14], [146, -0.2, 4, 18]]) mark(b, hull, s, up + a, l, w, soot, 0, 0.5);
  // A grab rail on each side, so that somebody can clean the glass.
  both((side) => tube(b, [[84, side * 47, 45], [88, side * 50, 50], [128, side * 54, 52], [132, side * 52, 46]], 1.3, raw, { n: 5 }));

  // Rows of plates down the body, open where the wings and the doors are.
  const rows: P2[] = [[138, 186], [188, 236], [238, 338], [340, 398], [400, 470], [472, 540], [542, 610], [612, 700], [702, 794], [796, 888]];
  const fits: (Fitting | undefined)[] = [undefined, 'hatch', undefined, 'vent', undefined, 'studs', 'rungs', undefined, 'jets', undefined, 'cover', undefined, 'lamps'];
  rows.forEach(([s0, s1], row) => {
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * tau) / 8,
        mid = a + tau / 16,
        high = Math.sin(mid),
        rank = Math.round((high + 1) * 2);
      if (row === 2 && (i === 3 || i === 7)) continue;
      const paint = high > 0.5 ? (row % 4 === 2 ? bone : pale) : high < -0.5 ? (row % 3 ? slate : steel) : row % 4 === 1 ? bone : pale;
      panel(b, skin, s0, s1, a + 0.022, a + tau / 8 - 0.022, paint, { lift: 2.4, ns: 1, na: row > 7 || high < 0 || i % 4 === 1 || i % 4 === 2 ? 2 : 3, bevel: high < -0.8 || row > 7 ? 0 : 1.4 });
      const kind = fits[(rank * 5 + row * 3) % fits.length];
      // The number stands alone on its plates.
      if (kind && row !== 3 && Math.abs(high) < 0.8 && (row < 3 || high < 0.5)) fitting(b, hull, s0 + (s1 - s0) * (0.36 + 0.07 * ((row + rank) % 4)), mid, m * 0.34, kind);
    }
  });
  both((side) => {
    // The round door, with cheeks of plate before and behind it.
    const a = side > 0 ? 0 : Math.PI;
    for (const [s0, s1] of [[238, 252], [325, 338]]) panel(b, skin, s0, s1, a - tau / 16 + 0.022, a + tau / 16 - 0.022, bone, { lift: 2.4, ns: 1, na: 3, bevel: 1.4 });
    roundDoor(b, 288, side, 66, 0, 26, gear && side > 0);
    mark(b, hull, 288, a + side * 0.62, 10, 2.4, lamp, 1.6, 0.8);
    // Heavy masers hang under the cheeks of the nose, on a pylon each.
    const [y, z] = [side * 52, -46];
    casing(b, [[162, side * 49, -38, 4, 7, 1], [206, side * 49, -38, 4, 7, 1]], steel);
    spun(b, [[96, 3, pit], [95, 5.6, steel], [103, 5.6], [104, 4], [150, 4.4], [152, 8.4, slate], [158, 10], [214, 10], [236, 3]], steel, { n: 8, y, z });
    spun(b, [[96, 3.2], [98, 0]], red, { n: 8, y, z, glow: 2 });
    muzzles.push(spot([94.8, y, z]));
    for (const s of [110, 122, 134]) spun(b, [[s, 4], [s + 1, 6], [s + 6, 6], [s + 7, 4]], bone, { n: 7, y, z });
    for (const s of [166, 190]) spun(b, [[s, 10], [s + 3, 11.4], [s + 6, 10]], steel, { n: 8, y, z });
    wing(b, side, fold);
    // The root of the wing is faired into the body, with the heat of the
    // plant let out through slots on top.
    casing(b, [[356, side * 58, 34, 8, 8, 4], [392, side * 66, 40, 16, 17, 8], [440, side * 70, 43, 21, 21, 10], [640, side * 70, 43, 21, 21, 10], [690, side * 64, 40, 12, 15, 7]], (f, j) => (f === 4 ? (j === 2 ? bone : pale) : f > 2 && f < 6 ? bone : slate), slate);
    for (let i = 0; i < 9; i++) block(b, 452 + i * 20, 463 + i * 20, side * 70, 24, 63, 66.4, i % 4 === 3 ? steel : pit, { bevel: 0 });
    for (const s of [404, 418]) b.quad(...([[-2, -4], [2, -4], [2, 4], [-2, 4]].map(([d, w]) => spot([s + d, side * 67.6 + w, 57 + (s + d - 392) * 0.146 + 0.5])) as [Vec3, Vec3, Vec3, Vec3]), lamp, 1.4);

    // The engines hang on stubs that are half wing and half pipe.
    intake(b, 636, 720, side * 106, 18, 47, { n: 14, petals: 8 });
    warDrive(b, 712, 1000, side * 106, 18, 46, { n: 14, petals: 8, rings: 3, ns: 1, m: 5 });
    casing(b, [[690, side * 62, 18, 14, 10, 5], [712, side * 64, 18, 20, 19, 8], [800, side * 62, 18, 20, 19, 8], [840, side * 54, 18, 12, 10, 5]], (f) => (f === 4 ? bone : slate));
    tube(b, [[676, side * 62, 48], [712, side * 62, 50], [742, side * 74, 50], [758, side * 88, 44]] as P3[], 3.2, rust, { n: 5 });
    // A canted fin on each engine, with a rudder.
    const fin: Rib[] = [
      { lead: spot([806, side * 117, 58]), trail: spot([934, side * 117, 58]), thick: 5 },
      { lead: spot([892, side * 146, 142]), trail: spot([952, side * 146, 142]), thick: 1.8 },
    ];
    blade(b, fin, [0, 1, 0], bone, steel, 0.12);
    const on = foil(fin, [0, 1, 0]);
    for (const f of [1, -1]) {
      tile(b, on, [0.12, 0.5], [0.16, 0.66], f, 0.5, f === side ? pale : slate, { rim: frame });
      tile(b, on, [0.53, 0.94], [0.16, 0.66], f, 0.5, f === side ? sage : slate, { rim: frame });
      tile(b, on, [0.1, 0.92], [0.72, 0.96], f, 0.6, steel);
    }
    casing(b, [[798, side * 115, 60, 4, 5, 2], [812, side * 116, 62, 8, 8, 3], [900, side * 116, 62, 8, 8, 3], [932, side * 116, 60, 4, 5, 2]], slate);
    number(b, over(hull, 0), 356, side > 0 ? -0.06 : Math.PI + 0.06, '39117', 13, frame, 0.3);
  });

  // The back: a hatch, a spine of pipes under hoops, a gun, and the reel for
  // the fuel hose in its fork.
  topHatch(b, 418, 69, 25);
  casing(b, [[478, 0, 66, 16, 8, 4], [496, 0, 68, 24, 12, 5], [690, 0, 68, 24, 12, 5], [706, 0, 64, 16, 10, 4]], (f) => (f === 4 ? steel : slate));
  for (const [y, tint] of [[-13, sage], [-4.4, bone], [4.4, bone], [13, rust]] as const) strut(b, [500, y, 82], [690, y, 82], y * y > 100 ? 3.8 : 2.8, tint, 6);
  for (let i = 0; i < 5; i++) casing(b, [[508 + i * 42, 0, 82, 21, 6, 3], [515 + i * 42, 0, 82, 21, 6, 3]], i % 2 ? steel : bone);
  sentry(b, 742, 64, 12);
  both((side) => {
    casing(b, [[806, side * 13, 62, 2.4, 13, 2], [856, side * 13, 57, 2.4, 13, 2]], slate);
    const wheel = (r: number, y: number) => Array.from({ length: 14 }, (_, i) => spot([832 + r * Math.cos((i * tau) / 14), side * y, 72 + r * Math.sin((i * tau) / 14)]));
    b.shell([wheel(9, 0), wheel(9, 8), wheel(15, 8), wheel(15, 8), wheel(15, 10), wheel(15, 10), wheel(4, 10.4)], (j) => (j < 1 ? frame : j < 4 ? pale : steel));
  });
  tube(b, [[846, 0, 80], [880, 0, 62], [916, 0, 44], [938, 0, 34]], 3.6, frame, { n: 6 });
  // Aerials and lamps of place.
  for (const y of [-10, 10]) strut(b, [200, y, 67], [216, y * 1.2, 92], 1.4, steel, 5, 0.4);
  bead(b, 170, 0, 70, 5, red, 1.5);
  for (const a of [up - 0.32, up + 0.32]) fitting(b, hull, 166, a, m * 0.2, 'eye');

  // The belly: four jets to hover on, a cargo keel with doors, and the lids of
  // the landing gear.
  for (const s of [200, 622])
    for (const y of [-25, 25]) {
      b.shell([[21, -50], [20, -63], [16, -66], [16, -66], [13, -66], [12, -57]].map(([q, h]) => Array.from({ length: 10 }, (_, i) => spot([s + q * Math.cos((i * tau) / 10), y + q * Math.sin((i * tau) / 10), h]))), (j) => (j < 3 ? slate : frame));
      b.shell([[12, -59], [0, -59.4]].map(([q, h]) => Array.from({ length: 10 }, (_, i) => spot([s + q * Math.cos((i * tau) / 10), y + q * Math.sin((i * tau) / 10), h]))), red, { glow: gear ? 0.2 : 0.8 });
      for (const d of [-6, 0, 6]) b.quad(spot([s - 12, y + d - 1, -62]), spot([s + 12, y + d - 1, -62]), spot([s + 12, y + d + 1, -62]), spot([s - 12, y + d + 1, -62]), under);
    }
  casing(b, [[244, 0, -56, 22, 8, 4], [262, 0, -58, 31, 11, 5], [560, 0, -58, 31, 11, 5], [582, 0, -56, 20, 8, 4]], (f) => (f === 0 ? steel : slate));
  for (let i = 0; i < 4; i++)
    both((side) => {
      block(b, 270 + i * 72, 338 + i * 72, side * 12.4, 23, -68, -70.6, i % 2 ? frame : steel, { bevel: 1.4 });
      b.quad(spot([330 + i * 72, side * 6, -70.8]), spot([334 + i * 72, side * 6, -70.8]), spot([334 + i * 72, side * 18, -70.8]), spot([330 + i * 72, side * 18, -70.8]), lamp, 0.8);
    });
  for (const [s, a] of [[166, -up], [664, -up + 0.95], [664, -up - 0.95]]) panel(b, skin, s - 22, s + 26, a - 0.2, a + 0.2, steel, { lift: 3.6, ns: 1, na: 2, bevel: 1.2 });

  // The tail closes on the ring that the fuel hose runs out of.
  spun(b, [[916, 34], [928, 30], [934, 27, slate], [948, 25, bone], [952, 22], [955, 16, pit], [940, 14], [938, 0]], frame, { n: 14, z: 22 });
  garland(b, cylinder(26.4, 0, 22), 941, 12, 5, 4, lamp, { glow: 1.2, h: 0.6 });
  both((side) => bottle(b, 836, 900, side * 26, -12, 9, side > 0 ? sage : bone, { n: 8, bands: 1 }));

  if (gear) {
    leg(b, 176, 0.01, -52, ground, 13);
    both((side) => leg(b, 640, side * 58, -42, ground, 17, 16));
    // The lids of the wells hang open beside the legs.
    both((side) => {
      b.quad(spot([152, side * 13, -56]), spot([198, side * 13, -56]), spot([196, side * 20, -78]), spot([154, side * 20, -78]), bone);
      b.quad(spot([636, side * 66, -44]), spot([692, side * 66, -44]), spot([688, side * 80, -66]), spot([640, side * 80, -66]), bone);
    });
    // Steps let down from the port door, with a rail.
    const step = (t: number, w: number, h = 0): P3 => [288 + w * 17, 70 + t * 62, -20 + (ground + 22) * t + h];
    for (const w of [-1, 1]) {
      strut(b, step(0, w), step(1, w), 2.4, steel, 5);
      strut(b, step(0.02, w, 19), step(0.86, w, 19), 1.1, pale, 5);
      for (const t of [0.04, 0.44, 0.84]) strut(b, step(t, w), step(t, w, 19), 0.9, steel, 4);
    }
    for (let i = 0; i < 10; i++) b.quad(spot(step(i / 10, -1)), spot(step(i / 10, 1)), spot(step(i / 10 + 0.05, 1)), spot(step(i / 10 + 0.05, -1)), i % 2 ? slate : bone);
  }
  if (funnel) {
    // The drogue drinks from the cloud tops at the end of its hose.
    const line = curve([[946, 0, 22], [1010, 0, 12], [1100, 0, -30], [1210, 0, -66], [1300, 0, -78]], 5);
    tube(b, line, 5, frame, { n: 8 });
    for (let i = 3; i < line.length - 1; i += 3) spun(b, [[line[i][0] - 5, 5], [line[i][0] - 4, 8.4], [line[i][0] + 4, 8.4], [line[i][0] + 5, 5]], bone, { n: 10, z: line[i][2] });
    const z = -78;
    // Drawn mouth forward: the wide end meets the wind.
    spun(b, [[1296, 6], [1300, 15], [1322, 17], [1326, 12]], steel, { n: 18, z });
    spun(b, [[1392, 74], [1396, 80], [1402, 80], [1404, 74], [1398, 70, frame], [1330, 14]], bone, { n: 24, z });
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8;
      strut(b, [1318, 15 * Math.cos(a), z + 15 * Math.sin(a)], [1398, 77 * Math.cos(a), z + 77 * Math.sin(a)], 2.4, i % 2 ? red : slate, 6);
      const p = (s: number, r: number, t: number) => spot([s, r * Math.cos(a + t), z + r * Math.sin(a + t)]);
      if (i % 2) b.patch([[p(1334, 24, 0), p(1334, 24, tau / 16), p(1334, 24, tau / 8)], [p(1392, 71, 0), p(1392, 71, tau / 16), p(1392, 71, tau / 8)]], bone);
    }
    garland(b, cylinder(80, 0, z), 1399, 16, 4, 5, lamp, { glow: 1.6, h: 0.5 });
  }
  return finish(b, muzzles);
}

const feet = ground * U;
export const model: ShipModel = {
  geometry: () => build(),
  skin: { seams: 0.9, plates: [17, 8], gloss: 0.9, sheen: 0x5f8f98 },
  glow: red,
  drives: [[106 * U, 18 * U, 46 * 1.5 * U, -200]],
  close: [
    { label: 'Windscreen', pose: [158, 0, 14, 2.4, 0.95, 120] },
    { label: 'Drives', pose: [-140, 0, 10, -0.8, 1.1, 190] },
  ],
  guns: { name: 'Nose masers', bolt: 'pulse', color: 0xff5a3c },
  parked: 'folded',
  states: [
    {
      id: 'folded',
      label: 'Wings folded',
      geometry: () => build({ fold: 2.5 }),
      shot: { label: 'Wings folded', pose: [0, 0, 20, 2.5, 1.15, 520] },
    },
    {
      id: 'funnel',
      label: 'Collecting fuel',
      geometry: () => build({ funnel: true }),
      shot: { label: 'Collecting fuel', pose: [-90, 0, -10, -0.75, 1.15, 640] },
    },
    {
      id: 'landed',
      label: 'Landed',
      geometry: () => build({ gear: true }),
      dark: true,
      people: [
        [98, 66, feet],
        [80, 78, feet],
        [160, 30, feet],
      ],
      shot: { label: 'Landed', pose: [70, 20, -14, 2.6, 1.32, 300] },
    },
  ],
};
