import { person, standing, type Tip } from '../../life/anatomy';
import type { Body, Rgb } from '../../life/body';
import { add, times, unit, type Clay, type Look, type Solid, type V3 } from '../../life/clay';
import { folds, noise } from '../../life/cloth';
import { mixed, step } from '../../life/paint';
import { seat } from './bird';

// The Mdkpnz: humanoid, with four eyes and two mouths, one for food and one
// that lets out air, and they speak with both (ch 13, 2:00:06). Sacs on the
// chest hold digestive fluid and are never covered, and to stare at them is
// rude (ch 13, 2:00:15). The story says no more. Ours: the height, the soft
// damp skin and its colors, where the eyes and the mouths sit, the grinding
// plates, the row of small sacs under the collarbones, and the clothes.
const H = 1.7;
const p = person({
  height: H,
  shoulders: 0.103,
  hips: 0.05,
  bulk: 0.72,
  carved: 0.25,
  waist: 0.92,
  neck: 1.04,
  arm: 1.03,
  hand: 1.12,
  fingers: 4,
  foot: 1.1,
});
const { shoulder, elbow, hip, knee, ankle } = p.at;
const SKIN = 0xb7a35c,
  PALE = 0xdccf9c;
const khaki: Rgb = [0.27, 0.225, 0.085],
  cream: Rgb = [0.63, 0.53, 0.33],
  plum: Rgb = [0.062, 0.03, 0.038],
  rose: Rgb = [0.4, 0.135, 0.1];

/** The front of a body at a place across it and up. */
function front(c: Clay, x: number, y: number): number {
  let z = 0.25;
  for (let i = 0; i < 40; i++) {
    const d = c.at(x, y, z);
    if (d < 0.0004) break;
    z -= d * 0.8;
  }
  return z;
}
// The large eyes look ahead, the small ones out and up, along one furrow.
const NEAR: V3 = [0.0335, 1.6, 0.0605],
  FAR: V3 = [0.0538, 1.638, 0.0302];
const NEAR_LOOK: V3 = [0.33, -0.02, 0.94],
  FAR_LOOK: V3 = [0.82, 0.1, 0.56];
/** Which way the lids face: as the head does there, a little further out than the gaze. */
const NEAR_LID: V3 = [0.48, 0.04, 0.87],
  FAR_LID: V3 = [0.9, 0.04, 0.43];
/** The two mouths, by how high they sit. */
const AIR = 1.5575,
  FOOD = 1.5165;
/** The parting of the wide mouth: how high it is at a place across the face. */
const parting = (x: number) => FOOD + 1.6 * x * x;

/** The sacs: across, up, and size. A garland under the collarbones that runs down to the stomach. */
const sacs: readonly (readonly [x: number, y: number, size: number])[] = [
  [0, 1.312, 1.16],
  [0.0325, 1.3165, 1.08],
  [0.0615, 1.3295, 0.94],
  [0.0855, 1.349, 0.76],
  [0.0165, 1.2655, 0.92],
  [0, 1.228, 0.74],
];
/** The coat is open from the throat to the belly, and below the straps again. */
const gap = (y: number) =>
  y > 1.0 ? 0.004 + 0.118 * step(1.0, 1.2, y) - 0.045 * step(1.35, 1.43, y) : 0.006 + 0.05 * step(0.88, 0.6, y);
const coat: Solid = (x, y, z) =>
  Math.max(
    0.585 + 0.05 * step(0.02, -0.08, z) - y,
    y - 1.452 + 0.12 * z,
    (p.onArm(x, y) ?? (y < 1.28 ? Math.abs(x) + 0.047 : 0)) - 0.262,
    Math.min((gap(y) - Math.abs(x)) * 0.8, z),
  );
const trousers: Solid = (x, y) => Math.max(y - 0.96, 0.128 - y, Math.abs(x) - 0.2);
const draped = folds(0.0085, 0.046, [
  { at: elbow, reach: 0.15, run: [0.75, 0.8, 0.3] },
  { at: [shoulder[0] * 0.8, shoulder[1] - 0.1, 0.02], reach: 0.13, run: [0.8, 0.75, 0] },
  { at: [0.1, 0.98, 0.03], reach: 0.14, run: [1, 0.2, 0.3] },
  { at: [0.06, 1.02, -0.08], reach: 0.17, run: [1, 0.25, 0] },
  { at: [0.1, 0.72, 0.04], reach: 0.24, run: [0.08, 1, 0], deep: 1.2 },
  { at: [0.06, 0.72, -0.09], reach: 0.24, run: [0.08, 1, 0], deep: 1.2 },
]);
const creased = folds(0.009, 0.04, [
  { at: [knee[0], knee[1], -0.03], reach: 0.14, run: [1, 0.2, 0] },
  { at: [ankle[0], ankle[1] + 0.1, 0], reach: 0.14, run: [1, 0.15, 0], deep: 1.2 },
]);

export const mdkpnz: Body = {
  height: H,
  box: { lo: [-0.64, 0, -0.24], hi: [0.64, H, 0.3] },
  joints: {
    ...p.joints,
    // The mouth for air, and the sacs, each move by themselves.
    air: { at: [0, 1.557, 0.075], parent: 'head' },
    sacs: { at: [0, 1.31, 0.07], parent: 'chest' },
  },
  layers: [
    {
      name: 'skin',
      surface: 'skin',
      cell: 0.0074,
      gloss: 0.85,
      // The coat hides none of it, or the skin would end in steps along its open edges.
      under: ['trousers'],
      fine: [{ lo: [-0.12, 1.455, -0.15], hi: [0.12, H + 0.02, 0.14], cell: 0.0034 }],
      sculpt(c) {
        c.with({ paint: SKIN, coat: 0 });
        p.torso(c);
        p.arms(c);
        p.legs(c);
        // Fingers and toes end in round pads.
        const pads = (tips: Tip[], wide: number) => {
          for (const { at, along, r, joint } of tips)
            c.ball(add(at, times(along, r * 0.25)), [r * wide, r * wide, r * wide], { joint, both: true, k: r * 0.8 });
        };
        pads(p.hands(c), 1.24);
        pads(p.feet(c, {}, 4), 1.16);

        const on: Look = { joint: 'head' };
        // A long smooth skull swept back, a tapering face and a narrow chin.
        c.ball([0, 1.624, -0.016], [0.071, 0.075, 0.09], { ...on, k: 0.03 });
        c.ball([0, 1.614, -0.074], [0.05, 0.053, 0.05], { ...on, k: 0.05 });
        c.ball([0, 1.575, 0.026], [0.057, 0.066, 0.055], { ...on, k: 0.035 });
        c.ball([0, 1.511, 0.041], [0.041, 0.027, 0.05], { ...on, k: 0.022 });
        c.ball([0.036, 1.543, 0.022], [0.026, 0.036, 0.042], { ...on, k: 0.026, both: true });
        // A soft rise that carries the mouth for air.
        c.limb(
          [
            [0, 1.606, 0.066],
            [0, AIR - 0.002, 0.074],
          ],
          [0.0105, 0.0165],
          { ...on, k: 0.026 },
        );
        // A loose throat.
        c.ball([0, 1.448, 0.008], [0.04, 0.04, 0.04], { joint: 'neck', k: 0.03, paint: PALE });
        // One long line from the root of the nose over both eyes and back to the nape,
        // and a softer one below them. The eyes lie in the furrow between.
        const seated = (points: readonly V3[], radii: readonly number[]) =>
          points.map((at, i) => seat(c, at, radii[i] * 0.5));
        const thick = [0.006, 0.0085, 0.0085, 0.009, 0.0105, 0.0095, 0.005],
          thin = [0.005, 0.0075, 0.007, 0.004];
        const brow = seated(
            [
              [0.016, 1.6235, 0.09],
              [0.038, 1.6325, 0.08],
              [0.057, 1.655, 0.052],
              [0.069, 1.659, 0.01],
              [0.071, 1.64, -0.035],
              [0.058, 1.597, -0.07],
              [0.044, 1.545, -0.075],
            ],
            thick,
          ),
          cheek = seated(
            [
              [0.026, 1.5735, 0.085],
              [0.052, 1.588, 0.065],
              [0.07, 1.6145, 0.032],
              [0.076, 1.626, -0.008],
            ],
            thin,
          );
        c.limb(brow, thick, { ...on, k: 0.014, both: true });
        c.limb(cheek, thin, { ...on, k: 0.014, both: true });
        // A soft fold from the small mouth down round the wide one.
        c.limb(
          (
            [
              [0.0225, 1.556, 0.09],
              [0.0375, 1.54, 0.08],
              [0.0535, 1.516, 0.05],
            ] as const
          ).map((at) => seat(c, at, -0.0035)),
          [0.0055, 0.0065, 0.005],
          { ...on, k: 0.013, cut: true, both: true },
        );
        // Sockets, and thick lids about them.
        for (const [at, look, r] of [
          [NEAR, NEAR_LID, 0.0182],
          [FAR, FAR_LID, 0.0136],
        ] as const) {
          c.ball(add(at, times(unit(look), r * 0.5)), [r, r, r], { ...on, k: 0.008, cut: true, both: true });
          c.ring(add(at, times(unit(look), r * 0.5)), look, r * 0.95, r * 0.24, { ...on, k: 0.006, both: true });
          c.ball(at, [r * 1.03, r * 1.03, r * 1.03], { ...on, k: 0.0015, cut: true, both: true });
        }
        // A drum for an ear, level with the skin.
        c.ball([0.0725, 1.58, -0.02], [0.008, 0.0165, 0.0155], { ...on, k: 0.005, both: true, cut: true });
        c.ball([0.0615, 1.58, -0.02], [0.0045, 0.0135, 0.0125], { ...on, k: 0.004, both: true });

        // The mouth for air: small, smooth and pursed, where others have a nose.
        const air: Look = { joint: 'air', both: true };
        for (const [up, r] of [
          [0.0046, 0.0044],
          [-0.0046, 0.005],
        ] as const)
          c.limb(
            [0, 0.0062, 0.0112].map((x, i): V3 => {
              const y = AIR + up * (1 - 0.32 * i * i * 0.6);
              return [x, y, front(c, x, y) - 0.0012 - 0.0006 * i];
            }),
            [r, r * 0.95, r * 0.6],
            { ...air, k: 0.0045 },
          );
        const pout = front(c, 0, AIR);
        c.ball([0, AIR, pout + 0.002], [0.0085, 0.0021, 0.012], { joint: 'air', k: 0.0022, cut: true });
        // The mouth for food: wide, its lips barely apart.
        const across = [0, 0.014, 0.027, 0.038, 0.047];
        const line = (off: number, deep: number): V3[] =>
          across.map((x, i) => {
            const y = parting(x) + off * (1 - 0.16 * i);
            return [x, y, front(c, x, y) - deep - 0.0009];
          });
        const upper = line(0.0064, 0.0022),
          under = line(-0.0068, 0.002),
          parted = line(0, -0.002);
        const lips: Look = { ...on, k: 0.005, both: true };
        c.limb(upper, [0.0056, 0.0054, 0.0048, 0.0036, 0.0022], lips);
        c.limb(under, [0.0066, 0.0062, 0.0052, 0.0038, 0.0022], lips);
        c.limb(parted, [0.0042, 0.004, 0.0034, 0.0024, 0.001], { ...lips, k: 0.0025, cut: true });
        // A low ridge on the chest that the sacs hang from.
        const ridge = sacs
          .slice(0, 4)
          .map(([x, y, size]): V3 => [x, y + 0.031 * size, front(c, x, y + 0.031 * size) - 0.0045]);
        c.limb(ridge, [0.0112, 0.0108, 0.0098, 0.0075], { joint: 'chest', k: 0.014, both: true });
      },
      tint(q, n) {
        const [x, y, z] = q,
          side = Math.abs(x);
        // Dark marbling over the back and the outer arms, pale below, and freckles between.
        const wave =
          noise(side * 15 + 4, y * 12, z * 15) * 0.6 +
          noise(x * 33, y * 29 + 7, z * 33) * 0.28 +
          noise(x * 85, y * 85, z * 85) * 0.12;
        const arm = p.onArm(x, y) !== undefined;
        const body = 0.5 + 0.5 * (-n[2] * 0.75 + n[1] * 0.55),
          head = 0.24 + 0.32 * step(1.555, 1.66, y) - 0.17 * n[2] + 0.12 * n[1];
        const top = arm
          ? 0.5 + 0.5 * (n[0] * Math.sign(x) * 0.75 + n[1] * 0.4 - n[2] * 0.25)
          : body + (head - body) * step(1.43, 1.53, y);
        let to = mixed(cream, khaki, step(0.1, 0.52, top + 0.25 * (wave - 0.5)));
        const spot = wave - 0.7 + 0.4 * top;
        to = mixed(to, rose, 0.3 * step(0.06, 0.0, Math.abs(spot)));
        to = mixed(to, plum, 0.93 * step(0.0, 0.07, spot));
        if (y > 1.47) {
          // Freckles, and a dark band through all four eyes and on to the drum of the ear.
          const dot = noise(side * 210, y * 210, z * 210);
          to = mixed(to, plum, 0.55 * step(0.7, 0.8, dot) * step(1.545, 1.6, y));
          const eyes =
            side < 0.045 ? 1.602 + (side - NEAR[0]) * 0.9 : 1.6125 + 0.5 * (side - 0.045) + 0.75 * (z - 0.045);
          const band =
            z > 0.0
              ? step(0.021, 0.011, Math.abs(y - (z > 0.02 ? eyes : 1.61))) * step(0.012, 0.024, side)
              : step(0.02, 0.012, Math.abs(y - 1.6 - 0.3 * z)) * step(-0.05, -0.02, z) * step(0.05, 0.06, side);
          to = mixed(to, plum, 0.86 * band);
          const ear = Math.hypot(y - 1.58, z + 0.02);
          if (side > 0.055) to = mixed(to, mixed(plum, rose, 0.16), 0.9 * step(0.0175, 0.0135, ear));
          // Lips.
          if (z > 0.03) {
            const wide = Math.abs(y - parting(side) - 0.0004) - 0.0112 * (1 - 0.55 * step(0.02, 0.05, side)),
              small = Math.hypot((side * 0.0092) / 0.0148, y - AIR) - 0.0092;
            to = mixed(to, [0.13, 0.055, 0.05], 0.85 * step(0.0012, -0.0022, wide) * step(0.0535, 0.0485, side));
            to = mixed(to, [0.15, 0.052, 0.05], 0.88 * step(0.001, -0.002, small));
          }
        }
        // The skin is warm and thin about the sacs.
        if (z > 0 && side < 0.13) {
          let near = 9;
          for (const [sx, sy, s] of sacs) near = Math.min(near, Math.hypot(side - sx, (y - sy - 0.004) * 0.85) / s);
          to = mixed(to, [0.5, 0.2, 0.12], 0.8 * step(0.046, 0.018, near));
        }
        const wear = 0.88 + 0.24 * noise(x * 50, y * 50, z * 50);
        return { color: [to[0] * wear, to[1] * wear, to[2] * wear], shine: 0.25 };
      },
      trim: `
        // Low warts over the shoulders and the back of the head, and a fine wet grain.
        float w_=fwidth(p.x)+fwidth(p.y)+fwidth(p.z),close=1.-smoothstep(.001,.003,w_);
        vec3 s=cells(p*92.); float wart=smoothstep(.34,.05,s.x)*step(.62,s.z)*smoothstep(.03,-.03,p.z);
        raised+=.0011*wart*close; c*=1.+.35*wart*close;
        vec3 g=cells(p*620.); raised+=.00012*smoothstep(.1,.5,g.y-g.x)*close;
        // Inside the mouth for air it is dark, and long folds run down the throat.
        c*=mix(1.,.08,smoothstep(.0024,.0012,abs(p.y-1.5575))*smoothstep(.0092,.007,abs(p.x))*step(.07,p.z));
        float neck=smoothstep(1.492,1.472,p.y)*smoothstep(1.4,1.43,p.y)*smoothstep(.0,.03,p.z);
        float pleat=.5+.5*cos(abs(p.x)*330.); c*=1.-.12*neck*pow(pleat,4.); raised-=.0011*neck*pow(pleat,4.);`,
    },
    {
      name: 'sacs',
      surface: 'skin',
      cell: 0.0036,
      gloss: 1,
      sculpt(c, [skin]) {
        // Small hanging pouches, joined by ducts. The large ones lie in the middle.
        c.with({ paint: 0xe0a45a, coat: 0, joint: 'sacs', k: 0.0045 });
        for (const [x, y, s] of sacs) {
          const z = front(skin, x, y),
            both = x > 0,
            high = y + 0.028 * s;
          c.ball([x, y - 0.003 * s, z + 0.001], [0.0172 * s, 0.0205 * s, 0.0142 * s], {
            both,
            turn: [0.1, x * 3, x * 2],
          });
          // The duct it hangs from goes under the skin.
          c.limb(
            [
              [x, y + 0.011 * s, z - 0.0015],
              [x * 1.03, high, front(skin, x * 1.03, high) - 0.0112],
            ],
            [0.0145 * s, 0.0122 * s],
            { both, k: 0.009 },
          );
        }
      },
      tint(q) {
        let least = 9,
          level = 0;
        for (const [x, y, s] of sacs) {
          const d = Math.hypot(Math.abs(q[0]) - x, (q[1] - y) * 0.8) / s;
          if (d < least) {
            least = d;
            level = (q[1] - y) / s;
          }
        }
        // Clear above, and amber where the fluid stands.
        const full = step(0.006, -0.003, level);
        let to = mixed([0.8, 0.6, 0.4], [0.72, 0.27, 0.035], full);
        to = mixed(to, [0.3, 0.075, 0.02], 0.6 * step(-0.008, -0.022, level));
        // Where they grow from the chest they take its color.
        to = mixed(to, [0.5, 0.21, 0.13], step(0.009, 0.021, level));
        return { color: [to[0], to[1], to[2]], shine: 0.8 };
      },
      trim: `
        // Thin walls: light comes through at the edges, and veins run over them.
        vec3 flat_=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
        float edge=1.-abs(dot(flat_,normalize(vViewPosition)));
        c=mix(c*.8,c*1.5+vec3(.1,.05,.02),smoothstep(.25,.9,edge));
        vec3 q=p*vec3(115.,75.,115.); q+=1.6*vec3(soft(p*160.),soft(p*160.+7.),0.);
        float vein=smoothstep(.1,.0,abs(soft(q)-.5));
        float small=smoothstep(.09,.0,abs(soft(q*2.3+3.)-.5));
        c=mix(c,vec3(.34,.06,.045),.36*vein+.14*small); raised+=.0003*vein;`,
    },
    {
      name: 'plates',
      surface: 'horn',
      cell: 0.0026,
      thin: true,
      gloss: 0.7,
      sculpt(c) {
        // Broad ridges that grind, above and below, in place of teeth.
        c.with({ paint: 0x9c8256, coat: 0, joint: 'head', k: 0.0008 });
        for (const off of [0.0036, -0.0036])
          c.limb(
            [0, 0.014, 0.027, 0.036].map((x): V3 => [x, parting(x) + off, 0.0785 - 11 * x * x]),
            [0.0033, 0.0032, 0.0028, 0.002],
            { both: true },
          );
      },
      trim: `
        float rib=abs(fract((abs(p.x)+.35*(.09-p.z))*125.+.5)-.5);
        c*=.62-.4*smoothstep(.4,.5,rib); raised-=.0006*smoothstep(.36,.5,rib);
        c*=.45+.55*smoothstep(.028,.07,p.z);`,
    },
    {
      name: 'trousers',
      surface: 'cloth',
      cell: 0.0078,
      gloss: 0.25,
      sculpt(c, [skin]) {
        c.with({ paint: 0x33302d, coat: 0 });
        c.over(skin, 0.0085, { crease: creased });
        c.limb([[hip[0] * 0.9, 0.46 * H, -0.004], knee, [ankle[0], 0.115 * H, -0.012]], [0.074, 0.063, 0.05], {
          k: 0.03,
          both: true,
          joints: ['thigh.l', 'shin.l'],
        });
        c.keep(trousers, 0.007);
      },
      trim: `
        float cuff=line(p.y-.142,.0065); c=mix(c,vec3(.52,.29,.075),cuff); shine+=.9*cuff; raised+=.001*cuff;
        float side=line(p.z+.004,.0016)*step(.06,abs(p.x)); c*=1.-.5*side; raised-=.0009*side;`,
    },
    {
      name: 'coat',
      surface: 'cloth',
      cell: 0.0074,
      gloss: 0.35,
      sculpt(c, [skin, , , trousers]) {
        c.with({ paint: 0x17434a, coat: 0 });
        c.ball([0, 1.2, -0.016], [0.142, 0.2, 0.104], { joint: 'chest', k: 0.05 });
        c.limb(
          [
            [0, 0.9, 0],
            [0, 0.6, 0.004],
          ],
          [0.128, 0.162],
          { joint: 'hips', k: 0.05 },
        );
        c.ring([0, 0.965, 0.002], [0, 1, 0], 0.142, 0.014, { joint: 'hips', k: 0.03, cut: true, squash: 1.6 });
        c.over(skin, 0.0098, { crease: draped });
        c.over(trousers, 0.007, { k: 0.02 });
        c.keep(coat, 0.007);
      },
      trim: `${p.glsl}
        float x=abs(p.x);
        vec3 brass=vec3(.52,.29,.075);
        // How far a place is from the open front.
        float open_=p.y>1.?.004+.118*smoothstep(1.,1.2,p.y)-.045*smoothstep(1.35,1.43,p.y):.006+.05*(1.-smoothstep(.6,.88,p.y));
        float sleeve=onArm?1.:0.;
        // The lapels go on round the back of the neck.
        float in_=p.z>0.?x-open_:length(vec2(p.x,p.z*1.05))-.077,ahead=p.z>0.?1.:step(1.36,p.y);
        float lapel=step(in_,.036)*step(.0,in_)*ahead;
        // The lapels are rows of small panels, each over the next, that point away from the chest.
        float row=(p.z>0.?p.y*38.:54.3+atan(-p.z,x)*3.2)-in_*13.,tile=fract(row),leaf=smoothstep(0.,.14,tile)*(1.-.45*tile);
        c=mix(c,vec3(.055,.15,.155)*(.3+1.05*leaf)*(.85+.3*fract(floor(row)*.618)),lapel);
        raised+=lapel*.002*leaf; shine+=.3*lapel;
        float edge=max(line(in_-.0055,.0045),line(in_-.037,.0028))*ahead; c=mix(c,brass,edge); shine+=.9*edge; raised+=.0012*edge;
        // Two bands of the same down the sleeves' ends.
        float cuff=.262-arm_;
        float band=max(line(cuff-.012,.0045),line(cuff-.034,.0028))*sleeve;
        // And one row along the hem.
        float hem=p.y-.585-.05*smoothstep(.02,-.08,p.z);
        float at=atan(p.x,p.z)*11.,tip=fract(at)-.5,scale=smoothstep(.0,.12,(hem-.014)/.03-1.6*tip*tip);
        float row_=step(.012,hem)*step(hem,.046)*(1.-lapel);
        c=mix(c,vec3(.055,.15,.155)*(.35+.85*scale),row_); raised+=.0013*row_*scale;
        band=max(band,max(line(hem-.011,.0045),line(hem-.047,.0028))*(1.-lapel)); c=mix(c,brass,band); shine+=.9*band; raised+=.001*band;
        // Straps that cross at the hips, and none at the chest.
        // Behind they run into one belt.
        float slope=.34*p.x*smoothstep(-.09,.03,p.z),wide=.0165+.005*smoothstep(-.05,-.09,p.z);
        float a=abs(p.y-.955-slope)-wide,b=abs(p.y-.955+slope)-wide;
        float s1=1.-smoothstep(-.0008,.0008,a),s2=1.-smoothstep(-.0008,.0008,b);
        vec3 hide=vec3(.11,.052,.022)*(.75+.5*soft(p*vec3(300.,900.,300.)));
        c=mix(c,hide*.8,s2); c=mix(c,hide,s1);
        c*=1.-.35*max(line(a+.0035,.0012)*s1,line(b+.0035,.0012)*s2*(1.-s1));
        raised+=.0022*max(s1,s2)+.0014*s1; shine+=.55*max(s1,s2);`,
    },
    {
      name: 'brass',
      surface: 'metal',
      cell: 0.0036,
      thin: true,
      gloss: 0.7,
      sculpt(c, under) {
        const coat = under[4];
        c.with({ paint: 0xd2a550, coat: 0, joint: 'hips', k: 0.0015 });
        // One buckle where the straps cross, and a stud at each hip.
        const z = front(coat, 0.012, 0.955);
        c.ring([0, 0.955, z + 0.003], [0, 0, 1], 0.0215, 0.0045);
        c.box([0, 0.955, z + 0.004], [0.004, 0.02, 0.003], 0.002);
        for (const x of [-0.088, 0.088])
          c.ball([x, 0.955 + 0.34 * x, front(coat, x, 0.955 + 0.34 * x) + 0.002], [0.0085, 0.0085, 0.004]);
      },
    },
  ],
  eyes: [1, -1].flatMap((side) =>
    (
      [
        [NEAR, NEAR_LOOK, 0.0182, 0.82],
        [FAR, FAR_LOOK, 0.0136, 0.86],
      ] as const
    ).map(([at, look, r, size]) => ({
      at: [at[0] * side, at[1], at[2]] as V3,
      r,
      look: [look[0] * side, look[1], look[2]] as V3,
      joint: 'head',
      iris: 0x24584d,
      white: 0x1d1012,
      pupil: 'bar' as const,
      size,
      lid: 0x3b2a26,
      open: [0.33, 0.42] as const,
    })),
  ),
  stance: p.stance({
    'upper.l': [0.04, 0, 0],
    'fore.l': [-0.3, 0, 0],
    'upper.r': [-0.12, 0, -0.04],
    'fore.r': [-1.15, 0, 0.5],
    neck: [0.06, 0, 0],
    head: [-0.04, 0.1, 0],
  }),
  idle: [
    ...standing(4.8),
    // The small mouth breathes, the throat fills after it, and the sacs work slowly at the last meal.
    { joint: 'air', swell: [0.14, 0.05, 0.04], every: 2.4 },
    { joint: 'neck', swell: [0.02, 0, 0.05], every: 4.8, from: 0.25 },
    { joint: 'sacs', swell: [0.025, 0.02, 0.07], every: 7.1 },
    { joint: 'hand.r', turn: [-0.12, 0, 0.06], every: 6.1 },
  ],
  views: [
    { label: 'Face', pose: [0, 1.585, 0.03, 0.5, 1.45, 0.66] },
    { label: 'Sacs', pose: [0, 1.3, 0.05, 0.42, 1.38, 0.72] },
    { label: 'Hands', pose: [-0.13, 1.03, 0.36, -0.75, 1.0, 0.6] },
    { label: 'Back', pose: [0, 1.25, 0, 2.7, 1.35, 1.7] },
  ],
};
