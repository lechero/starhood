import { claws, standing, type Tip } from '../../life/anatomy';
import type { Body, Rgb } from '../../life/body';
import { add, type Solid, type V3 } from '../../life/clay';
import { folds, noise } from '../../life/cloth';
import { mixed, step } from '../../life/paint';
import {
  about,
  armhole,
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
  plumed,
  plates,
  quills,
  rings,
  round,
  scaled,
  stride,
} from './bird';

// The Knuknu, bird people of the United Systems and among its founders. The
// story gives them beaks (ch 3, 27:05), a laugh that echoes in the beak (ch 21,
// 4:00:25) and no ridge on the back, else almost the body of the Oan (ch 13,
// 2:00:55). Book two adds feathers on the arms (ch 36, 7:07:59) and a suit that
// fits a human as well (ch 21, 4:10:58), so 1.7 m is our reading. Ours too are
// the plumage and its colors, the crest, the tail, the raised heel, the wide
// throat and the clothes: a padded field vest with a medic's pouches, since
// their medics are famous (ch 30, 6:16:15).
const PALE = 0xe6d9bd,
  BLUE = 0x4f7ea6,
  SKIN = 0x5b919e,
  LEG = 0x5f6d79;
let fingers: Tip[] = [],
  toes: Tip[] = [];
const petrol: Rgb = [0.01, 0.07, 0.1],
  blue: Rgb = [0.06, 0.185, 0.33],
  cream: Rgb = [0.74, 0.62, 0.44],
  marigold: Rgb = [0.7, 0.23, 0.025];
const off = about(EYE, LOOK),
  sleeve = armhole();

/** The vest leaves the arms, the throat and the tail free, and hangs over the hips in two tails. */
const vest: Solid = (x, y, z) =>
  Math.max(
    (0.775 + 0.24 * Math.abs(x) * step(-0.05, 0.02, z) + 0.225 * step(0.01, -0.085, z) - y) * 0.45,
    sleeve(x, y, z),
    0.1 - Math.hypot(x * 0.95, (y - 1.435) * 0.9, z - 0.035),
    y - 1.42,
  );
const breeches: Solid = (x, y, z) =>
  Math.max(
    (y - 0.905 + 0.075 * step(0.075, 0.02, Math.abs(x)) * step(-0.04, -0.09, z)) * 0.6,
    0.322 - y,
    Math.abs(x) - 0.2,
  );
const creased = folds(0.009, 0.04, [
  { at: [leg.knee[0], leg.knee[1], -0.02], reach: 0.14, run: [1, 0.2, 0] },
  { at: [leg.knee[0], leg.knee[1] - 0.09, 0.05], reach: 0.12, run: [1, -0.2, 0], deep: 1.1 },
  { at: [0.05, 0.82, 0.06], reach: 0.13, run: [1, 0.6, 0] },
  { at: [0.06, 0.8, -0.07], reach: 0.13, run: [1, -0.4, 0] },
]);
const quilted = folds(0.005, 0.05, [
  { at: [0.12, 1.02, 0], reach: 0.14, run: [1, 0.2, 0.4] },
  { at: [0.1, 1.24, 0.06], reach: 0.1, run: [0.8, 0.6, 0], deep: 0.7 },
]);

export const knuknu: Body = {
  height: H,
  box: { lo: [-0.62, 0, -0.26], hi: [0.62, H, 0.26] },
  joints,
  layers: [
    {
      name: 'feathers',
      surface: 'feathers',
      cell: 0.0082,
      coat: 0.046,
      lie: 0.95,
      gloss: 0.5,
      under: ['breeches', 'lining'],
      fine: [{ lo: [-0.1, 1.5, -0.12], hi: [0.1, H + 0.02, 0.13], cell: 0.0042 }],
      sculpt(c) {
        plumed(c, { body: PALE, arm: BLUE, leg: BLUE });
        // A wide throat, where a laugh echoes.
        head(c, BLUE, [0.052, 0.046, 0.05]);
      },
      tint(q, n, _, coat) {
        const [x, y, z] = q,
          side = Math.abs(x);
        const patch = noise(x * 60, y * 60, z * 60);
        let to: Rgb;
        if (y > 1.44) {
          // A dark cap, a pale cheek, a stroke through the eye and a throat like embers.
          const cap = step(-0.012, 0.012, y - (1.641 - 0.5 * Math.max(0, -0.01 - z)) + 0.008 * patch);
          to = mixed(cream, petrol, cap);
          const back = step(-0.03, -0.055, z + 0.35 * (y - 1.6));
          to = mixed(to, mixed(petrol, blue, step(1.62, 1.5, y)), back);
          const stroke = step(0.012, 0.005, Math.abs(y - 1.628 - 0.12 * (z - 0.05))) * step(0.03, 0.045, side);
          to = mixed(to, petrol, stroke * (1 - back));
          const throat = step(1.587, 1.572, y - 0.1 * z) * step(-0.035, -0.005, z);
          to = mixed(to, marigold, throat * step(1.485, 1.51, y));
          to = mixed(to, petrol, step(1.505, 1.488, y) * step(-0.06, 0, z));
        } else {
          const arm = p.onArm(x, y) ?? -1;
          const front = step(-0.02, 0.03, z) * step(0.16, 0.11, side);
          to = mixed(mixed(petrol, blue, 0.25 + 0.75 * step(1.42, 1.25, y)), cream, front * step(1.44, 1.415, y));
          if (arm > 0) to = mixed(petrol, blue, step(0.02, 0.2, arm + 0.05 * patch));
          if (y < 0.7) to = mixed(blue, cream, 0.8 * step(0.5, 0.32, y + 0.04 * patch));
        }
        const wear = 0.86 + 0.3 * patch;
        // Tiny feathers at the beak, longer ones down the neck, and none about the eye.
        if (y > 1.4)
          coat =
            (0.12 + 0.34 * step(0.05, 0.25, Math.hypot(x, y - 1.605, z - 0.08))) * step(0.0235, 0.0265, off(x, y, z));
        return { color: [to[0] * wear, to[1] * wear, to[2] * wear], coat, shine: 0.22 * step(0.2, 0.05, to[0]) };
      },
    },
    {
      name: 'crest',
      surface: 'feathers',
      cell: 0.004,
      coat: 0.085,
      lie: 0.84,
      thin: true,
      gloss: 0.15,
      sculpt(c) {
        c.with({ paint: 0x174a5c, joint: 'crest', k: 0.004 });
        for (const x of [-0.012, 0, 0.012])
          for (let i = 0; i < 6; i++) {
            const at = (n: number): V3 => {
              const z = 0.058 - 0.0185 * n;
              return [
                x * (1 - 0.04 * n),
                1.6905 - 8.2 * (z - 0.004) ** 2 - 1.6 * x * Math.abs(x) * 6 * Math.sign(x),
                z,
              ];
            };
            c.limb([at(i), at(i + 1)], [0.0072, 0.0072], {
              coat: [0.42, 0.6, 0.78, 0.92, 1, 1][i] * (x ? 0.86 : 1),
              flow: [x * 5, 0.05, -1],
            });
          }
      },
      tint: (q, n, color, coat) => ({ color, shine: 0.18, coat: n[1] > 0.8 && Math.abs(n[0]) < 0.4 ? coat : 0 }),
      trim: `
        #ifdef LOOSE
        c=mix(c,vec3(.7,.23,.025),smoothstep(.72,.8,vLeaf.y)*.9);
        #endif`,
    },
    {
      name: 'quills',
      surface: 'feathers',
      cell: 0.0042,
      coat: 0.235,
      lie: 0.985,
      sag: 0.03,
      thin: true,
      gloss: 0.6,
      sculpt: (c) => quills(c, { long: 0x1c2b52, short: 0x3f719c, tail: 0x1c2b52 }),
      tint: (q, n, color, coat) => ({ color, shine: 0.5, coat: grows(q, n) ? coat : 0 }),
      trim: `
        #ifdef LOOSE
        // A pale bar and a pale tip.
        float bar=max(.45*smoothstep(.022,.012,abs(vLeaf.y-.7)),smoothstep(.945,.965,vLeaf.y));
        c=mix(c,vec3(.55,.52,.45),bar*step(.55,vFeel.y));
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
        eyeSkin(c, feathers);
        // The soft base of the beak, with the nostrils in it.
        c.solid(
          round(
            loft([
              [0.052, 0.0252, 1.634, 1.599, 1.587],
              [0.085, 0.0246, 1.6325, 1.598, 1.59],
              [0.108, 0.0208, 1.6255, 1.601, 1.5985],
            ]),
            0.0022,
          ),
          { k: 0.003 },
        );
        // Where the two halves meet, soft skin runs back into the cheek.
        c.limb(
          [
            [0.0225, 1.592, 0.092],
            [0.03, 1.5905, 0.072],
            [0.0445, 1.594, 0.05],
          ],
          [0.0042, 0.0056, 0.0035],
          { both: true, k: 0.006 },
        );
        c.ball([0.0195, 1.6145, 0.1015], [0.005, 0.003, 0.0068], {
          both: true,
          cut: true,
          k: 0.002,
          turn: [0.25, 0.3, 0],
        });
      },
      tint(q, _, color) {
        const crease = noise(q[0] * 500, q[1] * 500, q[2] * 500),
          v = 0.7 + 0.45 * crease;
        return { color: [color[0] * v, color[1] * v, color[2] * v], shine: 0.1 };
      },
      trim: `
${rings}`,
    },
    {
      name: 'beak',
      surface: 'horn',
      cell: 0.0029,
      gloss: 0.7,
      sculpt(c) {
        c.with({ paint: 0x39424c, coat: 0, joint: 'head', flow: [0, -0.2, 1] });
        c.solid(
          loft(
            [
              [0.05, 0.0245, 1.633, 1.599, 1.5935],
              [0.092, 0.0236, 1.6305, 1.5975, 1.591],
              [0.122, 0.0186, 1.622, 1.594, 1.5885],
              [0.152, 0.0124, 1.6085, 1.5885, 1.583],
              [0.174, 0.0068, 1.5925, 1.58, 1.573],
              [0.187, 0.0024, 1.5755, 1.5695, 1.561],
            ],
            1.8,
          ),
          { k: 0.001 },
        );
        c.solid(
          loft([
            [0.045, 0.0222, 1.597, 1.585, 1.564],
            [0.092, 0.0216, 1.5955, 1.584, 1.5625],
            [0.122, 0.0168, 1.593, 1.5815, 1.564],
            [0.152, 0.0106, 1.587, 1.578, 1.5675],
            [0.168, 0.0036, 1.582, 1.5755, 1.571],
          ]),
          { k: 0.0035 },
        );
        c.ball([0.0172, 1.616, 0.106], [0.004, 0.0028, 0.0065], {
          both: true,
          cut: true,
          k: 0.002,
          turn: [0.25, 0.3, 0],
        });
      },
      trim: `
        // Warm at the root and dark at the tip, with the line where it opens.
        float along=smoothstep(.095,.165,p.z+.25*(p.y-1.6));
        c=mix(vec3(.42,.27,.13),vec3(.03,.035,.042),along*.95);
        c*=smoothstep(.004,.0075,length(vec3(abs(p.x),p.yz)-vec3(.0185,1.6145,.1015)));
        float gape=1.5922-smoothstep(.09,.158,p.z)*.0092;
        float slit=line(p.y-gape,.0013)*step(.06,p.z)*step(p.z,.152); c*=1.-.85*slit; raised-=.0008*slit;`,
    },
    {
      name: 'claws',
      surface: 'horn',
      cell: 0.0036,
      thin: true,
      sculpt(c) {
        c.with({ paint: 0x23262b, coat: 0 });
        claws(c, fingers, 0.012);
        claws(c, toes, 0.024);
      },
    },
    {
      name: 'breeches',
      surface: 'cloth',
      cell: 0.0078,
      gloss: 0.25,
      under: ['vest'],
      sculpt(c, [feathers]) {
        c.with({ paint: 0x222e3b, coat: 0 });
        c.over(feathers, 0.012, { crease: creased });
        c.limb([[0.08, 0.8, 0], leg.knee, [0.108, 0.335, -0.024]], [0.084, 0.06, 0.04], {
          k: 0.03,
          both: true,
          joints: ['thigh.l', 'shin.l'],
        });
        c.keep(breeches, 0.007);
      },
      trim: `
        float side=line(p.z-.02,.0016)*step(.09,abs(p.x)); c*=1.-.5*side; raised-=.0009*side;
        float cuff=line(p.y-.35,.0022); c*=1.-.5*cuff; raised-=.0009*cuff;
        // A padded panel on each knee, and a pocket on the left thigh.
        vec2 k=vec2(abs(p.x)-.105,p.y-.565);
        float pad=max(abs(k.x)-.047+.12*max(0.,-k.y),abs(k.y)-.085),in_=(1.-smoothstep(-.002,.001,pad))*step(.02,p.z);
        float rib=abs(fract(k.y*36.)-.5);
        c*=1.+.35*in_; c*=1.-.4*in_*smoothstep(.42,.5,rib); raised+=.002*in_*(1.-smoothstep(.2,.5,rib));
        vec2 t=vec2(p.z-.005,p.y-.74);
        float pocket=max(abs(t.x)-.04,abs(t.y)-.05),on=step(.09,p.x);
        float rim=(line(pocket,.002)+line(t.y-.03,.002)*step(pocket,0.))*on; c*=1.-.5*min(rim,1.); raised+=.0012*on*(1.-smoothstep(-.002,.001,pocket));`,
    },
    {
      name: 'vest',
      surface: 'cloth',
      cell: 0.0076,
      gloss: 0.35,
      sculpt(c, under) {
        const feathers = under[0],
          breeches = under[7];
        c.with({ paint: 0x3a5064, coat: 0 });
        // A deep breast above the belt, which draws it in.
        c.ball([0, 1.195, 0.044], [0.126, 0.17, 0.106], { joint: 'chest', k: 0.05 });
        c.ball([0.075, 1.12, 0.018], [0.06, 0.16, 0.086], { joint: 'chest', k: 0.05, both: true });
        c.ball([0, 0.87, -0.002], [0.126, 0.13, 0.1], { joint: 'hips', k: 0.05 });
        c.ring([0, 0.94, 0.004], [0, 1, 0], 0.13, 0.014, { joint: 'hips', k: 0.03, cut: true, squash: 1.5 });
        c.over(feathers, 0.015, { crease: quilted, k: 0.03 });
        c.over(breeches, 0.006, { k: 0.02 });
        c.keep(vest, 0.008);
      },
      trim: `${p.glsl}
        // Padded in bands on the flanks, smooth in front, and closed off the middle.
        float x=abs(p.x);
        float bands=abs(fract((p.y-.02*sin(p.z*20.))*26.)-.5);
        float flank=smoothstep(.078,.086,x)*step(p.y,1.215);
        c*=1.-.45*flank*smoothstep(.42,.5,bands); raised+=.0022*flank*(1.-smoothstep(.2,.5,bands));
        float seam=line(x-.081,.002)*step(p.y,1.215); c*=1.-.55*seam; raised-=.001*seam;
        // A lighter panel over the shoulders, stitched along its edge.
        float low=p.z>0.?1.232+.42*max(0.,.095-x):1.21+.3*max(0.,x-.02);
        float at=p.y-low; if(p.z>0.)at=min(at,(abs(p.x-.022)-.03)*.9);
        float on=smoothstep(0.,.0016,at);
        c=mix(c,vec3(.17,.255,.33),on); raised+=.0024*smoothstep(0.,.003,at); shine+=.25*on;
        float edge=line(at-.0035,.0028); c=mix(c,vec3(.45,.62,.72),edge*.8);
        float thread=line(at-.0105,.0013)*step(.35,fract((p.x+p.z)*130.)); c*=1.-.45*thread;
        if(p.z>0.){ float shut=line(p.x-.022,.0035); c*=1.-.6*shut; raised-=.0015*shut; }
        // The belt runs down to the left in front, and up behind out of the way of the tail.
        float belt=abs(p.y-.935+.1*p.x-.085*smoothstep(-.02,-.08,p.z))-.0155,strap=1.-smoothstep(-.0008,.0008,belt);
        c=mix(c,vec3(.028,.019,.014)*(.75+.5*soft(p*vec3(300.,900.,300.))),strap);
        c*=1.-.4*line(belt+.0035,.0012)*strap; raised+=.0034*(1.-smoothstep(-.0025,.001,belt)); shine+=.7*strap;`,
    },
    {
      name: 'pouches',
      surface: 'hide',
      cell: 0.0052,
      gloss: 0.4,
      thin: true,
      sculpt(c, under) {
        const vest = under[8];
        c.with({ coat: 0, joint: 'hips', k: 0.0015 });
        // What a medic needs at hand.
        for (const [angle, w, h] of [
          [0.98, 0.034, 0.044],
          [1.62, 0.028, 0.036],
          [-1.05, 0.031, 0.036],
        ]) {
          const at = face(vest, 0.918 - 0.1 * 0.13 * Math.sin(angle), angle, 0.013),
            turn: V3 = [0, angle, 0];
          c.box([at[0], at[1] - 0.022, at[2]], [w, h, 0.019], 0.009, { turn, paint: 0x2c3946 });
          c.box([at[0], at[1] + 0.006, at[2]], [w + 0.0025, h * 0.46, 0.0225], 0.007, { turn, paint: 0x3b4c5b });
          c.ball(add(at, [0.024 * Math.sin(angle), -0.007, 0.024 * Math.cos(angle)]), [0.0048, 0.0048, 0.0048], {
            paint: 0x9aa6b0,
          });
        }
      },
    },
    {
      name: 'metal',
      surface: 'metal',
      cell: 0.0036,
      gloss: 0.55,
      thin: true,
      sculpt(c, under) {
        const vest = under[8];
        c.with({ paint: 0xaeb9c2, coat: 0, joint: 'chest', k: 0.0012 });
        // Clasps down the front, and a buckle.
        for (const y of [1.262, 1.19, 1.118, 1.046]) {
          const at = face(vest, y, 0.15, 0.001);
          c.box([0.022, y, at[2]], [0.013, 0.005, 0.0035], 0.0025, { turn: [(y - 1.17) * -1.4, 0.12, 0] });
        }
        const buckle = face(vest, 0.933, 0.08, 0.003);
        c.box(buckle, [0.021, 0.0185, 0.0045], 0.005, { joint: 'hips', turn: [0, 0.08, -0.1] });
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
        c.keep((x, y, z) => vest(x, y, z) + 0.011, 0.004);
      },
    },
  ],
  eyes: [1, -1].map((side) => ({
    at: [EYE[0] * side, EYE[1], EYE[2]] as V3,
    r: 0.0215,
    look: [0.84 * side, 0.03, 0.54] as V3,
    joint: 'head',
    iris: 0x431705,
    white: 0x14100e,
    pupil: 'round' as const,
    size: 0.95,
    lid: 0x568a97,
    open: [0.76, 0.8] as const,
  })),
  stance: p.stance({
    'upper.l': [0.06, 0, 0],
    'fore.l': [-0.35, 0, 0],
    'upper.r': [-0.05, 0, 0],
    'fore.r': [-0.75, 0.1, 0],
    chest: [0.05, 0, 0],
    neck: [0.17, 0, 0],
    head: [-0.17, 0.12, 0],
    ...stride('l', 0.032),
    ...stride('r', -0.028),
  }),
  idle: [
    ...standing(3.9),
    // A quick tilt of the head, as birds do, a lift of the crest and a stir of the tail.
    { joint: 'head', turn: [0.03, 0.12, 0.34], every: 7.7, sudden: true },
    { joint: 'crest', turn: [0.16, 0, 0], every: 9.1, from: 0.4, sudden: true },
    { joint: 'throat', swell: [0.05, 0.03, 0.09], every: 3.9, from: 0.2 },
    { joint: 'tail', turn: [0.12, 0, 0], every: 6.3, from: 0.6, sudden: true },
    { joint: 'fore.r', turn: [0.05, 0, 0.03], every: 6.8 },
  ],
  views: [
    { label: 'Face', pose: [0, 1.6, 0.03, 0.62, 1.42, 0.62] },
    { label: 'Arms', pose: [0.2, 0.95, 0.04, 0.95, 1.4, 1.0] },
    { label: 'Feet', pose: [0.05, 0.2, 0.0, 0.8, 1.25, 1.1] },
    { label: 'Tail', pose: [0, 0.98, -0.08, 2.55, 1.3, 1.25] },
  ],
};
