import type { Body, Layer, Rgb } from '../../life/body';
import { linear } from '../../life/bake';
import { Clay, type Solid, type V3 } from '../../life/clay';
import { noise } from '../../life/cloth';
import { mixed, step } from '../../life/paint';
import { dress } from './dress';
import { hairOf } from './hair';
import { head, lowerFace, shapeOf, skull, type Shape } from './head';
import { kitOf, type Prop } from './kit';
import type { Look } from './look';

// A bust of one person: head, hair, shoulders, collar, and the one thing they
// wear or carry. The clay is sculpted in the space of the head, so the head is
// the same lumps for everybody and the body turns under it. The stage turns
// the whole back, so that the body stands straight and the head is turned.

/** How a layer takes light. */
export type Finish = 'skin' | 'hair' | 'cloth' | 'knit' | 'leather' | 'plastic' | 'metal' | 'rubber';

export type Bust = {
  body: Body;
  finish: Record<string, Finish>;
  shape: Shape;
  /** The head on the body: a point that does not move, and three rows of a turn. */
  pivot: V3;
  turn: readonly number[];
  props: Prop[];
};

/** Where the head turns on the neck. */
const PIVOT: V3 = [0, -0.07, -0.03];
/** How far the head sits down into the body that `dress.ts` makes, in meters. */
export const SUNK = 0.02;

/** Turns about y, then x, then z, as three rows. */
function turnOf([yaw, pitch, roll]: readonly [number, number, number]) {
  const [sy, cy, sx, cx, sz, cz] = [yaw, pitch, roll].flatMap((a) => [Math.sin(a), Math.cos(a)]);
  return [
    cy * cz + sy * sx * sz,
    -cy * sz + sy * sx * cz,
    sy * cx,
    cx * sz,
    cx * cz,
    -sx,
    -sy * cz + cy * sx * sz,
    sy * sz + cy * sx * cz,
    cy * cx,
  ];
}

/** A darker, redder paint for the lips, from the skin. */
function lipOf(skin: number): number {
  const [r, g, b] = [(skin >> 16) & 255, (skin >> 8) & 255, skin & 255];
  const dark = (r + g + b) / 3 < 110;
  return (
    (Math.round(r * (dark ? 0.84 : 0.82) + (dark ? 16 : 18)) << 16) |
    (Math.round(g * (dark ? 0.68 : 0.62)) << 8) |
    Math.round(b * (dark ? 0.7 : 0.64))
  );
}

export type Frame = {
  /** A body made in its own space, as the head sees it. */
  under(clay: Clay): Solid;
  /** A place on the body, as the head sees it. */
  toHead(p: V3): V3;
  toBody(x: number, y: number, z: number): V3;
};

export function bust(look: Look): Bust {
  const s = shapeOf(look),
    m = turnOf(look.head ?? [0, 0, 0]),
    [px, py, pz] = PIVOT;
  const toBody = (x: number, y: number, z: number): V3 => {
    const a = x - px,
      b = y - py,
      c = z - pz;
    return [px + m[0] * a + m[1] * b + m[2] * c, py - SUNK + m[3] * a + m[4] * b + m[5] * c, pz + m[6] * a + m[7] * b + m[8] * c];
  };
  const frame: Frame = {
    toBody,
    toHead([x, y, z]) {
      const a = x - px,
        b = y + SUNK - py,
        c = z - pz;
      return [
        px + m[0] * a + m[3] * b + m[6] * c,
        py + m[1] * a + m[4] * b + m[7] * c,
        pz + m[2] * a + m[5] * b + m[8] * c,
      ];
    },
    under: (clay) => (x, y, z) => {
      const a = x - px,
        b = y - py,
        c = z - pz;
      return clay.at(px + m[0] * a + m[1] * b + m[2] * c, py - SUNK + m[3] * a + m[4] * b + m[5] * c, pz + m[6] * a + m[7] * b + m[8] * c);
    },
  };

  const lip = lipOf(look.skin),
    skinTone = linear(look.skin),
    flush: Rgb = mixed(skinTone, [0.5, 0.09, 0.06], 0.3),
    shade: Rgb = mixed(skinTone, [0.05, 0.02, 0.02], 0.45),
    beardTone = linear(look.hair.paint);
  const bone = new Clay(),
    jaw = new Clay(),
    whole = new Clay();
  skull(bone, s);
  lowerFace(jaw, s);
  head(whole, s, look.skin, lip);
  const face: Solid = (x, y, z) => whole.at(x, y, z);

  const worn = dress(look, frame),
    hair = hairOf(look, s, bone, jaw, face, frame, worn.outer),
    kit = kitOf(look, s, { frame, bone, jaw, torso: worn.torso, cloth: worn.outer, face });

  const skin: Layer = {
    name: 'skin',
    surface: 'skin',
    cell: 0.0045,
    fine: [{ lo: [-0.062, -0.118, 0.02], hi: [0.062, 0.05, 0.13], cell: 0.002 }],
    sculpt(c) {
      head(c, s, look.skin, lip);
      c.solid(frame.under(worn.torso), { k: 0.022, paint: look.skin, coat: 0 });
    },
    tint([x, y, z], n, color) {
      const ax = Math.abs(x);
      let to: Rgb = mixed(color, shade, 0.1 * noise(x * 60, y * 60, z * 60));
      if (y > -0.13 && z > 0) {
        // Blood near the skin on the cheeks, the nose and the ears, and a shade round the eyes.
        const cheek = step(0.03, 0, Math.hypot(ax - 0.04, y + 0.03, (z - 0.075) * 0.6)),
          tip = step(0.022, 0, Math.hypot(ax, y - s.noseY, z - s.noseZ));
        to = mixed(to, flush, 0.55 * cheek + 0.4 * tip);
        to = mixed(to, shade, 0.2 * step(0.02, 0.006, Math.hypot(ax - s.eye[0], (y - s.eye[1] - 0.002) * 1.25)) * step(0.06, 0.07, z));
      }
      if (ax > s.half - 0.004 && Math.abs(y + 0.012) < 0.04) to = mixed(to, flush, 0.35);
      to = mixed(to, shade, 0.25 * step(-0.2, -0.9, n[1]));
      const grown = hair.under?.(x, y, z) ?? 0;
      if (grown > 0) to = mixed(to, linear(hair.beardPaint), 0.92 * grown);
      const rough = hair.stubble?.(x, y, z) ?? 0;
      if (rough > 0) to = mixed(to, mixed(beardTone, skinTone, 0.45), 0.5 * rough * (0.7 + 0.3 * noise(x * 420, y * 420, z * 420)));
      return { color: to };
    },
  };

  const layers: Layer[] = [skin, ...worn.layers, ...hair.layers, ...kit.layers];
  return {
    body: {
      height: 0.9,
      box: { lo: [-0.4, -0.62, -0.3], hi: [0.4, 0.26, 0.3] },
      joints: { root: { at: [0, 0, 0] } },
      layers,
      eyes: [],
      idle: [],
      views: [],
    },
    finish: { skin: 'skin', ...worn.finish, ...hair.finish, ...kit.finish },
    shape: s,
    pivot: PIVOT,
    turn: m,
    props: [...worn.props, ...kit.props],
  };
}
