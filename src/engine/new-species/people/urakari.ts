import { claws, person, standing, type Tip } from '../../life/anatomy';
import type { Body, Rgb } from '../../life/body';
import type { Solid, V3 } from '../../life/clay';
import { folds } from '../../life/cloth';
import { mixed, step } from '../../life/paint';

// The Urakari: scaled reptiles that stand upright, without a tail, and 1.6 m
// tall (ch 1, 0:25). This one wears Uleena's colors, brown and green (ch 17,
// 2:50:03). The head, the hands and the clothes are ours.
const H = 1.6;
const p = person({
  height: H,
  shoulders: 0.096,
  hips: 0.047,
  bulk: 0.6,
  carved: 0.2,
  waist: 0.86,
  neck: 1.12,
  hand: 1.1,
  fingers: 3,
  foot: 1.12,
});
const BROWN = 0x6f4a26,
  GREEN = 0x4e7a34,
  THROAT = 0xc9b27a;
let fingers: Tip[] = [],
  toes: Tip[] = [];

const brown: Rgb = [0.16, 0.069, 0.02],
  green: Rgb = [0.067, 0.175, 0.03],
  pale: Rgb = [0.56, 0.43, 0.2];

const { shoulder, elbow, hip, knee, ankle } = p.at;
/** The tunic reaches from the throat to the thighs, and to the elbows. */
const tunic: Solid = (x, y, z) => Math.max(y - 0.858 * H + 0.1 * z, 0.445 * H - y, (p.onArm(x, y) ?? 0) - 0.235);
/** The trousers end above the ankles, and leave out the hands beside them. */
const trousers: Solid = (x, y) => Math.max(y - 0.535 * H, 0.085 * H - y, Math.abs(x) - 0.19);
const draped = folds(0.0085, 0.042, [
  { at: elbow, reach: 0.14, run: [0.75, 0.8, 0.3] },
  { at: [shoulder[0] * 0.72, shoulder[1] - 0.09, 0.03], reach: 0.13, run: [0.8, 0.75, 0] },
  { at: [0.05, 0.6 * H, 0.05], reach: 0.17, run: [1, 0.25, 0], deep: 0.8 },
  { at: [0.05, 0.6 * H, -0.06], reach: 0.17, run: [1, 0.3, 0] },
  { at: [0.07, 0.48 * H, 0], reach: 0.13, run: [0.1, 1, 0], deep: 0.7 },
]);
const creased = folds(0.009, 0.04, [
  { at: [knee[0], knee[1], -0.03], reach: 0.13, run: [1, 0.2, 0] },
  { at: [knee[0], knee[1] - 0.02, 0.05], reach: 0.1, run: [1, -0.3, 0], deep: 0.6 },
  { at: [ankle[0], ankle[1] + 0.09, 0], reach: 0.13, run: [1, 0.15, 0], deep: 1.2 },
  { at: [hip[0] * 0.6, hip[1] - 0.06, 0.05], reach: 0.13, run: [1, 0.6, 0] },
]);

export const urakari: Body = {
  height: H,
  box: { lo: [-0.6, 0, -0.22], hi: [0.6, H, 0.3] },
  joints: p.joints,
  layers: [
    {
      name: 'skin',
      surface: 'scales',
      cell: 0.0072,
      grain: 0.0085,
      gloss: 0.55,
      under: ['tunic', 'trousers'],
      fine: [{ lo: [-0.13, 1.36, -0.14], hi: [0.13, H + 0.02, 0.21], cell: 0.0034 }],
      sculpt(c) {
        c.with({ paint: BROWN, coat: 0 });
        p.torso(c);
        p.arms(c);
        p.legs(c);
        fingers = p.hands(c);
        toes = p.feet(c, {}, 3);
        const on = { joint: 'head', flow: [0, 0, -1] as V3 };
        // Skull, muzzle and jaw.
        c.ball([0, 1.508, -0.018], [0.068, 0.074, 0.086], { ...on, k: 0.03 });
        c.limb(
          [
            [0, 1.5, 0.03],
            [0, 1.473, 0.122],
          ],
          [0.055, 0.032],
          { ...on, k: 0.03 },
        );
        c.ball([0, 1.474, 0.09], [0.052, 0.028, 0.066], { ...on, k: 0.018 });
        c.ball([0, 1.441, 0.062], [0.048, 0.024, 0.078], { ...on, k: 0.014, paint: THROAT });
        c.ball([0.047, 1.463, 0.006], [0.026, 0.04, 0.042], { ...on, k: 0.02, both: true });
        // The throat hangs a little loose.
        c.ball([0, 1.408, 0.03], [0.036, 0.044, 0.04], { joint: 'neck', k: 0.03, paint: THROAT });
        // Brows, and a ridge down the muzzle.
        c.limb(
          [
            [0.021, 1.537, 0.074],
            [0.054, 1.545, 0.043],
            [0.066, 1.529, 0.004],
          ],
          [0.0105, 0.0135, 0.009],
          { ...on, k: 0.012, both: true },
        );
        c.limb(
          [
            [0, 1.535, 0.05],
            [0, 1.499, 0.13],
          ],
          [0.013, 0.0095],
          { ...on, k: 0.016 },
        );
        // Sockets, nostrils, the ears without a shell and the long mouth.
        c.ball([0.0535, 1.514, 0.055], [0.0215, 0.0195, 0.0215], { ...on, k: 0.008, cut: true, both: true });
        c.ball([0.0145, 1.486, 0.1515], [0.0042, 0.0034, 0.006], {
          ...on,
          k: 0.003,
          cut: true,
          both: true,
          turn: [0.3, 0.5, 0],
        });
        c.ball([0.072, 1.484, -0.03], [0.006, 0.013, 0.011], { ...on, k: 0.006, cut: true, both: true });
        c.limb(
          [
            [0, 1.4585, 0.158],
            [0.024, 1.4575, 0.147],
            [0.045, 1.4555, 0.1],
            [0.0545, 1.4575, 0.05],
            [0.064, 1.467, 0.018],
          ],
          [0.0021, 0.0023, 0.0025, 0.0026, 0.0018],
          { ...on, k: 0.004, cut: true, both: true },
        );
        // A crest of larger scales from the brow down the nape.
        for (let i = 0; i < 9; i++) {
          const t = i / 8,
            a = 0.35 + t * 2.1,
            r = 0.0118 - 0.0045 * Math.abs(t - 0.35);
          const y = 1.506 + 0.076 * Math.cos(a - 0.25),
            z = -0.018 - 0.088 * Math.sin(a - 0.25);
          c.ball([0, y, z], [r * 0.62, r * 1.25, r * 1.2], {
            ...on,
            k: 0.005,
            turn: [-a, 0, 0],
            joint: t > 0.75 ? 'neck' : 'head',
            paint: GREEN,
          });
          if (i < 7)
            c.ball([0.02 + 0.005 * t, y - 0.005, z + 0.002], [r * 0.55, r * 0.85, r], {
              ...on,
              k: 0.005,
              turn: [-a, 0, 0],
              both: true,
              paint: GREEN,
            });
        }
      },
      tint(q, n, color) {
        const [x, y, z] = q;
        // Green over brown in broken bands, pale under the jaw and on the palms.
        const wave =
          Math.sin(y * 34 + 2.2 * Math.sin(x * 17 + 1) + 1.7 * Math.sin(z * 21)) + 0.7 * Math.sin(y * 71 + x * 40);
        const back = step(-0.2, 0.75, -n[2] * 0.8 + n[1] * 0.45 + Math.abs(n[0]) * 0.35);
        let to = mixed(brown, green, step(-0.35, 0.55, wave) * (0.35 + 0.65 * back));
        to = mixed(to, pale, step(0.05, 0.24, color[2] - 0.02) * 0.75);
        if (y > 1.36 && y < 1.475) to = mixed(to, pale, step(0.25, -0.65, n[1]) * 0.8);
        // A dark stroke behind the eye.
        const stroke =
          step(0.014, 0.004, Math.abs(y - (1.512 + (z - 0.03) * 0.12))) *
          step(0.045, 0.03, z) *
          step(-0.05, -0.02, z) *
          step(0.04, 0.05, Math.abs(x));
        to = mixed(to, [0.02, 0.018, 0.01], stroke * 0.8);
        return { color: to, shine: 0 };
      },
    },
    {
      name: 'claws',
      surface: 'horn',
      cell: 0.0034,
      thin: true,
      sculpt(c) {
        c.with({ paint: 0x2b2119, coat: 0 });
        claws(c, fingers, 0.017);
        claws(c, toes, 0.024);
      },
    },
    {
      name: 'trousers',
      surface: 'cloth',
      cell: 0.0074,
      gloss: 0.25,
      under: ['tunic'],
      sculpt(c, [skin]) {
        c.with({ paint: 0x2a2c31, coat: 0 });
        c.over(skin, 0.0085, { crease: creased });
        c.limb([[hip[0] * 0.9, 0.44 * H, -0.004], knee, [ankle[0], 0.11 * H, -0.012]], [0.062, 0.054, 0.047], {
          k: 0.03,
          both: true,
          joints: ['thigh.l', 'shin.l'],
        });
        c.keep(trousers, 0.007);
      },
      trim: `float side=p.x>0.?p.z-.004:p.z-.004; float s=line(side,.0016)*step(.05,abs(p.x)); c*=1.-.55*s; raised-=.0009*s;`,
    },
    {
      name: 'tunic',
      surface: 'cloth',
      cell: 0.0068,
      gloss: 0.3,
      sculpt(c, [skin, , trousers]) {
        c.with({ paint: 0x1c464c, coat: 0 });
        c.over(skin, 0.009, { crease: draped });
        c.over(trousers, 0.007, { k: 0.02 });
        // It hangs from the chest and stands off the waist and the hips.
        c.ball([0, 0.7 * H, 0], [0.128, 0.2, 0.094], { joint: 'chest', k: 0.05 });
        c.ball([0, 0.505 * H, -0.002], [0.122, 0.16, 0.098], { joint: 'hips', k: 0.05 });
        c.ring([0, 0.533 * H, 0], [0, 1, 0], 0.124, 0.014, { joint: 'hips', k: 0.03, cut: true, squash: 1.4 });
        c.keep(tunic, 0.007);
      },
      trim: `${p.glsl}
        // A panel that closes over the chest, its edge in brass, and a broad hem.
        float seam=p.x+.05-(p.y-1.25)*.34;
        bool yoke=arm_<.075&&p.y>1.2;
        if(p.z>0.&&p.y>.85&&abs(p.x)<.15&&!yoke){
          c*=seam>0.?1.18:1.;
          float edge=line(seam,.006); c=mix(c,vec3(.52,.29,.075),edge); shine+=.9*edge; raised+=.0011*edge+.0008*smoothstep(0.,.002,seam);
          c*=1.-.5*line(seam-.009,.0014)*step(.5,fract(p.y*170.));
        }
        float hem=min(abs(p.y-.728),onArm?abs(arm_-.225):9.);
        float band=line(hem,.0055); c=mix(c,vec3(.52,.29,.075),band); shine+=.9*band; raised+=.0009*band;
// Rows of small panels on the shoulders, each over the next.
        if(yoke){
          float row=(.075-arm_)*48.,at=p.z*40.+.5*mod(floor(row),2.);
          vec2 q=vec2(fract(at)-.5,fract(row)); float edge=q.y-3.2*q.x*q.x*.28;
          float scale=smoothstep(0.,.1,edge)*(1.-.55*edge);
          float in_=(1.-smoothstep(.071,.075,arm_));
          c=mix(c,vec3(.04,.115,.125)*(.35+.9*scale),in_); raised+=.0016*scale*in_; shine+=.25*scale*in_;
        }`,
    },
    {
      name: 'collar',
      surface: 'cloth',
      cell: 0.005,
      gloss: 0.35,
      thin: true,
      sculpt(c, [skin]) {
        c.with({ paint: 0x163940, coat: 0 });
        c.over(skin, 0.0125, { joint: 'neck' });
        c.keep((_, y, z) => Math.abs(y - 0.866 * H + 0.13 * z) - 0.021, 0.007);
      },
      trim: `float band=line(p.y+.13*p.z-1.4015,.005); c=mix(c,vec3(.52,.29,.075),band); shine+=.9*band; raised+=.0008*band;`,
    },
    {
      name: 'badge',
      surface: 'metal',
      cell: 0.0036,
      thin: true,
      gloss: 0.7,
      sculpt(c) {
        // Overlapping panels, like scales: their mark on a shared ship.
        c.with({ paint: 0xd2a550, coat: 0, joint: 'chest', k: 0.0015 });
        for (let i = 0; i < 4; i++)
          c.box([0.052 + 0.011 * i, 0.775 * H - 0.004 * i, 0.079 - 0.0035 * i], [0.0085, 0.012, 0.0028], 0.0025, {
            turn: [-0.2, 0.42, 0.5],
          });
        c.box([0, 0.531 * H, 0.082], [0.02, 0.013, 0.005], 0.004, { joint: 'hips' });
      },
    },
    {
      name: 'belt',
      surface: 'hide',
      cell: 0.006,
      thin: true,
      gloss: 0.55,
      sculpt(c, under) {
        const cloth = under[3];
        c.with({ paint: 0x33241a, coat: 0 });
        c.over(cloth, 0.0055);
        c.keep((_, y) => Math.abs(y - 0.533 * H) - 0.017, 0.005);
        c.box([0.1, 0.505 * H, 0.02], [0.012, 0.03, 0.028], 0.009, { joint: 'hips', k: 0.004 });
      },
    },
  ],
  eyes: [1, -1].map((side) => ({
    at: [0.0475 * side, 1.5135, 0.0525] as V3,
    r: 0.0212,
    look: [0.52 * side, 0.02, 0.85] as V3,
    joint: 'head',
    iris: 0xe2a32c,
    white: 0x3a2a12,
    pupil: 'slit' as const,
    size: 0.62,
    lid: 0x59431f,
    open: [0.66, 0.74] as const,
  })),
  stance: p.stance({
    'upper.l': [0.05, 0, 0],
    'fore.l': [-0.22, 0, 0],
    'upper.r': [-0.08, 0, 0],
    'fore.r': [-0.42, 0.1, 0],
    head: [0.02, 0.1, 0],
  }),
  idle: standing(5.2),
  views: [
    { label: 'Face', pose: [0, 1.485, 0.03, 0.62, 1.42, 0.62] },
    { label: 'Scales', pose: [0, 1.45, -0.03, 2.35, 1.2, 0.62] },
    { label: 'Hands', pose: [0.2, 0.74, 0.04, 0.85, 1.3, 0.66] },
  ],
};
