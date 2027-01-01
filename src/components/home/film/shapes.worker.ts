import { buffers, build } from './shapes';

self.onmessage = async ({ data: light }: MessageEvent<boolean>) => {
  const built = await build(light);
  self.postMessage(built, { transfer: buffers(built) as ArrayBuffer[] });
};
