import type { Layer } from '../../life/body';
import type { Clay, Solid, V3 } from '../../life/clay';
import type { Finish, Frame } from './bust';
import type { Shape } from './head';
import type { Look } from './look';

// The one thing somebody wears or carries. Soft things are clay like the
// clothes. Thin and hard things (a wire, a rim, a pen) are plain shapes that
// the stage builds, because the net of the clay cannot hold them.

export type PropFinish = 'plastic' | 'metal' | 'rubber' | 'cloth' | 'glass' | 'glow';
type Base = {
  /** Whether it moves with the head or with the body. */
  on: 'head' | 'body';
  paint: number;
  finish: PropFinish;
  /** How much shows through, 0 to 1. */
  clear?: number;
};
export type Prop = Base &
  (
    | { kind: 'tube'; path: V3[]; r: number; closed?: boolean }
    | { kind: 'rod'; from: V3; to: V3; r: number; r2?: number }
    | { kind: 'ball'; at: V3; radii: V3; turn?: V3 }
    | { kind: 'box'; at: V3; half: V3; turn?: V3; round?: number }
    | { kind: 'ring'; at: V3; axis: V3; R: number; r: number; squash?: number }
    | { kind: 'disc'; at: V3; axis: V3; r: number; squash?: number }
    | { kind: 'visor'; at: V3; r0: number; r1: number; arc: number; tilt: number }
  );

export type KitRoom = {
  frame: Frame;
  bone: Clay;
  jaw: Clay;
  torso: Clay;
  /** The outside of the clothes, in the space of the body. */
  cloth: Solid;
  /** The outside of the head, in its own space. */
  face: Solid;
};

export function kitOf(_look: Look, _s: Shape, _room: KitRoom) {
  const layers: Layer[] = [],
    props: Prop[] = [];
  return { layers, props, covers: [] as string[], finish: {} as Record<string, Finish> };
}
