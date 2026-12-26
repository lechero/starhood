// Builds the Milky Way's star field and its face-on pictures off the main thread.
import { buildBuffers, buildGalaxy } from './galaxy-build';

self.onmessage = ({ data }: MessageEvent<{ detail: number }>) => {
  const build = buildGalaxy(data.detail);
  (self as unknown as Worker).postMessage(build, buildBuffers(build));
};
