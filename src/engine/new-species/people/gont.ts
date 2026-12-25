import type { Body, Rgb } from '../../life/body';
import { lean, type Tip } from '../../life/anatomy';
import { add, mix, sub, times, unit, type Clay, type Look, type V3 } from '../../life/clay';
import { noise } from '../../life/cloth';
import { mixed, step } from '../../life/paint';

// The Gont: a bear with the build of a centaur, four legs with paws and two
// arms with hands (ch 3, 27:05). Thick, long brown fur, and black hair on the
// head like a human's (ch 9, 1:23:26). The engineer's harness is ours.
const H = 1.75;
const FUR = 0x614230,
  MUZZLE = 0xa98560,
  LEATHER = 0x1c1714;

// Where the joints are, on its left.
const shoulder: V3 = [0.215, 1.335, 0.3],
  elbow: V3 = [0.37, 1.115, 0.31],
  wrist: V3 = [0.47, 0.93, 0.375];
const fore = { hip: [0.15, 0.66, 0.22] as V3, knee: [0.165, 0.36, 0.265] as V3, foot: [0.17, 0.085, 0.235] as V3 };
const hind = { hip: [0.165, 0.64, -0.62] as V3, knee: [0.195, 0.4, -0.5] as V3, foot: [0.19, 0.09, -0.66] as V3 };
let nails: Tip[] = [];

function hand(c: Clay, look: Look) {
  const size = 0.2,
    along = unit(sub(wrist, elbow)),
    palm = unit([-0.86, -0.46, 0.05]);
  const side: V3 = unit([
    along[1] * palm[2] - along[2] * palm[1],
    along[2] * palm[0] - along[0] * palm[2],
    along[0] * palm[1] - along[1] * palm[0],
  ]);
  const thumbward = side[2] < 0 ? times(side, -1) : side;
  const on = (k: number): Look => ({ ...look, k: k * size, joint: 'hand.l', both: true });
  const place = (d: number, t: number, p: number) =>
    add(wrist, add(times(along, d * size), add(times(thumbward, t * size), times(palm, p * size))));
  c.limb([wrist, place(0.34, 0, 0)], [0.05, 0.047], on(0.2));
  for (let i = 0; i < 4; i++) {
    const t = 0.165 - i * 0.112,
      long = [0.92, 1, 0.95, 0.8][i];
    c.limb([place(0.2, t * 0.7, 0), place(0.5, t, 0)], [0.024, 0.021], on(0.12));
    let at = place(0.5, t, 0),
      way = along;
    for (const l of [0.2, 0.15, 0.1]) {
      way = lean(way, palm, 0.27);
      const to = add(at, times(way, l * long * size));
      c.limb([at, to], [0.0195, 0.0178], on(0.03));
      at = to;
    }
    nails.push({ at, along: way, r: 0.0165, joint: 'hand.l' });
  }
  const ball = place(0.3, 0.29, 0.1);
  let way = unit(add(along, add(times(palm, 0.35), times(thumbward, 0.25))));
  c.limb([place(0.1, 0.12, 0.04), ball], [0.03, 0.023], on(0.12));
  const middle = add(ball, times(way, 0.17 * size));
  way = lean(way, palm, 0.3);
  const end = add(middle, times(way, 0.11 * size));
  c.limb([ball, middle, end], [0.022, 0.0205, 0.0185], on(0.03));
  nails.push({ at: end, along: way, r: 0.0165, joint: 'hand.l' });
}
function paw(c: Clay, { foot }: typeof fore, joint: string, look: Look) {
  const on = (k: number): Look => ({ ...look, k, joint, both: true });
  const front = add(foot, [0.004, -0.03, 0.1]);
  c.limb([add(foot, [0, -0.028, -0.025]), front], [0.056, 0.055], on(0.03));
  for (let i = 0; i < 4; i++) {
    const x = -0.052 + 0.035 * i,
      at = add(front, [x, -0.012, 0.042 - 0.9 * (x + 0.002) ** 2 * 8]);
    c.ball(at, [0.022, 0.024, 0.032], on(0.012));
    nails.push({ at: add(at, [0, -0.002, 0.022]), along: [x * 1.6, -0.12, 1], r: 0.014, joint });
  }
}

export const gont: Body = {
  height: H,
  box: { lo: [-0.68, 0, -1.02], hi: [0.68, H, 0.68] },
  joints: {
    root: { at: [0, 0, 0] },
    hips: { at: [0, 0.78, -0.55], parent: 'root' },
    withers: { at: [0, 0.84, 0.1], parent: 'root' },
    chest: { at: [0, 1.05, 0.25], parent: 'withers' },
    neck: { at: [0, 1.42, 0.29], parent: 'chest' },
    head: { at: [0, 1.51, 0.31], parent: 'neck' },
    ...Object.fromEntries(
      [1, -1].flatMap((side) => {
        const s = side > 0 ? '.l' : '.r',
          at = ([x, y, z]: V3): V3 => [x * side, y, z];
        return [
          ['upper' + s, { at: at(shoulder), parent: 'chest' }],
          ['fore' + s, { at: at(elbow), parent: 'upper' + s }],
          ['hand' + s, { at: at(wrist), parent: 'fore' + s }],
          ['foreleg' + s, { at: at(fore.hip), parent: 'withers' }],
          ['forefoot' + s, { at: at(fore.foot), parent: 'foreleg' + s }],
          ['hindleg' + s, { at: at(hind.hip), parent: 'hips' }],
          ['hindfoot' + s, { at: at(hind.foot), parent: 'hindleg' + s }],
        ];
      }),
    ),
  },
  layers: [
    {
      name: 'fur',
      surface: 'fur',
      cell: 0.0105,
      coat: 0.088,
      lie: 0.7,
      sag: 0.12,
      gloss: 0.4,
      under: ['harness'],
      fine: [{ lo: [-0.17, 1.42, 0.14], hi: [0.17, H + 0.02, 0.62], cell: 0.0045 }],
      sculpt(c) {
        nails = [];
        c.with({ paint: FUR, coat: 1 });
        const back: V3 = [0, -0.35, -1];
        // The barrel of a bear, its rump and its shoulders.
        c.limb(
          [
            [0, 0.78, 0.13],
            [0, 0.755, -0.25],
            [0, 0.76, -0.62],
          ],
          [0.205, 0.225, 0.2],
          { joints: ['withers', 'hips'], k: 0.08, flow: back },
        );
        c.ball([0, 0.8, -0.68], [0.2, 0.18, 0.2], { joint: 'hips', k: 0.08, flow: [0, -0.8, -0.6] });
        c.ball([0, 0.68, -0.24], [0.19, 0.16, 0.34], { joint: 'withers', k: 0.06, flow: [0, -0.9, -0.5] });
        c.ball([0, 0.8, -0.86], [0.045, 0.06, 0.05], { joint: 'hips', k: 0.03, flow: [0, -1, -0.3] });
        // The upper body rises from the withers.
        c.limb(
          [
            [0, 0.82, 0.15],
            [0, 1.08, 0.235],
            [0, 1.28, 0.27],
          ],
          [0.2, 0.185, 0.185],
          { joints: ['withers', 'chest'], k: 0.1, flow: [0, -1, 0.05] },
        );
        c.ball([0, 1.255, 0.275], [0.225, 0.155, 0.155], { joint: 'chest', k: 0.07, flow: [0, -1, 0.1] });
        c.ball([0.1, 1.27, 0.39], [0.1, 0.09, 0.055], { joint: 'chest', k: 0.05, both: true, flow: [0, -1, 0.1] });
        c.limb([[0.05, 1.47, 0.26], shoulder], [0.085, 0.095], {
          joint: 'chest',
          k: 0.06,
          both: true,
          flow: [0.7, -0.7, 0],
        });
        c.limb(
          [
            [0, 1.38, 0.28],
            [0, 1.52, 0.31],
          ],
          [0.115, 0.095],
          { joint: 'neck', k: 0.06, flow: [0, -1, 0.15] },
        );
        // Arms.
        const arm = { both: true, k: 0.05 };
        c.limb([shoulder, elbow], [0.098, 0.073], { ...arm, joint: 'upper.l' });
        c.ball(mix(shoulder, elbow, 0.45), [0.078, 0.12, 0.085], {
          ...arm,
          joint: 'upper.l',
          turn: [0, 0, 0.6],
          flow: sub(elbow, shoulder),
        });
        c.limb([elbow, mix(elbow, wrist, 0.4), wrist], [0.07, 0.072, 0.047], { ...arm, joint: 'fore.l' });
        hand(c, { paint: 0x2e221b, coat: 0.12 });
        // Forelegs stand straight, hind legs bend like a bear's.
        c.limb([fore.hip, fore.knee, fore.foot], [0.115, 0.08, 0.063], { joint: 'foreleg.l', both: true, k: 0.07 });
        c.ball(add(fore.hip, [0.01, 0.03, 0]), [0.09, 0.15, 0.12], {
          joint: 'foreleg.l',
          both: true,
          k: 0.06,
          flow: [0, -1, 0],
        });
        c.limb([hind.hip, hind.knee, hind.foot], [0.14, 0.095, 0.062], { joint: 'hindleg.l', both: true, k: 0.07 });
        c.ball(add(hind.hip, [0.012, 0, 0.02]), [0.095, 0.17, 0.155], {
          joint: 'hindleg.l',
          both: true,
          k: 0.06,
          flow: [0, -1, -0.1],
        });
        paw(c, fore, 'forefoot.l', { coat: 0.3 });
        paw(c, hind, 'hindfoot.l', { coat: 0.3 });

        // The head: a broad skull, a short strong muzzle, small round ears.
        const on = { joint: 'head', coat: 0.34, flow: [0, 0.15, -1] as V3 };
        c.ball([0, 1.612, 0.315], [0.108, 0.104, 0.115], { ...on, k: 0.05 });
        c.ball([0.062, 1.575, 0.355], [0.056, 0.056, 0.062], {
          ...on,
          k: 0.03,
          both: true,
          coat: 0.5,
          flow: [0.6, -0.6, -0.6],
        });
        c.limb(
          [
            [0, 1.587, 0.39],
            [0, 1.568, 0.487],
          ],
          [0.058, 0.042],
          { ...on, k: 0.03, paint: MUZZLE, coat: 0.1 },
        );
        c.ball([0, 1.541, 0.452], [0.038, 0.024, 0.06], {
          ...on,
          k: 0.015,
          paint: MUZZLE,
          coat: 0.12,
          flow: [0, -0.7, -0.6],
        });
        c.limb(
          [
            [0.02, 1.645, 0.4],
            [0.075, 1.642, 0.375],
          ],
          [0.02, 0.022],
          { ...on, k: 0.025, both: true, coat: 0.2 },
        );
        c.ball([0.1, 1.69, 0.29], [0.034, 0.038, 0.018], {
          ...on,
          k: 0.015,
          both: true,
          turn: [0.1, 0.5, -0.4],
          coat: 0.28,
          flow: [0.4, 1, 0],
        });
        c.ball([0.105, 1.692, 0.307], [0.019, 0.022, 0.012], {
          ...on,
          k: 0.01,
          both: true,
          cut: true,
          turn: [0.1, 0.5, -0.4],
        });
        c.ball([0.052, 1.613, 0.41], [0.0165, 0.015, 0.018], { ...on, k: 0.008, both: true, cut: true });
        // Nose, nostrils and the line of the mouth.
        c.ball([0, 1.593, 0.529], [0.0225, 0.016, 0.0155], { ...on, k: 0.006, paint: 0x0d0b0b, coat: 0 });
        c.ball([0.0115, 1.59, 0.5375], [0.005, 0.0045, 0.007], { ...on, k: 0.003, both: true, cut: true });
        c.limb(
          [
            [0, 1.578, 0.532],
            [0, 1.559, 0.526],
            [0.022, 1.548, 0.507],
            [0.04, 1.551, 0.455],
            [0.05, 1.562, 0.42],
          ],
          [0.002, 0.0024, 0.0027, 0.0027, 0.002],
          { ...on, k: 0.004, both: true, cut: true },
        );
      },
      tint(p, n, color, coat) {
        const [x, y, z] = p;
        if (Math.hypot(x, (y - 1.592) * 1.25, (z - 0.53) * 1.2) < 0.0235)
          return { color: [0.006, 0.005, 0.005], shine: 0.9, coat: 0 };
        const patch = noise(x * 9, y * 9, z * 9) * 0.6 + noise(x * 27, y * 27, z * 27) * 0.4;
        let to: Rgb = [
          color[0] * (0.72 + 0.6 * patch),
          color[1] * (0.7 + 0.6 * patch),
          color[2] * (0.68 + 0.6 * patch),
        ];
        // Darker down the legs and along the back, lighter on the chest.
        to = mixed(
          to,
          [0.045, 0.024, 0.012],
          0.75 * step(0.5, 0.1, y) + 0.35 * step(0.4, 0.95, n[1]) * step(1.3, 1.1, y),
        );
        to = mixed(to, [0.3, 0.17, 0.08], 0.4 * step(1.05, 1.3, y) * step(0.1, 0.8, n[2]) * step(1.45, 1.35, y));
        if (y > 1.55 && coat < 0.6 && Math.abs(x) < 0.09 && z > 0.36)
          to = mixed(to, [0.04, 0.022, 0.013], step(0.03, 0.012, Math.hypot(Math.abs(x) - 0.052, y - 1.612)) * 0.8);
        return { color: to, coat: y < 0.06 ? coat * 0.3 : coat };
      },
    },
    {
      name: 'hair',
      surface: 'fur',
      cell: 0.009,
      coat: 0.12,
      lie: 0.97,
      sag: 0.45,
      gloss: 0.7,
      thin: true,
      sculpt(c) {
        // Long black hair, tied back out of the machines.
        c.with({ paint: 0x0b0a0c, coat: 1, joint: 'head' });
        c.ball([0, 1.655, 0.285], [0.098, 0.082, 0.1], { k: 0.02, flow: [0, -0.35, -1] });
        c.ball([0, 1.59, 0.225], [0.083, 0.095, 0.065], { k: 0.04, flow: [0, -1, -0.35] });
        c.limb(
          [
            [0, 1.6, 0.18],
            [0, 1.47, 0.12],
            [0, 1.27, 0.065],
            [0, 1.12, 0.06],
          ],
          [0.045, 0.05, 0.042, 0.015],
          { k: 0.03, joints: ['head', 'neck', 'chest'] },
        );
        c.keep((x, y, z) => Math.min(0.06, z - 0.375 + 0.35 * Math.max(0, 1.7 - y)), 0.02);
      },
    },
    {
      name: 'harness',
      surface: 'hide',
      cell: 0.0085,
      gloss: 0.5,
      sculpt(c, [fur]) {
        // Straps for tools. Nothing hangs under the belly, where the forelegs swing.
        c.with({ paint: LEATHER, coat: 0 });
        c.over(fur, 0.034);
        c.keep((x, y, z) => {
          const over = Math.abs(x + (y - 1.2) * 0.72) - 0.034,
            belt = Math.abs(y - 1.0 + (z - 0.2) * 0.18) - 0.042;
          const arm = Math.abs(x) - 0.235;
          return Math.max(arm, Math.min(Math.max(over, y - 1.52, 0.98 - y), Math.max(belt, z < 0.02 ? 0.05 : -1)));
        }, 0.008);
        for (const [x, z, w] of [
          [0.16, 0.4, 0.045],
          [0.215, 0.27, 0.05],
        ] as const)
          c.box([x, 0.955, z + 0.03], [w, 0.062, 0.04], 0.016, {
            both: true,
            joint: 'chest',
            k: 0.006,
            turn: [0, x > 0.2 ? 1.2 : 0.42, 0],
          });
      },
    },
    {
      name: 'metal',
      surface: 'metal',
      cell: 0.0048,
      gloss: 0.6,
      thin: true,
      sculpt(c) {
        c.with({ paint: 0xb8bec6, coat: 0, joint: 'chest', k: 0.002 });
        c.box([0.0, 0.985, 0.452], [0.036, 0.03, 0.009], 0.008);
        c.box([0.11, 1.35, 0.44], [0.028, 0.02, 0.008], 0.006, { turn: [-0.35, 0.25, 0.62] });
        // A spanner and a driver in the pouches.
        c.limb(
          [
            [0.16, 0.99, 0.44],
            [0.16, 1.075, 0.445],
          ],
          [0.0085, 0.0085],
        );
        c.ring([0.16, 1.09, 0.445], [0, 0, 1], 0.017, 0.0065);
        c.limb(
          [
            [-0.15, 0.99, 0.445],
            [-0.15, 1.07, 0.45],
          ],
          [0.0115, 0.013],
          { paint: 0xd08a2c },
        );
      },
    },
    {
      name: 'claws',
      surface: 'horn',
      cell: 0.0042,
      thin: true,
      sculpt(c) {
        // Blunted, so that they can use a screen (ch 9, 1:23:34).
        c.with({ paint: 0x1f1a17, coat: 0 });
        for (const { at, along, r, joint } of nails)
          c.limb([at, add(at, add(times(unit(along), 0.026), [0, -0.006, 0]))], [r * 0.8, r * 0.52], {
            joint,
            both: true,
            k: 0.004,
          });
      },
    },
  ],
  eyes: [1, -1].map((side) => ({
    at: [0.0505 * side, 1.6125, 0.4035] as V3,
    r: 0.019,
    look: [0.3 * side, 0, 1] as V3,
    joint: 'head',
    iris: 0x6a3d16,
    white: 0x1a120c,
    pupil: 'round' as const,
    size: 0.78,
    lid: 0x1d120b,
    open: [0.52, 0.5] as const,
  })),
  stance: {
    'upper.l': [0.1, 0, -0.34],
    'upper.r': [-0.05, 0, 0.36],
    'fore.l': [-0.55, 0, 0.1],
    'fore.r': [-0.8, 0.15, -0.1],
    head: [0.05, 0.08, 0],
  },
  idle: [
    { joint: 'chest', swell: [0.02, 0.008, 0.034], turn: [-0.014, 0, 0], every: 5.6 },
    { joint: 'hips', swell: [0.016, 0.014, 0], every: 5.6, from: 0.08 },
    { joint: 'head', turn: [0.035, 0.17, 0.02], every: 12.5 },
    { joint: 'upper.l', turn: [0.02, 0, 0.012], every: 5.6, from: 0.15 },
    { joint: 'upper.r', turn: [0.02, 0, -0.012], every: 5.6, from: 0.2 },
    { joint: 'fore.r', turn: [0.04, 0, 0], every: 7.4 },
    { joint: 'withers', turn: [0, 0.012, 0.006], every: 10 },
  ],
  views: [
    { label: 'Face', pose: [0, 1.6, 0.38, 0.55, 1.42, 1.0] },
    { label: 'Hands', pose: [0.4, 0.95, 0.5, 0.7, 1.2, 0.95] },
    { label: 'Paws', pose: [0.1, 0.22, 0.1, 0.95, 1.28, 1.7] },
  ],
};
