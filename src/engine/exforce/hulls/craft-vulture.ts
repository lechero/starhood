import { Matrix4 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { at, HullBuilder, slab, spot, tube, U, type P3 } from '../parts';
import {
  back,
  belly,
  bolt,
  cowl,
  dark,
  dome,
  drive,
  type Form,
  type Gap,
  fluke,
  fur,
  gills,
  glaze,
  hatch,
  hangar,
  hearth,
  hide,
  intake,
  iron,
  launch,
  leg,
  pewter,
  seat,
  shade,
  skinAt,
  trace,
  trunk,
  turret,
  warm,
  windows,
  works,
} from '../kit-ruhar';

// The Vulture, 32 m: the gunship that clears the way for Dodos and Whales. The
// shape is ours. A slim orca with the pale patch behind the eye, wings that
// sweep forward, and two drives on short arms that tilt so that she can hover.

const body: Form = {
  knots: [
    [0, 36, 4, -36, 0, -16, 2, 2.2],
    [130, 54, 36, -52, 0, -10, 2.1, 2.4],
    [340, 68, 68, -60, 0, -2, 2.2, 2.7],
    [570, 72, 74, -58, 0, 4, 2.2, 2.7],
    [760, 58, 68, -34, 0, 16, 2.2, 2.4],
    [930, 28, 54, 12, 0, 32, 2, 2],
  ],
  nose: 130,
  tail: 50,
};
const canopy: Form = {
  knots: [
    [118, 24, 50, 16, 0, 28],
    [214, 37, 90, 28, 0, 40],
    [300, 39, 104, 40, 0, 52],
    [392, 24, 92, 56, 0, 66],
  ],
  nose: 90,
  tail: 80,
};
// The hole in the back of the hull under the glass. Its edges lie on two of the
// 32 lines of the skin, so that no crack shows at its corners.
const lines = 32;
const pit = { from: 156, to: 356, lo: -90 + (360 * 13.5) / lines, hi: 270 - (360 * 13.5) / lines };
const metre = 1000 / 32,
  leather = 0x8a6a4a;
const ground = -142;
const door = { from: 404, to: 528, lo: -34, hi: 32 };
const pivot = { s: 836, y: 152, z: 40 };

// A box of four missiles under the wing, with the noses showing.
function rack(b: HullBuilder, s: number, y: number, z: number) {
  const half = 27,
    box: Form = {
      knots: [
        [s, half - 3, z + half - 3, z - half + 3, y, z, 5, 5],
        [s + 12, half, z + half, z - half, y, z, 5, 5],
        [s + 150, half, z + half, z - half, y, z, 5, 5],
        [s + 204, half * 0.5, z + half * 0.7, z - half * 0.3, y, z, 4, 4],
      ],
    };
  trunk(b, box, (x) => (x < s + 12 ? pewter : x < s + 150 ? back : hide), { n: 16, step: 200, cap: dark });
  // A joint round the box where the tail cone is screwed on, and the arming hatch.
  trace(b, box, [[s + 134, -90], [s + 134, 270]], 1.2, dark, { lift: 0.4, one: true, step: 60 });
  for (const [u, v] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    const loop = (x: number, r: number) =>
      Array.from({ length: 8 }, (_, i): Vec3 => {
        const a = (i * Math.PI) / 4;
        return spot([x, y + u * 11 + r * Math.cos(a), z + v * 11 + r * Math.sin(a)]);
      });
    b.skin([loop(s + 6, 8), loop(s - 6, 7), loop(s - 16, 3), loop(s - 19, 0.2)], u * v > 0 ? fur : belly);
  }
}

// The cockpit: a tub in the back of the hull with two seats, one behind the
// other, each with a desk in front and someone in it.
function cockpit(b: HullBuilder) {
  const floor = 4,
    marks = [pit.from, 196, 236, 276, 316, pit.to];
  const rim = (s: number, a: number): P3 => {
    const [, y, z] = skinAt(body, s, a);
    return [s, y / U, z / U];
  };
  b.shell(
    marks.map((s) => {
      const [, y, z] = rim(s, pit.lo),
        w = y * 0.86;
      return [[s, y, z], [s, w, z - 8], [s, w, floor], [s, -w, floor], [s, -w, z - 8], [s, -y, z]].map((q) => spot(q as P3));
    }),
    (_, i) => (i === 2 ? 0x39434c : i === 0 || i === 4 ? pewter : 0x66727b),
    { open: true, glow: 0.22 },
  );
  for (const [s, tint] of [
    [pit.from, dark],
    [pit.to, 0xa58d70],
  ]) {
    const [, y, z] = rim(s, pit.lo),
      crown = rim(s, 90)[2];
    b.patch([floor, z, crown].map((h, i) => [-1, 1].map((k) => spot([s, k * y * (i === 2 ? 0.3 : 0.9), h]))), tint, s === pit.to ? 0.5 : 0.1);
  }
  // The gunner sits higher than the pilot, to see over the helmet in front.
  for (const [s, up] of [
    [214, 16],
    [298, 28],
  ]) {
    slab(b, s - 12, s + 8, 0, 18, up, up + 7, leather, { round: 3, bevel: 2 });
    b.box(at(s + 10), 0, (up + 21) * U, 5 * U, 18 * U, 34 * U, leather);
    slab(b, s - 4, s + 7, 0, 15, up + 7, up + 27, 0x9fb0ba, { round: 5, bevel: 3 });
    dome(b, { s: s + 1, y: 0, z: up + 28, normal: [0, 1] }, 6.4, fur, { n: 8, tall: 1.15 });
    b.box(at(s - 34), 0, (up + 5) * U, 11 * U, 30 * U, 23 * U, iron);
    b.quad(spot([s - 27, -11, up + 5]), spot([s - 27, 11, up + 5]), spot([s - 29, 11, up + 15]), spot([s - 29, -11, up + 15]), 0x9fd2e0, 1.3);
  }
}

function build(down: boolean) {
  const b = new HullBuilder();
  const gaps: Gap[] = [
    pit,
    ...(down
    ? [
        { from: door.from, to: door.to, lo: door.lo, hi: door.hi },
        { from: door.from, to: door.to, lo: 180 - door.hi, hi: 180 - door.lo },
      ]
    : []),
  ];
  trunk(
    b,
    body,
    (_, a) => {
      const up = a > 90 ? 180 - a : a;
      return up < -22 ? belly : up > 34 ? back : hide;
    },
    { n: lines, step: 110, gaps, cap: back },
  );
  cockpit(b);
  glaze(b, canopy, { panes: 5, lanes: 6, lo: 4, sill: 3, seed: 5, metre, bare: true, crown: 2, rod: 1.7 });

  const shell = { lift: 4, soft: 5, step: 84, line: 1.6 };
  // The pale patch behind the eye, as an orca has it.
  cowl(b, body, 232, 388, 14, 41, belly, { ...shell, lift: 3, n: 2, round: 24 });
  cowl(b, body, 410, 590, 55, 82, back, { ...shell, n: 2, round: 17, joints: [0.5] });
  cowl(b, body, 604, 790, 48, 80, back, { ...shell, n: 2, round: 17, joints: [0.5] });
  cowl(b, body, 60, 400, -70, -28, belly, { ...shell, n: 2, round: 17, joints: [0.62], strakes: [0.5] });
  cowl(b, body, 412, 740, -72, -40, belly, { ...shell, n: 2, round: 17, joints: [0.5] });
  if (down)
    // The door has slid aft along the hull.
    cowl(b, body, 538, 660, -28, 30, hide, { ...shell, lift: 9, n: 2, round: 14 });
  else {
    cowl(b, body, door.from, door.to, -28, 30, hide, { ...shell, lift: 3, n: 2, round: 14 });
    // Two small panes in the door, for the soldiers behind it.
    windows(b, body, door.from + 22, door.to - 22, 14, metre, { long: 0.6, tall: 0.5, pitch: 1.3, group: 0, lift: 3.2, seed: 2, frame: true });
  }
  works(b, body, 414, 866, 85, 90, { lanes: 1, pitch: 62, tall: 9, seed: 31, lamps: 0.12 });
  // Joints round the nose, the hatch over the sensors and the keel line.
  trace(b, body, [[58, -90], [58, 270]], 1.5, shade(hide, 0.5), { lift: 0.4, one: true });
  hatch(b, body, 72, 112, 60, 120, 1.4, shade(back, 0.5), { lift: 0.4, round: 8, one: true });
  hatch(b, body, 232, 292, 261, 279, 1.4, shade(belly, 0.5), { lift: 0.4, round: 6, one: true });
  hatch(b, body, 622, 676, -66, -46, 1.4, shade(belly, 0.5), { lift: 4.2, round: 6 });
  trace(b, body, [[306, 270], [724, 270]], 1.5, shade(belly, 0.5), { lift: 0.4, one: true, step: 80 });
  // A stripe along the flank, from the cheek to the door.
  trace(b, body, [[150, -6], [392, -5]], 3.4, fur, { lift: 0.6, step: 30 });
  gills(b, body, 690, 24, 2, -14, 26, { lift: 2, lip: 5, steps: 3 });

  // Wings that sweep forward, with two missile boxes under each.
  fluke(
    b,
    [
      [548, 58, 34],
      [446, 220, 42],
      [318, 408, 54],
    ],
    [
      [752, 52, 34],
      [604, 220, 42],
      [420, 402, 54],
    ],
    [36, 22, 9],
    hide,
    { edge: belly, tail: back, steps: 2, tip: 0.18, root: 0.2, swell: 0.7, joints: [0.4, 0.74] },
  );
  for (const k of [-1, 1]) {
    for (const [s, y, z] of [
      [420, 240, -2],
      [364, 322, 3],
    ]) {
      rack(b, s, k * y, z);
      // The pylon that ties it to the wing.
      b.box(at(s + 112), k * y * U, (z + 34) * U, 84 * U, 8 * U, 26 * U, iron);
    }
    b.box(at(366), k * 402 * U, 54 * U, 12, 1.8, 1.4, hearth, 1.8);

    // The drives. The whole pod tilts about the end of its arm.
    const pod = new HullBuilder();
    intake(pod, pivot.s - 128, 0, 0, 104, 104, 190, { paint: hide, tail: 0.96, n: 16, vanes: 4, rake: 6 });
    drive(pod, pivot.s + 132, 0, 0, 38, { shroud: 120, depth: 46, paint: back, n: 16, seams: 4 });
    b.graft(
      pod,
      new Matrix4()
        .makeTranslation(at(pivot.s), k * pivot.y * U, pivot.z * U)
        .multiply(new Matrix4().makeRotationY(down ? -1.45 : 0))
        .multiply(new Matrix4().makeTranslation(-at(pivot.s), 0, 0)),
    );
    // The arm swells where it leaves the hull and where it grips the pod.
    tube(
      b,
      [
        [pivot.s - 20, k * 26, 32],
        [pivot.s - 12, k * 62, 36],
        [pivot.s - 4, k * 88, 39],
        [pivot.s, k * (pivot.y - 44), pivot.z],
      ],
      [32, 20, 19, 27],
      back,
      { n: 14 },
    );
  }
  // The split tail.
  fluke(
    b,
    [
      [806, 28, 52],
      [884, 60, 124],
      [962, 88, 178],
    ],
    [
      [928, 20, 48],
      [956, 56, 120],
      [1000, 85, 174],
    ],
    [22, 14, 7],
    hide,
    { edge: belly, tail: back, steps: 3, tip: 0.26, plain: true },
  );

  // The chin maser turns all the way round. Point defence sits between
  // the tail blades and looks aft.
  const guns = [
    ...turret(b, { s: 158, y: 0, z: -56, normal: [0, -1] }, 27, { n: 16, reach: 3.1, tall: 0.95, ring: iron }),
  ];
  turret(b, seat(body, 894, 90, 4), 13, { n: 10, reach: 1.9, aim: -1 });

  if (down) {
    // The cabin: eight seats behind a door on each side.
    for (const k of [-1, 1]) {
      const mid = (door.from + door.to) / 2,
        long = door.to - door.from;
      const place = (d: number, u: number, v: number): P3 => [mid + u, k * (67 - d), -4 + v];
      hangar(b, place, long - 2, 78, 58, { ribs: 1, lamps: 2, round: 12, bright: 0.5, lip: 3, lipPaint: pewter });
      // Seats against the far wall, and a step below the door.
      for (let i = 0; i < 4; i++) {
        const x = door.from + 25 + i * 28;
        slab(b, x - 9, x + 9, k * 18, 16, -40, -26, leather, { round: 3, bevel: 2 });
        slab(b, x - 9, x + 9, k * 12, 5, -26, 8, leather, { round: 2, bevel: 2 });
      }
      slab(b, mid - 34, mid + 34, k * 84, 34, -52, -47, pewter, { round: 2, bevel: 5 });
      leg(b, [650, k * 62, -30], ground, 13);
    }
    leg(b, [262, 0, -52], ground, 13);
  }
  return launch(b, guns);
}

export const model: ShipModel = {
  geometry: () => build(false),
  skin: { seams: 0.6, plates: [34, 17], gloss: 1.7, sheen: 0x9cc8ec },
  glow: warm,
  drives: [[60.8, 16, 36, -187]],
  close: [
    { label: 'Chin maser', pose: [120, 0, 0, 0.9, 1.35, 230] },
    { label: 'Missile boxes', pose: [30, 60, 4, 2.1, 1.35, 230] },
  ],
  guns: { name: 'Chin maser', bolt: 'pulse', color: bolt },
  states: [
    { id: 'flight', label: 'In flight' },
    {
      id: 'landed',
      label: 'Landed',
      geometry: () => build(true),
      dark: true,
      people: [
        [at(500), -52, ground * U],
        [at(250), -56, ground * U],
        [at(276), -66, ground * U],
      ],
      shot: { label: 'Cabin', pose: [20, -10, -14, 0.55, 1.35, 330] },
    },
  ],
};
