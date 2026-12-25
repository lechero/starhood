import { claws, standing, type Tip } from '../../life/anatomy';
import type { Body, Rgb } from '../../life/body';
import { add, mix, type Solid, type V3 } from '../../life/clay';
import { folds, noise } from '../../life/cloth';
import { mixed, step } from '../../life/paint';
import {
  about,
  armhole,
  elbow,
  EYE,
  eyeSkin,
  face,
  grows,
  H,
  head,
  joints,
  leg,
  loft,
  LOOK,
  p,
  plates,
  plumed,
  quills,
  rings,
  round,
  scaled,
  seat,
  shoulder,
  stride,
} from './bird';

// The Oan, bird people of the Republic. The story calls them almost the same as
// the Knuknu but for a faint ridge along the spine (ch 13, 2:00:55). They have
// beaks (ch 36, 7:46:29) and smile with their eyes (ch 27, 5:32:36), and book
// two gives them feathers (ch 31, 6:11:51) and talons (ch 38, 7:36:03). Ours are
// the height, the plumage and its colors, the slim bent beak, the pale brows
// that do the smiling, the tail, the raised heel, and the clothes: a Republic
// tunic left open down the back, so that the ridge shows.
const SAND = 0xd9bb8a,
  RUST = 0x9a4a24,
  SKIN = 0x4a3a44,
  LEG = 0x7a6248,
  TEAL = 0x15474c,
  BRASS = 0xd2a550;
let fingers: Tip[] = [],
  toes: Tip[] = [];
const rust: Rgb = [0.33, 0.075, 0.02],
  umber: Rgb = [0.06, 0.028, 0.014],
  sand: Rgb = [0.62, 0.43, 0.2],
  white: Rgb = [0.82, 0.74, 0.58],
  olive: Rgb = [0.155, 0.085, 0.026];
const off = about(EYE, LOOK),
  sleeve = armhole(0.004);

/** Half the width of the opening down the back, which leaves the ridge free. */
const open = (y: number) => 0.052 + 0.045 * step(1.02, 1.3, y);
/** A long tunic, open behind from the neck to under the tail. */
const tunic: Solid = (x, y, z) => {
  const side = Math.abs(x);
  return Math.max(
    (0.6 + 0.13 * step(0.07, 0.13, side) + 0.2 * step(0, -0.09, z) - y) * 0.6,
    sleeve(x, y, z),
    y - 1.452 + 0.32 * z,
    z < 0.0 ? Math.min(open(y) - side, -0.01 - z) : -1,
  );
};
const trousers: Solid = (x, y, z) =>
  Math.max(
    (y - 0.905 + 0.08 * step(0.075, 0.02, Math.abs(x)) * step(-0.04, -0.09, z)) * 0.6,
    0.325 - y,
    Math.abs(x) - 0.2,
  );
const hung = folds(0.008, 0.045, [
  { at: [0.05, 0.78, 0.09], reach: 0.22, run: [0.1, 1, 0], deep: 1.2 },
  { at: [0.12, 0.98, 0.02], reach: 0.13, run: [1, 0.25, 0.3] },
  { at: [0.09, 1.3, 0.07], reach: 0.11, run: [0.7, 0.8, 0], deep: 0.7 },
]);
const creased = folds(0.008, 0.04, [
  { at: [leg.knee[0], leg.knee[1], -0.02], reach: 0.14, run: [1, 0.2, 0] },
  { at: [leg.knee[0], leg.knee[1] - 0.12, 0.03], reach: 0.14, run: [1, -0.2, 0], deep: 1.2 },
]);
const spineJoint = (y: number) =>
  y > 1.56 ? 'head' : y > 1.4 ? 'neck' : y > 1.02 ? 'chest' : y > 0.96 ? 'hips' : 'tail';

export const oan: Body = {
  height: H,
  box: { lo: [-0.62, 0, -0.28], hi: [0.62, H, 0.26] },
  joints: {
    ...joints,
    'brow.l': { at: [0.045, 1.655, 0.03], parent: 'head' },
    'brow.r': { at: [-0.045, 1.655, 0.03], parent: 'head' },
  },
  layers: [
    {
      name: 'feathers',
      surface: 'feathers',
      cell: 0.0082,
      coat: 0.046,
      lie: 0.95,
      gloss: 0.5,
      under: ['trousers', 'lining'],
      fine: [{ lo: [-0.1, 1.5, -0.12], hi: [0.1, H + 0.02, 0.13], cell: 0.0042 }],
      sculpt(c) {
        plumed(c, { body: SAND, arm: RUST, leg: RUST });
        head(c, RUST, [0.045, 0.045, 0.043]);
        // Brows that lift and drop, seated on the skull and swept back past the eyes.
        const brow: V3[] = [
          [0.02, 1.654, 0.075],
          [0.034, 1.6615, 0.062],
          [0.0475, 1.663, 0.037],
          [0.054, 1.6585, 0.005],
          [0.053, 1.652, -0.022],
        ];
        c.limb(
          brow.map((at) => seat(c, at, 0.0022)),
          [0.003, 0.005, 0.0062, 0.005, 0.002],
          { joint: 'brow.l', both: true, k: 0.01, coat: 0.2, flow: [0.3, 0.08, -1] },
        );
        c.ball(EYE, [0.024, 0.023, 0.024], { joint: 'head', k: 0.006, cut: true, both: true });
      },
      tint(q, n, _, coat) {
        const [x, y, z] = q,
          side = Math.abs(x);
        const patch = noise(x * 60, y * 60, z * 60),
          back = step(0.03, -0.05, z);
        let to: Rgb;
        if (y > 1.4) {
          // A rust cap, white brows over dark eyes, sand cheeks and a barred throat.
          const cap = step(-0.012, 0.012, y - (1.655 - 0.7 * Math.max(0, 0.01 - z)) + 0.008 * patch);
          to = mixed(sand, rust, cap);
          to = mixed(to, mixed(rust, umber, 0.35), step(-0.03, -0.055, z + 0.35 * (y - 1.6)));
          const brow = step(0.0115, 0.006, Math.abs(y - 1.6635 - 0.05 * (z - 0.04))) * step(0.02, 0.032, side);
          to = mixed(to, white, brow * step(-0.05, -0.02, z));
          const mask = step(0.05, 0.034, off(x, y, z)) * step(1.662, 1.655, y);
          to = mixed(to, umber, mask);
          to = mixed(to, white, step(1.598, 1.585, y - 0.1 * z) * step(-0.035, -0.005, z) * step(1.5, 1.53, y));
          to = mixed(to, mixed(rust, umber, 0.4), step(1.52, 1.49, y) * step(-0.06, 0, z));
          coat =
            (0.12 + 0.36 * step(0.05, 0.25, Math.hypot(x, y - 1.605, z - 0.08))) * step(0.0235, 0.0265, off(x, y, z));
          if (brow > 0.4 && coat > 0.1) coat = 0.2;
        } else {
          const arm = p.onArm(x, y) ?? -1;
          to = mixed(sand, mixed(rust, olive, (0.45 + 0.4 * patch) * step(1.41, 1.28, y)), back);
          to = mixed(to, mixed(rust, umber, 0.35), back * step(1.3, 1.4, y));
          if (arm > 0) to = mixed(rust, olive, step(0.03, 0.24, arm + 0.06 * patch));
          if (y < 0.7) to = mixed(rust, sand, 0.85 * step(0.5, 0.34, y + 0.04 * patch));
        }
        const wear = 0.84 + 0.32 * patch;
        return { color: [to[0] * wear, to[1] * wear, to[2] * wear], coat, shine: 0.12 };
      },
      trim: `
        #ifdef LOOSE
        // A dark bar near the end of every feather below the head, and a pale rim.
        float low=1.-smoothstep(1.4,1.5,p.y);
        c*=1.-.72*low*smoothstep(.09,.04,abs(vLeaf.y-.76-.1*vLeaf.x*vLeaf.x));
        #endif`,
    },
    {
      name: 'ridge',
      surface: 'horn',
      cell: 0.0044,
      gloss: 0.55,
      sculpt(c, [feathers]) {
        // The faint ridge, a chain of low keeled plates from the nape to the tail.
        c.with({ paint: 0x8a6a45, coat: 0, k: 0.003 });
        const many = 27;
        for (let i = 0; i < many; i++) {
          const t = i / (many - 1),
            y = 1.572 - 0.625 * t,
            at = face(feathers, y, Math.PI, 0),
            next = face(feathers, y - 0.02, Math.PI, 0);
          const tilt = Math.atan2(next[2] - at[2], 0.02),
            big = 0.72 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.7;
          const joint = spineJoint(y);
          c.ball([0, y, at[2] + 0.001], [0.0115 * big, 0.0135, 0.0068 * big], {
            joint,
            turn: [tilt + 0.16, 0, 0],
            k: 0.002,
          });
          c.limb(
            [
              [0, y + 0.008, at[2] - 0.003 * big],
              [0, y - 0.0125, next[2] - 0.0085 * big],
            ],
            [0.003 * big, 0.0024 * big],
            { joint, k: 0.005 },
          );
        }
      },
      tint(q, n, color) {
        const v = 0.55 + 0.7 * step(0.35, 1, -n[2]) * noise(q[0] * 90, q[1] * 130, 3);
        return { color: [color[0] * v, color[1] * v, color[2] * v], shine: 0.2 };
      },
    },
    {
      name: 'quills',
      surface: 'feathers',
      cell: 0.0042,
      coat: 0.235,
      lie: 0.985,
      sag: 0.03,
      thin: true,
      gloss: 0.5,
      sculpt: (c) => quills(c, { long: 0x6b4a2a, short: 0x8c5426, tail: 0x6b4a2a }),
      tint: (q, n, color, coat) => ({ color, shine: 0.15, coat: grows(q, n) ? coat : 0 }),
      trim: `
        #ifdef LOOSE
        // Barred to the end.
        float bars=smoothstep(.3,.42,abs(fract(vLeaf.y*7.+.12*abs(vLeaf.x))-.5))*smoothstep(.2,.35,vLeaf.y);
        c=mix(c,c*.16,bars*step(vLeaf.y,.95)); c=mix(c,vec3(.62,.47,.25),smoothstep(.95,.965,vLeaf.y));
        #endif`,
    },
    {
      name: 'scales',
      surface: 'hide',
      cell: 0.0056,
      gloss: 0.45,
      under: ['feathers'],
      sculpt(c) {
        c.with({ paint: LEG, coat: 0 });
        ({ fingers, toes } = scaled(c));
      },
      trim: plates,
    },
    {
      name: 'bare',
      surface: 'skin',
      cell: 0.0029,
      gloss: 0.6,
      thin: true,
      sculpt(c, [feathers]) {
        c.with({ paint: SKIN, coat: 0, joint: 'head' });
        eyeSkin(c, feathers, 0.0262);
        c.solid(
          round(
            loft([
              [0.052, 0.0212, 1.6275, 1.6, 1.59],
              [0.085, 0.0202, 1.6255, 1.599, 1.592],
              [0.103, 0.0172, 1.6205, 1.601, 1.5985],
            ]),
            0.002,
          ),
          { k: 0.003 },
        );
        c.limb(
          [
            [0.0185, 1.5935, 0.09],
            [0.027, 1.593, 0.07],
            [0.043, 1.598, 0.046],
          ],
          [0.0038, 0.0048, 0.003],
          { both: true, k: 0.006 },
        );
        c.ball([0.0165, 1.6125, 0.098], [0.0045, 0.0022, 0.0075], {
          both: true,
          cut: true,
          k: 0.002,
          turn: [0.2, 0.25, 0],
        });
      },
      tint(q, _, color) {
        const v = 0.7 + 0.45 * noise(q[0] * 500, q[1] * 500, q[2] * 500);
        return { color: [color[0] * v, color[1] * v, color[2] * v], shine: 0.1 };
      },
      trim: rings,
    },
    {
      name: 'beak',
      surface: 'horn',
      cell: 0.0029,
      gloss: 0.7,
      sculpt(c) {
        // Slimmer than a Knuknu's, longer, and bent down a little all the way.
        c.with({ paint: 0x39424c, coat: 0, joint: 'head', flow: [0, -0.3, 1] });
        c.solid(
          loft(
            [
              [0.05, 0.0202, 1.6265, 1.5995, 1.594],
              [0.09, 0.0192, 1.624, 1.598, 1.5925],
              [0.122, 0.0146, 1.6155, 1.5935, 1.5885],
              [0.155, 0.0094, 1.601, 1.5855, 1.581],
              [0.182, 0.0052, 1.5835, 1.574, 1.5695],
              [0.2, 0.0018, 1.564, 1.5595, 1.555],
            ],
            1.7,
          ),
          { k: 0.001 },
        );
        c.solid(
          loft([
            [0.045, 0.0188, 1.598, 1.586, 1.571],
            [0.09, 0.0178, 1.5965, 1.586, 1.5705],
            [0.122, 0.0134, 1.5935, 1.5825, 1.5705],
            [0.155, 0.0082, 1.5855, 1.576, 1.5685],
            [0.184, 0.0032, 1.573, 1.5665, 1.5625],
          ]),
          { k: 0.0035 },
        );
      },
      trim: `
        // Dark at the root and pale at the tip.
        float along=smoothstep(.095,.175,p.z);
        c=mix(vec3(.035,.026,.022),vec3(.5,.36,.19),along*along);
        c*=smoothstep(.0035,.007,length(vec3(abs(p.x),p.yz)-vec3(.0155,1.6125,.098)));
        float gape=1.5937-smoothstep(.09,.165,p.z)*.0125;
        float slit=line(p.y-gape,.0012)*step(.06,p.z)*step(p.z,.158); c*=1.-.85*slit; raised-=.0008*slit;`,
    },
    {
      name: 'talons',
      surface: 'horn',
      cell: 0.0036,
      thin: true,
      gloss: 0.7,
      sculpt(c) {
        c.with({ paint: 0x17120f, coat: 0 });
        claws(c, fingers, 0.023);
        claws(c, toes, 0.031, [0, -0.4, 0]);
      },
    },
    {
      name: 'trousers',
      surface: 'cloth',
      cell: 0.0078,
      gloss: 0.25,
      under: ['tunic'],
      sculpt(c, [feathers]) {
        c.with({ paint: 0x2a2a2e, coat: 0 });
        c.over(feathers, 0.011, { crease: creased });
        c.limb([[0.08, 0.8, 0], leg.knee, [0.108, 0.335, -0.024]], [0.082, 0.058, 0.039], {
          k: 0.03,
          both: true,
          joints: ['thigh.l', 'shin.l'],
        });
        c.keep(trousers, 0.007);
      },
      trim: `
        // Bound at the shin with a brass band.
        float cuff=line(p.y-.343,.008); c=mix(c,vec3(.52,.29,.075),cuff); shine+=.9*cuff; raised+=.001*cuff;
        float wrap=abs(fract((p.y+.35*abs(p.x-(p.x>0.?.108:-.108)))*34.)-.5)*step(p.y,.5);
        c*=1.-.4*smoothstep(.4,.5,wrap)*step(p.y,.5); raised+=.001*smoothstep(.0,.4,wrap)*step(p.y,.5);`,
    },
    {
      name: 'tunic',
      surface: 'cloth',
      cell: 0.0076,
      gloss: 0.35,
      sculpt(c, under) {
        const feathers = under[0],
          trousers = under[7];
        c.with({ paint: TEAL, coat: 0 });
        c.ball([0, 1.195, 0.04], [0.122, 0.17, 0.102], { joint: 'chest', k: 0.05 });
        // The skirt hangs from the hips and stands off the thighs.
        c.limb(
          [
            [0, 0.89, 0.002],
            [0, 0.6, 0.012],
          ],
          [0.112, 0.142],
          { joint: 'hips', k: 0.05 },
        );
        c.ring([0, 0.955, 0.004], [0, 1, 0], 0.128, 0.013, { joint: 'hips', k: 0.03, cut: true, squash: 1.6 });
        c.over(feathers, 0.013, { crease: hung, k: 0.02 });
        c.over(trousers, 0.007, { k: 0.02 });
        c.keep(tunic, 0.007);
      },
      trim: `${p.glsl}
        float x=abs(p.x);
        vec3 brass=vec3(.52,.29,.075);
        // Two bands of small pointed panels, like coverts, run from the shoulders to the hem.
        float mid=.062+.05*smoothstep(1.2,1.42,p.y)+.022*smoothstep(.92,.62,p.y);
        if(p.z>0.&&abs(p.y-.957)>.024){
          float across=(x-mid)/.024,on=1.-smoothstep(.96,1.,abs(across));
          float row=p.y*46.+.34*across*across,tile=fract(row);
          float leaf=smoothstep(0.,.12,tile)*(1.-.5*tile);
          float quill=1.-smoothstep(.03,.1,abs(across));
          c=mix(c,vec3(.05,.17,.17)*(.3+1.05*leaf)*(1.-.35*quill),on);
          c=mix(c,brass,on*smoothstep(.11,.05,abs(tile-.13))*.75); shine+=on*.35;
          raised+=on*.0022*leaf;
          float rail=line(abs(across)-1.08,.13); c=mix(c,brass,rail); shine+=.9*rail; raised+=.0012*rail;
        }
        // Piping along the open back and the hem.
        float gap=.052+.045*smoothstep(1.02,1.3,p.y);
        float pipe=p.z<-.012?line(x-gap-.008,.0052):0.; c=mix(c,brass,pipe); shine+=.9*pipe; raised+=.0014*pipe;
        // A sash with a brass edge above and below.
        float sash=abs(p.y-.957)-.024,on2=1.-smoothstep(-.001,.001,sash);
        c=mix(c,vec3(.085,.017,.022)*(.8+.4*soft(p*vec3(60.,700.,60.))),on2); raised+=.003*(1.-smoothstep(-.003,.001,sash));
        float edge=line(abs(p.y-.957)-.0205,.0032); c=mix(c,brass,edge); shine+=.9*edge;`,
    },
    {
      name: 'brass',
      surface: 'metal',
      cell: 0.0042,
      thin: true,
      gloss: 0.7,
      sculpt(c, under) {
        const tunic = under[8];
        c.with({ paint: BRASS, coat: 0, k: 0.0015 });
        // A ring on each upper arm, and one that closes the collar.
        const way = add(elbow, [-shoulder[0], -shoulder[1], -shoulder[2]]);
        c.ring(mix(shoulder, elbow, 0.5), way, 0.0535, 0.005, { both: true, joint: 'upper.l', squash: 1.7 });
        const throat = face(tunic, 1.392, 0, 0.002);
        for (const [i, r] of [
          [-1, 0.0085],
          [0, 0.0115],
          [1, 0.0085],
        ])
          c.ball([i * 0.017, throat[1] - 0.004 * Math.abs(i), throat[2] - 0.002 * i * i], [r, r * 1.35, 0.0045], {
            joint: 'chest',
          });
        const knot = face(tunic, 0.957, 0, 0.003);
        c.ball(knot, [0.02, 0.026, 0.006], { joint: 'hips' });
      },
    },
    {
      // Never seen: it says where the body is hidden, a little inside the edges,
      // so that feathers go on under the cloth and do not end in steps.
      name: 'lining',
      surface: 'cloth',
      cell: 0.02,
      thin: true,
      sculpt(c, under) {
        c.with({ paint: 0x101418, coat: 0 });
        c.over(under[8], -0.004);
        c.keep((x, y, z) => tunic(x, y, z) + 0.011, 0.004);
      },
    },
  ],
  eyes: [1, -1].map((side) => ({
    at: [EYE[0] * side, EYE[1], EYE[2]] as V3,
    r: 0.0215,
    look: [LOOK[0] * side, LOOK[1], LOOK[2]] as V3,
    joint: 'head',
    iris: 0xd8952a,
    white: 0x14100e,
    pupil: 'round' as const,
    size: 0.93,
    lid: 0x54434d,
    open: [0.72, 0.44] as const,
  })),
  stance: p.stance({
    'upper.l': [-0.1, 0, 0.06],
    'fore.l': [-1.25, 0, -0.55],
    'upper.r': [0.08, 0, 0],
    'fore.r': [-0.3, 0, 0],
    chest: [0.05, 0.05, 0],
    neck: [0.17, 0, 0],
    head: [-0.17, -0.1, 0],
    ...stride('l', -0.026),
    ...stride('r', 0.03),
  }),
  idle: [
    ...standing(4.1),
    // The brows go up and the head tips: a greeting without a mouth that can smile.
    { joint: 'brow.l', move: [0.001, 0.0045, 0], turn: [0, 0, 0.09], every: 6.9, sudden: true },
    { joint: 'brow.r', move: [-0.001, 0.0045, 0], turn: [0, 0, -0.09], every: 6.9, sudden: true },
    { joint: 'head', turn: [0.05, -0.08, -0.2], every: 8.3, from: 0.5, sudden: true },
    { joint: 'tail', turn: [0.12, 0, 0.05], every: 5.7, from: 0.3, sudden: true },
    { joint: 'fore.l', turn: [0.04, 0, 0.03], every: 7.2 },
    { joint: 'hand.l', turn: [0.07, 0, 0], every: 5.1 },
  ],
  views: [
    { label: 'Face', pose: [0, 1.6, 0.03, 0.62, 1.42, 0.62] },
    { label: 'Ridge', pose: [0, 1.28, -0.06, 2.75, 1.35, 1.25] },
    { label: 'Hands', pose: [0.08, 1.05, 0.12, 0.3, 1.35, 0.9] },
  ],
};
