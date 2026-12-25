import { bake, type Baked } from './bake';
import { growCoat, type Coat } from './coat';
import { bodies, type BodyId } from './bodies';
import type { Body } from './body';

/** The meshes of one people, and what stands off its skin. */
export type Living = { skins: Baked[]; coats: Coat[] };

/** `rough` makes the net that much coarser. */
export function live(body: Body, only?: readonly string[], rough = 1): Living {
  const skins = bake(body, only, rough);
  const coats = skins.flatMap((skin) => {
    const { surface, coat, sag = 0, lie = surface === 'fur' ? 0.62 : 0.9 } = body.layers[skin.layer];
    return coat && (surface === 'fur' || surface === 'feathers') ? (growCoat(skin, surface, coat, lie, sag) ?? []) : [];
  });
  return { skins, coats };
}

/** A share of the layers of one people. */
export type Order = { id: BodyId; only: string[]; rough: number };
const inWorker = typeof document === 'undefined' && typeof self !== 'undefined' && 'postMessage' in self;
if (inWorker)
  self.onmessage = async ({ data }: MessageEvent<Order>) => {
    const made = live(await bodies[data.id](), data.only, data.rough);
    const buffers = new Set<ArrayBufferLike>();
    for (const mesh of [...made.skins, ...made.coats])
      for (const part of Object.values(mesh)) if (ArrayBuffer.isView(part)) buffers.add(part.buffer);
    self.postMessage(made, { transfer: [...buffers] as ArrayBuffer[] });
  };
