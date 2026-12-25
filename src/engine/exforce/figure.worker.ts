import { carve } from './carve';

// Carving a figure takes the best part of a second, so it is done off the page.
self.onmessage = async ({ data: id }: MessageEvent<string>) => {
  try {
    const carved = await carve(id);
    const buffers = [...carved.clay, ...(carved.extras ? [carved.extras] : [])].flatMap((part) => [
      ...part.attributes.map((a) => a.array.buffer),
      ...(ArrayBuffer.isView(part.index) ? [part.index.buffer] : []),
    ]);
    self.postMessage({ id, carved }, { transfer: [...new Set(buffers)] as ArrayBuffer[] });
  } catch (error) {
    self.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
  }
};
